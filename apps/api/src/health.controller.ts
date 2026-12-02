import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

const APP_VERSION = process.env.npm_package_version ?? '0.1.0';
const STARTED_AT = Date.now();

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async liveness() {
    await this.assertDatabase();
    return this.snapshot();
  }

  @Get('ready')
  async readiness() {
    await this.assertDatabase();
    return this.snapshot();
  }

  private async assertDatabase(): Promise<void> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is not reachable');
    }
  }

  private snapshot() {
    return {
      status: 'ok',
      database: 'connected',
      version: APP_VERSION,
      environment: process.env.NODE_ENV ?? 'development',
      uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
    };
  }
}
