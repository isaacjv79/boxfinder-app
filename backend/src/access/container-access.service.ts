import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Container, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ContainerAccess,
  MAX_HIERARCHY_DEPTH,
  resolveContainerAccess,
  wouldCreateCycle,
} from './access.util';

@Injectable()
export class ContainerAccessService {
  constructor(private prisma: PrismaService) {}

  /** Filtro Prisma: cajas propias + de los equipos donde soy miembro. */
  readableWhere(userId: string): Prisma.ContainerWhereInput {
    return {
      OR: [{ userId }, { team: { members: { some: { userId } } } }],
    };
  }

  async getAccess(
    userId: string,
    container: { userId: string; teamId: string | null },
  ): Promise<ContainerAccess> {
    if (container.userId === userId || !container.teamId) {
      return resolveContainerAccess(userId, container, null);
    }
    const membership = await this.prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: container.teamId, userId } },
      select: { role: true },
    });
    return resolveContainerAccess(userId, container, membership?.role ?? null);
  }

  /**
   * La misma regla que `readableWhere`, en SQL crudo. `alias` es el alias de
   * la tabla "Container" en la consulta (constante del código, nunca del usuario).
   */
  readableSql(userId: string, alias = 'c'): Prisma.Sql {
    const c = Prisma.raw(`"${alias}"`);
    return Prisma.sql`(
      ${c}."userId" = ${userId}
      OR ${c}."teamId" IN (SELECT tm."teamId" FROM "TeamMember" tm WHERE tm."userId" = ${userId})
    )`;
  }

  /** 404 si no existe, 403 si no hay lectura. */
  async assertRead(userId: string, containerId: string): Promise<Container> {
    const container = await this.loadOrThrow(containerId);
    await this.assertReadable(userId, container);
    return container;
  }

  /** 404 si no existe, 403 si no hay escritura. */
  async assertWrite(userId: string, containerId: string): Promise<Container> {
    const container = await this.loadOrThrow(containerId);
    const access = await this.getAccess(userId, container);
    if (!access.canWrite) {
      throw new ForbiddenException('No tienes permiso para modificar esta caja');
    }
    return container;
  }

  /** 403 si no hay lectura sobre una caja ya cargada. */
  async assertReadable(
    userId: string,
    container: { userId: string; teamId: string | null },
  ): Promise<void> {
    const access = await this.getAccess(userId, container);
    if (!access.canRead) {
      throw new ForbiddenException('No tienes acceso a esta caja');
    }
  }

  /** 403 con `message` si el usuario no es el dueño de la caja. */
  assertOwner(
    userId: string,
    container: { userId: string; teamId: string | null },
    message: string,
  ): void {
    if (!resolveContainerAccess(userId, container, null).isOwner) {
      throw new ForbiddenException(message);
    }
  }

  async assertTeamMember(userId: string, teamId: string): Promise<void> {
    const membership = await this.prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId, userId } },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException('No eres miembro de ese equipo');
    }
  }

  /**
   * Valida un nuevo padre: debe existir, el usuario debe poder escribir en él
   * y (si la caja ya existe) no puede crear un ciclo.
   */
  async assertValidParent(
    userId: string,
    newParentId: string,
    containerId?: string,
  ): Promise<void> {
    const parent = await this.prisma.container.findUnique({
      where: { id: newParentId },
    });
    if (!parent) throw new BadRequestException('La caja padre no existe');
    const access = await this.getAccess(userId, parent);
    if (!access.canWrite) {
      throw new ForbiddenException('No tienes permiso sobre la caja padre');
    }
    if (containerId) {
      const cycle = await wouldCreateCycle(containerId, newParentId, (id) =>
        this.getParentId(id),
      );
      if (cycle) {
        throw new BadRequestException(
          `La jerarquía no puede formar un ciclo ni superar ${MAX_HIERARCHY_DEPTH} niveles`,
        );
      }
    }
  }

  private async loadOrThrow(containerId: string): Promise<Container> {
    const container = await this.prisma.container.findUnique({
      where: { id: containerId },
    });
    if (!container) throw new NotFoundException('Caja no encontrada');
    return container;
  }

  private async getParentId(id: string): Promise<string | null> {
    const row = await this.prisma.container.findUnique({
      where: { id },
      select: { parentId: true },
    });
    return row?.parentId ?? null;
  }
}
