import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ContainerAccessService } from '../access/container-access.service';
import {
  CreateTeamDto,
  UpdateTeamDto,
  InviteMemberDto,
  UpdateMemberRoleDto,
} from './dto/team.dto';

@Injectable()
export class TeamsService {
  constructor(
    private prisma: PrismaService,
    private access: ContainerAccessService,
  ) {}

  async create(userId: string, dto: CreateTeamDto) {
    const team = await this.prisma.team.create({
      data: {
        name: dto.name,
        ownerId: userId,
        members: {
          create: {
            userId: userId,
            role: 'admin',
          },
        },
      },
      include: {
        owner: { select: { name: true } },
        _count: { select: { members: true } },
      },
    });

    return this.formatTeam(team);
  }

  async findAll(userId: string) {
    const teams = await this.prisma.team.findMany({
      where: {
        OR: [
          { ownerId: userId },
          { members: { some: { userId } } },
        ],
      },
      include: {
        owner: { select: { name: true } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return teams.map((team) => this.formatTeam(team));
  }

  async findOne(userId: string, teamId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        owner: { select: { name: true } },
        members: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
        _count: { select: { members: true } },
      },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    const isMember = team.members.some((m) => m.userId === userId);
    if (!isMember && team.ownerId !== userId) {
      throw new ForbiddenException('No eres miembro de este equipo');
    }

    return {
      ...this.formatTeam(team),
      members: team.members.map((m) => ({
        id: m.id,
        userId: m.userId,
        userName: m.user.name,
        userEmail: m.user.email,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    };
  }

  async update(userId: string, teamId: string, dto: UpdateTeamDto) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    if (team.ownerId !== userId) {
      throw new ForbiddenException('Solo el dueño del equipo puede modificarlo');
    }

    const updated = await this.prisma.team.update({
      where: { id: teamId },
      data: { name: dto.name },
      include: {
        owner: { select: { name: true } },
        _count: { select: { members: true } },
      },
    });

    return this.formatTeam(updated);
  }

  async remove(userId: string, teamId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    if (team.ownerId !== userId) {
      throw new ForbiddenException('Solo el dueño del equipo puede eliminarlo');
    }

    await this.prisma.team.delete({ where: { id: teamId } });

    return { message: 'Equipo eliminado' };
  }

  async inviteMember(userId: string, teamId: string, dto: InviteMemberDto) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: { select: { userId: true, role: true } },
      },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    this.assertAdminOrOwner(
      team,
      userId,
      'Solo los administradores pueden invitar miembros',
    );

    const invitedUser = await this.prisma.user.findFirst({
      where: { email: { equals: dto.email.trim(), mode: 'insensitive' } },
    });

    if (!invitedUser) {
      throw new BadRequestException('No existe un usuario con ese correo');
    }

    const existingMember = team.members.find((m) => m.userId === invitedUser.id);
    if (existingMember) {
      throw new BadRequestException('Ese usuario ya es miembro del equipo');
    }

    const member = await this.prisma.teamMember.create({
      data: {
        teamId,
        userId: invitedUser.id,
        role: dto.role || 'member',
      },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    return {
      id: member.id,
      userId: member.userId,
      userName: member.user.name,
      userEmail: member.user.email,
      role: member.role,
      joinedAt: member.joinedAt,
    };
  }

  async updateMemberRole(
    userId: string,
    teamId: string,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: { members: { select: { id: true, userId: true, role: true } } },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    this.assertAdminOrOwner(
      team,
      userId,
      'Solo los administradores pueden cambiar roles',
    );

    const target = team.members.find((m) => m.id === memberId);
    if (!target) {
      throw new NotFoundException('Miembro no encontrado en este equipo');
    }
    if (target.userId === team.ownerId) {
      throw new BadRequestException('No se puede cambiar el rol del dueño del equipo');
    }

    const member = await this.prisma.teamMember.update({
      where: { id: target.id },
      data: { role: dto.role },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    return {
      id: member.id,
      userId: member.userId,
      userName: member.user.name,
      userEmail: member.user.email,
      role: member.role,
      joinedAt: member.joinedAt,
    };
  }

  async removeMember(userId: string, teamId: string, memberId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: { members: { select: { id: true, userId: true, role: true } } },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    const userMembership = team.members.find((m) => m.userId === userId);
    const memberToRemove = team.members.find((m) => m.id === memberId);

    if (!memberToRemove) {
      throw new NotFoundException('Miembro no encontrado en este equipo');
    }

    // Puede quitar: dueño, admin o uno mismo
    const canRemove =
      team.ownerId === userId ||
      userMembership?.role === 'admin' ||
      memberToRemove.userId === userId;

    if (!canRemove) {
      throw new ForbiddenException('No tienes permiso para quitar a este miembro');
    }

    // El dueño no se puede quitar
    if (memberToRemove.userId === team.ownerId) {
      throw new BadRequestException('No se puede quitar al dueño del equipo');
    }

    await this.prisma.teamMember.deleteMany({ where: { id: memberId, teamId } });

    return { message: 'Miembro eliminado' };
  }

  async getTeamContainers(userId: string, teamId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });

    if (!team) {
      throw new NotFoundException('Equipo no encontrado');
    }

    await this.access.assertTeamMember(userId, teamId);

    const containers = await this.prisma.container.findMany({
      where: { teamId },
      include: {
        _count: { select: { items: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return containers.map((c) => ({
      id: c.id,
      name: c.name,
      location: c.location,
      row: c.row,
      column: c.column,
      description: c.description,
      qrCode: c.qrCode,
      color: c.color,
      itemCount: c._count.items,
      ownerName: c.user.name,
      createdAt: c.createdAt,
    }));
  }

  /** Regla «admin o dueño»: debe ser miembro y, además, admin o dueño del equipo. */
  private assertAdminOrOwner(
    team: { ownerId: string; members: { userId: string; role: string }[] },
    userId: string,
    message: string,
  ): void {
    const membership = team.members.find((m) => m.userId === userId);
    if (!membership || (membership.role !== 'admin' && team.ownerId !== userId)) {
      throw new ForbiddenException(message);
    }
  }

  private formatTeam(team: any) {
    return {
      id: team.id,
      name: team.name,
      ownerId: team.ownerId,
      ownerName: team.owner?.name,
      memberCount: team._count?.members || 0,
      createdAt: team.createdAt,
    };
  }
}
