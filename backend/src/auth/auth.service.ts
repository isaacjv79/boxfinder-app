import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto, AuthResponse } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);
    const existingUser = await this.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('Ese correo ya está registrado');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: dto.name,
      },
    });

    // Generate token
    const token = this.generateToken(user.id, user.email);

    return {
      access_token: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.findByEmail(normalizeEmail(dto.email));

    if (!user) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(dto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    // Generate token
    const token = this.generateToken(user.id, user.email);

    return {
      access_token: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }

  async validateUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true },
    });
  }

  async deleteAccount(
    userId: string,
    password: string,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Contraseña incorrecta');
    }

    // Delete all user data (cascading deletes handled by Prisma)
    await this.prisma.$transaction(async (tx) => {
      // Delete items in user's containers
      await tx.item.deleteMany({
        where: { container: { userId } },
      });

      // Delete user's containers
      await tx.container.deleteMany({
        where: { userId },
      });

      // Remove user from teams (as member)
      await tx.teamMember.deleteMany({
        where: { userId },
      });

      // Delete teams owned by user
      await tx.team.deleteMany({
        where: { ownerId: userId },
      });

      // Finally delete the user
      await tx.user.delete({
        where: { id: userId },
      });
    });

    return { message: 'Cuenta eliminada' };
  }

  /** Exacto primero; si no, insensible a mayúsculas (cuentas viejas). */
  private async findByEmail(email: string) {
    const exact = await this.prisma.user.findUnique({ where: { email } });
    if (exact) return exact;
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
    });
  }

  private generateToken(userId: string, email: string): string {
    return this.jwtService.sign({ sub: userId, email });
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
