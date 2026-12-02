import { Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import { formatCents } from '@bms/shared';
import { ActivityService } from '../activity/activity.service';
import { PrismaService } from '../prisma/prisma.service';

export interface ReceiptSnapshot {
  receiptNumber: string;
  orderNumber: string;
  orderType: string;
  issuedAt: string;
  cashierName: string;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  paymentMethod: PaymentMethod;
  items: Array<{
    name: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}

interface OrderForReceipt {
  id: string;
  orderNumber: string;
  type: string;
  customerName: string | null;
  customerPhone: string | null;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  paymentMethod: PaymentMethod;
  items: Array<{
    productNameSnapshot: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: ActivityService,
  ) {}

  async issueReceiptTx(
    tx: Prisma.TransactionClient,
    order: OrderForReceipt,
    issuedById: string,
    cashierName: string,
    amountPaidCents = order.paidCents,
    paymentMethod = order.paymentMethod,
  ) {
    const issuedAt = new Date();
    const datePart = issuedAt.toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const receiptNumber = `RCP-${datePart}-${suffix}`;

    const snapshot: ReceiptSnapshot = {
      receiptNumber,
      orderNumber: order.orderNumber,
      orderType: order.type,
      issuedAt: issuedAt.toISOString(),
      cashierName,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      amountPaidCents,
      paymentMethod,
      items: order.items.map((item) => ({
        name: item.productNameSnapshot,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        lineTotalCents: item.lineTotalCents,
      })),
    };

    const receipt = await tx.paymentReceipt.create({
      data: {
        receiptNumber,
        orderId: order.id,
        amountPaidCents,
        paymentMethod,
        issuedById,
        issuedAt,
        receiptSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      },
    });

    await this.activityService.logTx(tx, {
      action: 'RECEIPT_ISSUED',
      entityType: 'RECEIPT',
      entityId: receipt.id,
      summary: `Payment receipt ${receiptNumber} (${formatCents(amountPaidCents)}, ${paymentMethod}) saved for ${order.orderNumber}`,
      metadata: {
        receiptId: receipt.id,
        receiptNumber,
        orderId: order.id,
        orderNumber: order.orderNumber,
        amountPaidCents,
        paymentMethod,
      },
      actorId: issuedById,
    });

    return receipt;
  }

  findAll() {
    return this.prisma.paymentReceipt.findMany({
      orderBy: { issuedAt: 'desc' },
      take: 100,
      include: {
        order: { select: { id: true, orderNumber: true, type: true, status: true } },
        issuedBy: { select: { id: true, name: true } },
      },
    });
  }

  async findOne(id: string) {
    const receipt = await this.prisma.paymentReceipt.findUnique({
      where: { id },
      include: {
        order: { select: { id: true, orderNumber: true, type: true, status: true } },
        issuedBy: { select: { id: true, name: true } },
      },
    });
    if (!receipt) throw new NotFoundException('Receipt not found');
    return receipt;
  }

  async renderHtml(id: string) {
    const receipt = await this.findOne(id);
    const snap = receipt.receiptSnapshot as unknown as ReceiptSnapshot;

    const rows = snap.items
      .map(
        (item) => `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td style="text-align:center">${item.quantity}</td>
        <td style="text-align:right">${formatCents(item.unitPriceCents)}</td>
        <td style="text-align:right">${formatCents(item.lineTotalCents)}</td>
      </tr>`,
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(snap.receiptNumber)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1c1917; max-width: 420px; margin: 24px auto; padding: 16px; border: 1px solid #e7e5e4; border-radius: 8px; }
    h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
    .meta { font-size: 12px; color: #57534e; text-align: center; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 12px 0; }
    th, td { padding: 6px 4px; border-bottom: 1px dashed #d6d3d1; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #57534e; }
    .totals { font-size: 13px; margin-top: 12px; }
    .totals div { display: flex; justify-content: space-between; margin: 4px 0; }
    .grand { font-weight: 700; font-size: 15px; border-top: 1px solid #1c1917; padding-top: 6px; margin-top: 6px; }
    .footer { text-align: center; font-size: 11px; color: #78716c; margin-top: 16px; }
  </style>
</head>
<body>
  <h1>Bestie Bakery</h1>
  <div class="meta">
    Receipt: <strong>${escapeHtml(snap.receiptNumber)}</strong><br/>
    Order: ${escapeHtml(snap.orderNumber)} (${escapeHtml(snap.orderType)})<br/>
    Issued: ${new Date(snap.issuedAt).toLocaleString()}<br/>
    Cashier: ${escapeHtml(snap.cashierName)}${
      snap.customerName ? `<br/>Customer: ${escapeHtml(snap.customerName)}` : ''
    }
  </div>
  <table>
    <thead>
      <tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${formatCents(snap.subtotalCents)}</span></div>
    ${snap.discountCents > 0 ? `<div><span>Discount</span><span>-${formatCents(snap.discountCents)}</span></div>` : ''}
    ${snap.taxCents > 0 ? `<div><span>Tax</span><span>${formatCents(snap.taxCents)}</span></div>` : ''}
    <div class="grand"><span>Total</span><span>${formatCents(snap.totalCents)}</span></div>
    <div><span>Paid (${escapeHtml(snap.paymentMethod)})</span><span>${formatCents(snap.amountPaidCents)}</span></div>
  </div>
  <div class="footer">Thank you for your business!</div>
</body>
</html>`;

    return { receiptNumber: snap.receiptNumber, html };
  }

  async renderText(id: string) {
    const receipt = await this.findOne(id);
    const snap = receipt.receiptSnapshot as unknown as ReceiptSnapshot;

    const lines = [
      '========================================',
      '              BESTIE BAKERY             ',
      '========================================',
      `Receipt : ${snap.receiptNumber}`,
      `Order   : ${snap.orderNumber} (${snap.orderType})`,
      `Date    : ${new Date(snap.issuedAt).toLocaleString()}`,
      `Cashier : ${snap.cashierName}`,
    ];
    if (snap.customerName) {
      lines.push(`Customer: ${snap.customerName}`);
    }
    lines.push('----------------------------------------');
    for (const item of snap.items) {
      lines.push(
        `${item.name} x${item.quantity} @ ${formatCents(item.unitPriceCents)} = ${formatCents(item.lineTotalCents)}`,
      );
    }
    lines.push('----------------------------------------');
    lines.push(`Subtotal : ${formatCents(snap.subtotalCents)}`);
    if (snap.discountCents > 0) {
      lines.push(`Discount : -${formatCents(snap.discountCents)}`);
    }
    if (snap.taxCents > 0) {
      lines.push(`Tax      : ${formatCents(snap.taxCents)}`);
    }
    lines.push(`TOTAL    : ${formatCents(snap.totalCents)}`);
    lines.push(`PAID     : ${formatCents(snap.amountPaidCents)} (${snap.paymentMethod})`);
    lines.push('========================================');
    lines.push('      Thank you for your business!      ');

    return { receiptNumber: snap.receiptNumber, text: lines.join('\n') };
  }
}
