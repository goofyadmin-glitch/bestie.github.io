import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, OrderType, PaymentMethod } from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { DailySalesService } from '../daily-sales/daily-sales.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReceiptsService } from '../receipts/receipts.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/orders.dto';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receiptsService: ReceiptsService,
    private readonly activityService: ActivityService,
    private readonly dailySalesService: DailySalesService,
  ) {}

  findAll(type?: OrderType) {
    return this.prisma.order.findMany({
      where: type ? { type } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        items: true,
        cashier: { select: { id: true, name: true } },
        receipts: {
          orderBy: { issuedAt: 'desc' },
          select: {
            id: true,
            receiptNumber: true,
            amountPaidCents: true,
            paymentMethod: true,
            issuedAt: true,
          },
        },
      },
    });
  }

  async create(dto: CreateOrderDto, user: AuthenticatedUser) {
    if (dto.type === OrderType.PRE_ORDER && !dto.customerName) {
      throw new BadRequestException('customerName is required for PRE_ORDER');
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const productIds = [...new Set(dto.items.map((i) => i.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let subtotalCents = 0;
      const orderItemsData: Array<{
        productId: string;
        productNameSnapshot: string;
        unitPriceCents: number;
        quantity: number;
        lineTotalCents: number;
      }> = [];

      for (const item of dto.items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found or inactive`);
        }

        if (dto.type === OrderType.POS && product.trackInventory) {
          if (product.currentStock < item.quantity) {
            throw new BadRequestException(
              `Insufficient shelf stock for ${product.name}: available ${product.currentStock}`,
            );
          }
          await tx.product.update({
            where: { id: product.id },
            data: { currentStock: { decrement: item.quantity } },
          });
        }

        const lineTotalCents = product.sellingPriceCents * item.quantity;
        subtotalCents += lineTotalCents;

        orderItemsData.push({
          productId: product.id,
          productNameSnapshot: product.name,
          unitPriceCents: product.sellingPriceCents,
          quantity: item.quantity,
          lineTotalCents,
        });
      }

      const discountCents = dto.discountCents ?? 0;
      const taxCents = dto.taxCents ?? 0;
      const totalCents = Math.max(0, subtotalCents - discountCents + taxCents);
      const isPos = dto.type === OrderType.POS;
      const paidCents = dto.paidCents ?? (isPos ? totalCents : 0);
      const paymentMethod =
        dto.paymentMethod ?? (isPos ? PaymentMethod.CASH : PaymentMethod.UNPAID);

      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();

      const order = await tx.order.create({
        data: {
          orderNumber: `ORD-${datePart}-${suffix}`,
          type: dto.type,
          status: isPos ? OrderStatus.COMPLETED : OrderStatus.PENDING,
          customerName: dto.customerName,
          customerPhone: dto.customerPhone,
          pickupAt: dto.pickupAt ? new Date(dto.pickupAt) : null,
          subtotalCents,
          discountCents,
          taxCents,
          totalCents,
          paidCents,
          paymentMethod,
          notes: dto.notes,
          cashierId: user.id,
          items: { create: orderItemsData },
        },
        include: { items: true },
      });

      await this.activityService.logTx(tx, {
        action: 'ORDER_CREATED',
        entityType: 'ORDER',
        entityId: order.id,
        summary: `${order.type} order ${order.orderNumber} created (${order.items.length} line item(s))`,
        actorId: user.id,
      });

      let receipt = null;
      if (isPos || paidCents > 0) {
        receipt = await this.receiptsService.issueReceiptTx(
          tx,
          order,
          user.id,
          user.name,
          paidCents,
          paymentMethod,
        );
      }

      return { ...order, receipts: receipt ? [receipt] : [] };
    });

    await this.dailySalesService.recomputeDay(order.createdAt);
    return order;
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto, user: AuthenticatedUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: {
          items: { include: { product: true } },
          receipts: true,
        },
      });
      if (!order) throw new NotFoundException('Order not found');

      if (
        order.type === OrderType.PRE_ORDER &&
        order.status !== OrderStatus.COMPLETED &&
        dto.status === OrderStatus.COMPLETED
      ) {
        for (const item of order.items) {
          if (item.product.trackInventory) {
            if (item.product.currentStock < item.quantity) {
              throw new BadRequestException(
                `Insufficient shelf stock for ${item.product.name} to complete pickup`,
              );
            }
            await tx.product.update({
              where: { id: item.productId },
              data: { currentStock: { decrement: item.quantity } },
            });
          }
        }
      }

      if (
        order.status === OrderStatus.COMPLETED &&
        dto.status === OrderStatus.CANCELLED
      ) {
        for (const item of order.items) {
          if (item.product.trackInventory) {
            await tx.product.update({
              where: { id: item.productId },
              data: { currentStock: { increment: item.quantity } },
            });
          }
        }
      }

      const nextPaymentMethod = dto.paymentMethod ?? order.paymentMethod;
      const nextPaidCents =
        dto.paidCents ??
        (dto.status === OrderStatus.COMPLETED && order.paidCents === 0
          ? order.totalCents
          : order.paidCents);

      const updated = await tx.order.update({
        where: { id },
        data: {
          status: dto.status,
          paymentMethod:
            dto.status === OrderStatus.COMPLETED && nextPaymentMethod === PaymentMethod.UNPAID
              ? PaymentMethod.CASH
              : nextPaymentMethod,
          paidCents: nextPaidCents,
        },
        include: { items: true, receipts: true },
      });

      await this.activityService.logTx(tx, {
        action: 'ORDER_STATUS_UPDATED',
        entityType: 'ORDER',
        entityId: updated.id,
        summary: `Order ${updated.orderNumber} updated to ${updated.status}`,
        actorId: user.id,
      });

      if (
        updated.status === OrderStatus.COMPLETED &&
        updated.receipts.length === 0 &&
        updated.paidCents > 0
      ) {
        const receipt = await this.receiptsService.issueReceiptTx(
          tx,
          updated,
          user.id,
          user.name,
          updated.paidCents,
          updated.paymentMethod,
        );
        return { ...updated, receipts: [receipt] };
      }

      return updated;
    });

    await this.dailySalesService.recomputeDay(result.createdAt);
    return result;
  }

  async generateReceipt(orderId: string, user: AuthenticatedUser) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found');

      return this.receiptsService.issueReceiptTx(
        tx,
        order,
        user.id,
        user.name,
        order.paidCents > 0 ? order.paidCents : order.totalCents,
        order.paymentMethod,
      );
    });
  }
}
