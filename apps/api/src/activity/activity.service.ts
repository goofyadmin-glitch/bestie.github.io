import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface LogActivityParams {
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Prisma.InputJsonValue;
  actorId?: string;
}

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  logTx(tx: Prisma.TransactionClient, params: LogActivityParams) {
    return tx.activityLog.create({
      data: {
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        summary: params.summary,
        metadata: params.metadata,
        actorId: params.actorId,
      },
    });
  }

  async getAdminFeed(limit = 100) {
    const [logs, receipts] = await Promise.all([
      this.prisma.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
      }),
      this.prisma.paymentReceipt.findMany({
        orderBy: { issuedAt: 'desc' },
        take: limit,
        include: {
          order: { select: { id: true, orderNumber: true, type: true, customerName: true } },
          issuedBy: { select: { id: true, name: true, role: true } },
        },
      }),
    ]);

    return { logs, receipts };
  }
}
