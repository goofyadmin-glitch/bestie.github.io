import { Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { Workbook } from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_RANGE_DAYS = 30;
const MAX_RANGE_DAYS = 366;

export interface DailySalesRecord {
  dateKey: string;
  orderCount: number;
  cancelledCount: number;
  grossSalesCents: number;
  collectedCents: number;
  itemsSold: number;
}

function startOfLocalDay(value: Date): Date {
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
}

function addDays(value: Date, days: number): Date {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

function toDateKey(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const dayOfMonth = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${dayOfMonth}`;
}

@Injectable()
export class DailySalesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Rebuilds the stored aggregate for a single day from its orders so the
   * persisted record always reconciles with the Orders module.
   */
  async recomputeDay(day: Date): Promise<DailySalesRecord> {
    const dayStart = startOfLocalDay(day);
    const dayEnd = addDays(dayStart, 1);

    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: dayStart, lt: dayEnd } },
      select: {
        status: true,
        totalCents: true,
        paidCents: true,
        items: { select: { quantity: true } },
      },
    });

    let orderCount = 0;
    let cancelledCount = 0;
    let grossSalesCents = 0;
    let collectedCents = 0;
    let itemsSold = 0;

    for (const order of orders) {
      if (order.status === OrderStatus.CANCELLED) {
        cancelledCount += 1;
        continue;
      }
      orderCount += 1;
      grossSalesCents += order.totalCents;
      collectedCents += order.paidCents;
      for (const item of order.items) {
        itemsSold += item.quantity;
      }
    }

    const dateKey = toDateKey(dayStart);
    const aggregate = {
      orderCount,
      cancelledCount,
      grossSalesCents,
      collectedCents,
      itemsSold,
    };

    return this.prisma.dailySales.upsert({
      where: { dateKey },
      create: { dateKey, ...aggregate },
      update: aggregate,
    });
  }

  /** Rebuilds the stored aggregates for every day in the inclusive range. */
  async recomputeRange(from: Date, to: Date): Promise<void> {
    const start = startOfLocalDay(from);
    const end = startOfLocalDay(to);
    const days: Date[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) {
      days.push(new Date(day));
    }
    await Promise.all(days.map((day) => this.recomputeDay(day)));
  }

  /** Returns the persisted daily sales records for the requested range. */
  async list(from?: string, to?: string): Promise<DailySalesRecord[]> {
    const { start, end } = this.resolveRange(from, to);
    return this.syncAndRead(start, end);
  }

  /** Builds an .xlsx workbook of the daily sales records for the range. */
  async buildDailySalesWorkbook(
    from?: string,
    to?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const { start, end } = this.resolveRange(from, to);
    const records = await this.syncAndRead(start, end);

    const workbook = new Workbook();
    workbook.creator = 'Bestie Bakery BMS';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Daily Sales');
    sheet.columns = [
      { header: 'Date', key: 'dateKey', width: 14 },
      { header: 'Orders', key: 'orderCount', width: 10 },
      { header: 'Cancelled', key: 'cancelledCount', width: 12 },
      { header: 'Gross Sales (UGX)', key: 'grossSales', width: 18 },
      { header: 'Collected (UGX)', key: 'collected', width: 18 },
      { header: 'Items Sold', key: 'itemsSold', width: 12 },
    ];

    const ordered = [...records].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    for (const record of ordered) {
      sheet.addRow({
        dateKey: record.dateKey,
        orderCount: record.orderCount,
        cancelledCount: record.cancelledCount,
        grossSales: record.grossSalesCents / 100,
        collected: record.collectedCents / 100,
        itemsSold: record.itemsSold,
      });
    }

    const totals = ordered.reduce(
      (acc, record) => ({
        orderCount: acc.orderCount + record.orderCount,
        cancelledCount: acc.cancelledCount + record.cancelledCount,
        grossSales: acc.grossSales + record.grossSalesCents / 100,
        collected: acc.collected + record.collectedCents / 100,
        itemsSold: acc.itemsSold + record.itemsSold,
      }),
      { orderCount: 0, cancelledCount: 0, grossSales: 0, collected: 0, itemsSold: 0 },
    );
    const totalRow = sheet.addRow({ dateKey: 'TOTAL', ...totals });
    totalRow.font = { bold: true };

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFCE7F3' },
    };
    sheet.getColumn('grossSales').numFmt = '#,##0.00';
    sheet.getColumn('collected').numFmt = '#,##0.00';
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    const data = await workbook.xlsx.writeBuffer();
    const filename = `bestie-bakery-daily-sales-${toDateKey(start)}_to_${toDateKey(end)}.xlsx`;

    return { buffer: Buffer.from(data as ArrayBuffer), filename };
  }

  private async syncAndRead(start: Date, end: Date): Promise<DailySalesRecord[]> {
    await this.recomputeRange(start, end);
    return this.prisma.dailySales.findMany({
      where: { dateKey: { gte: toDateKey(start), lte: toDateKey(end) } },
      orderBy: { dateKey: 'desc' },
    });
  }

  private resolveRange(from?: string, to?: string): { start: Date; end: Date } {
    const today = startOfLocalDay(new Date());

    let end = this.parseDateKey(to) ?? today;
    if (end > today) end = today;

    let start = this.parseDateKey(from) ?? addDays(end, -(DEFAULT_RANGE_DAYS - 1));
    if (start > end) start = end;

    const minStart = addDays(end, -(MAX_RANGE_DAYS - 1));
    if (start < minStart) start = minStart;

    return { start, end };
  }

  private parseDateKey(value?: string): Date | null {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
