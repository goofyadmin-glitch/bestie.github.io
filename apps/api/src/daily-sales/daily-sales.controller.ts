import { Controller, Get, Query, Res, StreamableFile, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { DailySalesService } from './daily-sales.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.MANAGER)
@Controller('reports/daily-sales')
export class DailySalesController {
  constructor(private readonly dailySalesService: DailySalesService) {}

  @Get()
  list(@Query('from') from?: string, @Query('to') to?: string) {
    return this.dailySalesService.list(from, to);
  }

  @Get('export')
  async export(
    @Res({ passthrough: true }) res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const { buffer, filename } = await this.dailySalesService.buildDailySalesWorkbook(from, to);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    return new StreamableFile(buffer);
  }
}
