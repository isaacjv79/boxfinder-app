import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { PrismaService } from '../prisma/prisma.service';
import { VisionService } from '../vision/vision.service';
import { ContainerAccessService } from '../access/container-access.service';
import {
  cleanStoredDataUrl,
  InvalidImageError,
  isDataUrl,
  makeThumbnailDataUrl,
  normalizeImage,
  NormalizedImage,
  THUMBNAIL_MAX_SIDE,
  THUMBNAIL_QUALITY,
} from '../common/image.util';
import {
  formatItem,
  hydrateImageUrls,
  ITEM_LIGHT_SELECT,
  LightItem,
} from './item-format';
import {
  CreateItemDto,
  CreateItemManualDto,
  UpdateItemDto,
  SearchItemsDto,
  BorrowItemDto,
} from './dto/item.dto';

export const UNIDENTIFIED_ITEM_NAME = 'Artículo sin identificar';
const SEARCH_LIMIT = 100;
const MAX_SEARCH_TERMS = 8;
const ITEM_REF_SELECT = { id: true, containerId: true } satisfies Prisma.ItemSelect;

const CLOUDINARY_FOLDER = 'boxfinder';

@Injectable()
export class ItemsService {
  private readonly logger = new Logger(ItemsService.name);
  private readonly cloudinaryEnabled: boolean;

