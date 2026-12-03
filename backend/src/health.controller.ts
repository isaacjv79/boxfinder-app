import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from './prisma/prisma.service';

@SkipThrottle()
@Controller()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private prisma: PrismaService) {}

  @Get()
  root() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /** 200 si la base responde a SELECT 1; 503 si no. */
  @Get('health')
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', timestamp: new Date().toISOString() };
    } catch (error) {
      this.logger.error(
        `Healthcheck sin base de datos: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException('Base de datos no disponible');
    }
  }
}
