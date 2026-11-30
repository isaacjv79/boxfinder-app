import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ContainerAccessService } from '../access/container-access.service';
import { MAX_HIERARCHY_DEPTH } from '../access/access.util';
import { isUuid, normalizeQrCode } from '../common/qr.util';
import {
  formatItem,
  hydrateImageUrls,
  ITEM_LIGHT_SELECT,
} from '../items/item-format';
import { CreateContainerDto, UpdateContainerDto } from './dto/container.dto';

const CONTAINER_SUMMARY_INCLUDE = {
  _count: { select: { items: true } },
  parent: { select: { id: true, name: true } },
  team: { select: { id: true, name: true } },
} satisfies Prisma.ContainerInclude;

type ContainerSummary = Prisma.ContainerGetPayload<{
  include: typeof CONTAINER_SUMMARY_INCLUDE;
}>;

@Injectable()
export class ContainersService {
  constructor(
    private prisma: PrismaService,
    private access: ContainerAccessService,
  ) {}

  async create(userId: string, dto: CreateContainerDto) {
    const column = dto.column.toUpperCase();
    const location = `${column}${dto.row}`;

    if (dto.parentId) {
      await this.access.assertValidParent(userId, dto.parentId);
    }
    if (dto.teamId) {
      await this.access.assertTeamMember(userId, dto.teamId);
    }
    if (dto.qrCode) {
      const taken = await this.prisma.container.findUnique({
        where: { qrCode: dto.qrCode },
        select: { id: true },
      });
      if (taken) {
        throw new ConflictException(
          'Ese código QR ya está vinculado a otra caja',
        );
      }
    }

    const container = await this.prisma.container.create({
      data: {
        name: dto.name,
        location,
        row: dto.row,
        column,
        description: dto.description,
        color: dto.color,
        userId,
        parentId: dto.parentId || undefined,
        teamId: dto.teamId || undefined,
        ...(dto.qrCode && { qrCode: dto.qrCode }),
      },
      include: CONTAINER_SUMMARY_INCLUDE,
    });

    return this.formatContainer(container);
  }

  async findAll(userId: string) {
    const containers = await this.prisma.container.findMany({
      where: this.access.readableWhere(userId),
      include: CONTAINER_SUMMARY_INCLUDE,
      orderBy: [{ column: 'asc' }, { row: 'asc' }],
    });
    return containers.map((c) => this.formatContainer(c));
  }

  async findOne(userId: string, id: string) {
    const container = await this.prisma.container.findUnique({
      where: { id },
      include: CONTAINER_SUMMARY_INCLUDE,
    });
    if (!container) throw new NotFoundException('Caja no encontrada');
    await this.access.assertReadable(userId, container);
    return this.buildDetail(userId, container);
  }

  async findByQrCode(userId: string, rawCode: string) {
    const code = normalizeQrCode(rawCode);
    let container: ContainerSummary | null = code
      ? await this.prisma.container.findUnique({
          where: { qrCode: code },
          include: CONTAINER_SUMMARY_INCLUDE,
        })
      : null;
    if (!container && isUuid(code)) {
      container = await this.prisma.container.findUnique({
        where: { id: code },
        include: CONTAINER_SUMMARY_INCLUDE,
      });
    }
    if (!container) throw new NotFoundException('Caja no encontrada');

    await this.access.assertReadable(userId, container);
    return this.buildDetail(userId, container);
  }

  async update(userId: string, id: string, dto: UpdateContainerDto) {
    const container = await this.access.assertWrite(userId, id);

    const newParentId =
      dto.parentId === undefined ? undefined : dto.parentId || null;
    const newTeamId = dto.teamId === undefined ? undefined : dto.teamId || null;
    const parentChanges =
      newParentId !== undefined && newParentId !== container.parentId;
    const teamChanges = newTeamId !== undefined && newTeamId !== container.teamId;

    if (parentChanges || teamChanges) {
      this.access.assertOwner(
        userId,
        container,
        'Solo el dueño de la caja puede cambiar su equipo o su caja padre',
      );
    }
    if (parentChanges && newParentId) {
      await this.access.assertValidParent(userId, newParentId, id);
    }
    if (teamChanges && newTeamId) {
      await this.access.assertTeamMember(userId, newTeamId);
    }

    const column = dto.column?.toUpperCase() || container.column;
    const row = dto.row || container.row;

    const updated = await this.prisma.container.update({
      where: { id },
      data: {
        name: dto.name,
        location: `${column}${row}`,
        row,
        column,
        description: dto.description,
        color: dto.color,
        ...(parentChanges && { parentId: newParentId }),
        ...(teamChanges && { teamId: newTeamId }),
      },
      include: CONTAINER_SUMMARY_INCLUDE,
    });

    return this.formatContainer(updated);
  }

  async remove(userId: string, id: string) {
    const container = await this.prisma.container.findUnique({
      where: { id },
      select: { userId: true, teamId: true },
    });
    if (!container) throw new NotFoundException('Caja no encontrada');
    this.access.assertOwner(
      userId,
      container,
      'Solo el dueño puede eliminar esta caja',
    );

    await this.prisma.container.delete({ where: { id } });
    return { message: 'Caja eliminada' };
  }

  async getChildren(userId: string, parentId: string) {
    await this.access.assertRead(userId, parentId);
    const children = await this.prisma.container.findMany({
      where: { AND: [{ parentId }, this.access.readableWhere(userId)] },
      include: CONTAINER_SUMMARY_INCLUDE,
      orderBy: [{ column: 'asc' }, { row: 'asc' }],
    });
    return children.map((c) => this.formatContainer(c));
  }

  // ---------------------------------------------------------------------------

  /** Detalle común de GET /containers/:id y GET /containers/qr/:code. */
  private async buildDetail(userId: string, container: ContainerSummary) {
    const [items, children, path] = await Promise.all([
      this.prisma.item.findMany({
        where: { containerId: container.id },
        select: ITEM_LIGHT_SELECT,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.container.findMany({
        where: {
          AND: [{ parentId: container.id }, this.access.readableWhere(userId)],
        },
        select: { id: true, name: true, location: true },
        orderBy: [{ column: 'asc' }, { row: 'asc' }],
      }),
      this.buildContainerPath(container.id),
    ]);

    const hydrated = await hydrateImageUrls(this.prisma, items);
    return {
      ...this.formatContainer(container),
      items: hydrated.map((i) => formatItem(i)),
      children,
      path,
    };
  }

  private async buildContainerPath(containerId: string): Promise<string> {
    const parts: string[] = [];
    const seen = new Set<string>();
    let currentId: string | null = containerId;

    while (currentId && !seen.has(currentId) && parts.length < MAX_HIERARCHY_DEPTH) {
      seen.add(currentId);
      const row: { name: string; parentId: string | null } | null =
        await this.prisma.container.findUnique({
          where: { id: currentId },
          select: { name: true, parentId: true },
        });
      if (!row) break;
      parts.unshift(row.name);
      currentId = row.parentId;
    }

    return parts.join(' > ');
  }

  private formatContainer(container: ContainerSummary) {
    return {
      id: container.id,
      name: container.name,
      location: container.location,
      row: container.row,
      column: container.column,
      description: container.description,
      qrCode: container.qrCode,
      color: container.color,
      itemCount: container._count?.items || 0,
      parentId: container.parentId,
      parentName: container.parent?.name || null,
      teamId: container.teamId,
      teamName: container.team?.name || null,
      createdAt: container.createdAt,
      updatedAt: container.updatedAt,
    };
  }
}