  constructor(
    private prisma: PrismaService,
    private visionService: VisionService,
    private configService: ConfigService,
    private access: ContainerAccessService,
  ) {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');
    this.cloudinaryEnabled = Boolean(cloudName && apiKey && apiSecret);
    if (this.cloudinaryEnabled) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
    }
  }

  async create(userId: string, dto: CreateItemDto) {
    await this.access.assertWrite(userId, dto.containerId);

    const image = await this.normalizeOrThrow(dto.imageBase64);
    // Ninguna de las dos lanza (ambas degradan a null / base64) y son independientes.
    const [analysis, stored] = await Promise.all([
      this.visionService.analyzeImage(image.base64, image.mime),
      this.storeImage(image),
    ]);

    const item = await this.prisma.item.create({
      data: {
        name: dto.name || analysis?.name || UNIDENTIFIED_ITEM_NAME,
        description: dto.description || analysis?.description || null,
        category: dto.category || analysis?.category || null,
        imageUrl: stored.imageUrl,
        thumbnailUrl: stored.thumbnailUrl,
        aiTags: analysis?.tags ?? [],
        aiConfidence: analysis ? analysis.confidence : null,
        containerId: dto.containerId,
      },
      select: ITEM_LIGHT_SELECT,
    });

    return formatItem({ ...item, imageUrl: stored.imageUrl });
  }

  async createManual(userId: string, dto: CreateItemManualDto) {
    await this.access.assertWrite(userId, dto.containerId);

    let imageUrl = dto.imageUrl;
    let thumbnailUrl: string | null = null;
    if (isDataUrl(imageUrl)) {
      const image = await this.normalizeOrThrow(imageUrl);
      const stored = await this.storeImage(image);
      imageUrl = stored.imageUrl;
      thumbnailUrl = stored.thumbnailUrl;
    } else if (isCloudinaryUrl(imageUrl)) {
      // Las URLs de Cloudinary solo las escribe `storeImage`: así, al borrar,
      // una URL de Cloudinary guardada siempre es una subida de este servicio.
      throw new BadRequestException(
        'Sube la imagen en base64; no se aceptan enlaces de Cloudinary',
      );
    }

    const item = await this.prisma.item.create({
      data: {
        name: dto.name,
        description: dto.description,
        category: dto.category,
        imageUrl,
        thumbnailUrl,
        aiTags: normalizeTags(dto.tags),
        aiConfidence: null,
        containerId: dto.containerId,
      },
      select: ITEM_LIGHT_SELECT,
    });

    return formatItem({ ...item, imageUrl });
  }

  async findByContainer(userId: string, containerId: string) {
    await this.access.assertRead(userId, containerId);
    const items = await this.prisma.item.findMany({
      where: { containerId },
      select: ITEM_LIGHT_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    return this.formatList(items);
  }

  async search(userId: string, dto: SearchItemsDto) {
    const terms = [
      ...new Set(dto.query.toLowerCase().split(/\s+/).filter(Boolean)),
    ].slice(0, MAX_SEARCH_TERMS);
    if (terms.length === 0) return [];

    const containerWhere = this.access.readableWhere(userId);

    // Tags insensibles a mayúsculas (Prisma `has` distingue mayúsculas).
    const tagMatches = await Promise.all(
      terms.map((term) => this.itemIdsWithTag(userId, term)),
    );

    const items = await this.prisma.item.findMany({
      where: {
        container: containerWhere,
        AND: terms.map((term, i) => ({
          OR: [
            { name: { contains: term, mode: 'insensitive' as const } },
            { description: { contains: term, mode: 'insensitive' as const } },
            { category: { contains: term, mode: 'insensitive' as const } },
            { id: { in: tagMatches[i] } },
          ],
        })),
        ...(dto.category && {
          category: { equals: dto.category, mode: 'insensitive' as const },
        }),
      },
      select: ITEM_LIGHT_SELECT,
      orderBy: { createdAt: 'desc' },
      take: SEARCH_LIMIT,
    });

    return this.formatList(items);
  }

  async findOne(userId: string, id: string) {
    const item = await this.findItemOrThrow(id, {
      ...ITEM_LIGHT_SELECT,
      imageUrl: true,
    });
    await this.access.assertRead(userId, item.containerId);

    const imageUrl = isDataUrl(item.imageUrl)
      ? cleanStoredDataUrl(item.imageUrl)
      : item.imageUrl;
    return formatItem({ ...item, imageUrl }, { full: true });
  }

  async update(userId: string, id: string, dto: UpdateItemDto) {
    const item = await this.findItemOrThrow(id);
    await this.access.assertWrite(userId, item.containerId);

    const updated = await this.prisma.item.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        category: dto.category,
        aiTags: dto.aiTags ? normalizeTags(dto.aiTags) : undefined,
      },
      select: ITEM_LIGHT_SELECT,
    });
    return this.formatOne(updated);
  }

  async remove(userId: string, id: string) {
    const item = await this.findItemOrThrow(id, {
      id: true,
      containerId: true,
      imageUrl: true,
    });
    await this.access.assertWrite(userId, item.containerId);

    // Solo se borra de Cloudinary lo que subió este servicio (nube y carpeta
    // propias) y que ningún otro artículo usa: `imageUrl` puede venir del
    // cliente en un update, así que no basta con que «parezca» de Cloudinary.
    const publicId = this.ownCloudinaryPublicId(item.imageUrl);
    if (publicId) {
      try {
        const shared = await this.prisma.item.count({
          where: { imageUrl: { contains: `/${publicId}.` }, id: { not: item.id } },
        });
        if (shared === 0) await cloudinary.uploader.destroy(publicId);
      } catch (error) {
        this.logger.warn(
          `No se pudo borrar la imagen de Cloudinary: ${errorMessage(error)}`,
        );
      }
    }

    await this.prisma.item.delete({ where: { id } });
    return { message: 'Artículo eliminado' };
  }

  async moveToContainer(userId: string, itemId: string, newContainerId: string) {
    const item = await this.findItemOrThrow(itemId);
    const checks = [this.access.assertWrite(userId, item.containerId)];
    if (newContainerId !== item.containerId) {
      checks.push(this.access.assertWrite(userId, newContainerId));
    }
    // En paralelo, pero el error de la caja origen manda (mismo orden que antes).
    for (const result of await Promise.allSettled(checks)) {
      if (result.status === 'rejected') throw result.reason;
    }

    const updated = await this.prisma.item.update({
      where: { id: itemId },
      data: { containerId: newContainerId },
      select: ITEM_LIGHT_SELECT,
    });
    return this.formatOne(updated);
  }

  async borrowItem(userId: string, itemId: string, dto: BorrowItemDto) {
    const item = await this.findItemOrThrow(itemId);
    await this.access.assertWrite(userId, item.containerId);

    const updated = await this.prisma.item.update({
      where: { id: itemId },
      data: {
        isBorrowed: dto.isBorrowed,
        borrowedTo: dto.isBorrowed ? dto.borrowedTo : null,
        borrowedAt: dto.isBorrowed ? new Date() : null,
        borrowedNote: dto.isBorrowed ? dto.borrowedNote : null,
      },
      select: ITEM_LIGHT_SELECT,
    });
    return this.formatOne(updated);
  }

  async findBorrowed(userId: string) {
    const items = await this.prisma.item.findMany({
      where: {
        container: this.access.readableWhere(userId),
        isBorrowed: true,
      },
      select: ITEM_LIGHT_SELECT,
      orderBy: { borrowedAt: 'desc' },
    });
    return this.formatList(items);
  }

  // ---------------------------------------------------------------------------

  private async formatList(items: LightItem[]) {
    const hydrated = await hydrateImageUrls(this.prisma, items);
    return hydrated.map((i) => formatItem(i));
  }

  private async formatOne(item: LightItem) {
    const [hydrated] = await hydrateImageUrls(this.prisma, [item]);
    return formatItem(hydrated);
  }

  private async findItemOrThrow<S extends Prisma.ItemSelect = typeof ITEM_REF_SELECT>(
    id: string,
    select: S = ITEM_REF_SELECT as S,
  ): Promise<Prisma.ItemGetPayload<{ select: S }>> {
    const item = await this.prisma.item.findUnique({ where: { id }, select });
    if (!item) throw new NotFoundException('Artículo no encontrado');
    return item as Prisma.ItemGetPayload<{ select: S }>;
  }

  private async itemIdsWithTag(userId: string, term: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT i."id"
      FROM "Item" i
      JOIN "Container" c ON c."id" = i."containerId"
      WHERE ${this.access.readableSql(userId, 'c')}
      AND EXISTS (
        SELECT 1 FROM unnest(i."aiTags") AS t(tag)
        WHERE position(${term} IN lower(t.tag)) > 0
      )
      LIMIT 500
    `);
    return rows.map((r) => r.id);
  }

  private async normalizeOrThrow(input: string): Promise<NormalizedImage> {
    try {
      return await normalizeImage(input);
    } catch (error) {
      if (error instanceof InvalidImageError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  /**
   * Con Cloudinary (las 3 variables): sube y usa la miniatura eager.
   * Sin Cloudinary o si falla: data URL limpio + miniatura con sharp.
   */
  private async storeImage(
    image: NormalizedImage,
  ): Promise<{ imageUrl: string; thumbnailUrl: string | null }> {
    if (this.cloudinaryEnabled) {
      try {
        const result = await this.uploadToCloudinary(image.dataUrl);
        const eager = result.eager?.[0]?.secure_url as string | undefined;
        return {
          imageUrl: result.secure_url,
          thumbnailUrl: eager ?? (await this.safeThumbnail(image.buffer)),
        };
      } catch (error) {
        this.logger.error(
          `Falló la subida a Cloudinary, se guarda en base64: ${errorMessage(error)}`,
        );
      }
    }
    return {
      imageUrl: image.dataUrl,
      thumbnailUrl: await this.safeThumbnail(image.buffer),
    };
  }

  private async safeThumbnail(buffer: Buffer): Promise<string | null> {
    try {
      return await makeThumbnailDataUrl(buffer);
    } catch (error) {
      this.logger.warn(`No se pudo generar la miniatura: ${errorMessage(error)}`);
      return null;
    }
  }

  private uploadToCloudinary(dataUrl: string): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload(
        dataUrl,
        {
          folder: CLOUDINARY_FOLDER,
          eager: [
            {
              width: THUMBNAIL_MAX_SIDE,
              height: THUMBNAIL_MAX_SIDE,
              crop: 'limit',
              quality: THUMBNAIL_QUALITY,
              format: 'jpg',
            },
          ],
        },
        (error, result) => {
          if (error || !result) reject(error ?? new Error('Sin respuesta'));
          else resolve(result);
        },
      );
    });
  }

  /** public_id de una imagen subida por este servicio, o null si la URL no es nuestra. */
  private ownCloudinaryPublicId(url: string): string | null {
    if (!this.cloudinaryEnabled) return null;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
      return null;
    }
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const parts = parsed.pathname.split('/').filter(Boolean);
    const file = parts[parts.length - 1] ?? '';
    const name = file.replace(/\.[a-z0-9]+$/i, '');
    if (
      parts[0] !== cloudName ||
      parts[parts.length - 2] !== CLOUDINARY_FOLDER ||
      !/^[A-Za-z0-9_-]+$/.test(name)
    ) {
      return null;
    }
    return `${CLOUDINARY_FOLDER}/${name}`;
  }
}

function isCloudinaryUrl(url: string): boolean {
  try {
    return /(^|\.)cloudinary\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

function normalizeTags(tags?: string[]): string[] {
  return [
    ...new Set((tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)),
  ];
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 300);
}
