import { Injectable } from '@nestjs/common';
import { OrderStatus, ProductionStatus } from '@prisma/client';
import { IngredientsService } from '../ingredients/ingredients.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingredientsService: IngredientsService,
  ) {}

  async getDashboardSummary() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [todayOrders, activePreOrders, activeProduction, alerts, topItems] =
      await Promise.all([
        this.prisma.order.findMany({
          where: {
            createdAt: { gte: startOfDay },
            status: { not: OrderStatus.CANCELLED },
          },
          select: { totalCents: true, paidCents: true },
        }),
        this.prisma.order.count({
          where: {
            type: 'PRE_ORDER',
            status: { in: [OrderStatus.PENDING, OrderStatus.IN_KITCHEN, OrderStatus.READY] },
          },
        }),
        this.prisma.productionBatch.count({
          where: {
            status: { in: [ProductionStatus.PLANNED, ProductionStatus.IN_PROGRESS] },
          },
        }),
        this.ingredientsService.getAlerts(7),
        this.prisma.orderItem.groupBy({
          by: ['productNameSnapshot'],
          where: {
            order: {
              createdAt: { gte: startOfDay },
              status: { not: OrderStatus.CANCELLED },
            },
          },
          _sum: { quantity: true, lineTotalCents: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 5,
        }),
      ]);

    const todaySalesCents = todayOrders.reduce((acc, o) => acc + o.totalCents, 0);

    return {
      todayOrdersCount: todayOrders.length,
      todaySalesCents,
      activePreOrders,
      activeProductionBatches: activeProduction,
      lowStockCount: alerts.lowStock.length,
      expiringLotsCount: alerts.expiringLots.length,
      topItems: topItems.map((item) => ({
        name: item.productNameSnapshot,
        quantity: item._sum.quantity ?? 0,
        revenueCents: item._sum.lineTotalCents ?? 0,
      })),
    };
  }

  /**
   * Reconstructs the total ingredient stock level per day over the trailing
   * window, working backwards from the authoritative current stock using the
   * recorded StockMovement deltas.
   */
  async getInventoryTrend(days = 14) {
    const span = Math.min(Math.max(days, 2), 90);

    const windowStart = new Date();
    windowStart.setHours(0, 0, 0, 0);
    windowStart.setDate(windowStart.getDate() - (span - 1));

    const [ingredients, movements] = await Promise.all([
      this.prisma.ingredient.findMany({
        where: { isActive: true },
        select: { currentStock: true },
      }),
      this.prisma.stockMovement.findMany({
        where: { createdAt: { gte: windowStart } },
        select: { createdAt: true, quantityDelta: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const currentTotal = ingredients.reduce((acc, i) => acc + Number(i.currentStock), 0);
    const netInWindow = movements.reduce((acc, m) => acc + Number(m.quantityDelta), 0);

    let running = currentTotal - netInWindow;

    const points: Array<{ date: string; total: number }> = [];
    for (let i = 0; i < span; i++) {
      const dayStart = new Date(windowStart);
      dayStart.setDate(windowStart.getDate() + i);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);

      const dayNet = movements
        .filter((m) => m.createdAt >= dayStart && m.createdAt < dayEnd)
        .reduce((acc, m) => acc + Number(m.quantityDelta), 0);

      running += dayNet;
      const year = dayStart.getFullYear();
      const month = String(dayStart.getMonth() + 1).padStart(2, '0');
      const dayOfMonth = String(dayStart.getDate()).padStart(2, '0');
      points.push({
        date: `${year}-${month}-${dayOfMonth}`,
        total: Math.round(running * 1000) / 1000,
      });
    }

    return { points };
  }
}
