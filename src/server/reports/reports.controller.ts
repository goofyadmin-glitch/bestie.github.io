import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportsService } from './reports.service';

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  getDashboard() {
    return this.reportsService.getDashboardSummary();
  }

  @Get('inventory-trend')
  getInventoryTrend(@Query('days') days?: string) {
    const parsed = days ? Number.parseInt(days, 10) : 14;
    return this.reportsService.getInventoryTrend(Number.isFinite(parsed) ? parsed : 14);
  }
}
