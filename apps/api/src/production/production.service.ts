import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ProductionStatus, StockMovementType } from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import { IngredientsService } from '../ingredients/ingredients.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CompleteProductionBatchDto,
  CreateProductionBatchDto,
} from './dto/production.dto';

@Injectable()
export class ProductionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingredientsService: IngredientsService,
    private readonly activityService: ActivityService,
  ) {}

  findAll() {
    return this.prisma.productionBatch.findMany({
      orderBy: [{ scheduledFor: 'desc' }, { createdAt: 'desc' }],
      include: {
        recipe: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            items: {
              include: {
                ingredient: {
                  select: { id: true, name: true, baseUnit: true, currentStock: true },
                },
              },
            },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });
  }

  async create(dto: CreateProductionBatchDto, createdById: string) {
    const recipe = await this.prisma.recipe.findUnique({ where: { id: dto.recipeId } });
    if (!recipe) throw new NotFoundException('Recipe not found');

    const plannedQty = Math.max(1, Math.round(recipe.yieldQuantity * dto.multiplier));
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();

    return this.prisma.productionBatch.create({
      data: {
        batchNumber: `BATCH-${datePart}-${suffix}`,
        recipeId: dto.recipeId,
        multiplier: dto.multiplier,
        plannedQty,
        scheduledFor: new Date(dto.scheduledFor),
        notes: dto.notes,
        createdById,
      },
      include: {
        recipe: { include: { product: true } },
      },
    });
  }

  async start(id: string) {
    const batch = await this.prisma.productionBatch.findUnique({ where: { id } });
    if (!batch) throw new NotFoundException('Production batch not found');
    if (batch.status !== ProductionStatus.PLANNED) {
      throw new BadRequestException('Only PLANNED batches can be started');
    }
    return this.prisma.productionBatch.update({
      where: { id },
      data: { status: ProductionStatus.IN_PROGRESS },
    });
  }

  async complete(id: string, dto: CompleteProductionBatchDto, userId: string) {
    const wasteQty = dto.wasteQty ?? 0;
    if (wasteQty > dto.actualQty) {
      throw new BadRequestException('wasteQty cannot exceed actualQty');
    }

    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.productionBatch.findUnique({
        where: { id },
        include: {
          recipe: {
            include: {
              product: true,
              items: true,
            },
          },
        },
      });
      if (!batch) throw new NotFoundException('Production batch not found');
      if (
        batch.status === ProductionStatus.COMPLETED ||
        batch.status === ProductionStatus.CANCELLED
      ) {
        throw new BadRequestException(`Batch is already ${batch.status}`);
      }

      const multiplier = Number(batch.multiplier);
      for (const item of batch.recipe.items) {
        const needed = Math.round(Number(item.quantity) * multiplier * 1000) / 1000;
        await this.ingredientsService.deductFromLotsTx(
          tx,
          item.ingredientId,
          needed,
          StockMovementType.PRODUCTION_USE,
          `Production batch ${batch.batchNumber}`,
          batch.id,
          userId,
        );
      }

      const sellableQty = dto.actualQty - wasteQty;
      if (batch.recipe.product.trackInventory && sellableQty > 0) {
        await tx.product.update({
          where: { id: batch.recipe.productId },
          data: { currentStock: { increment: sellableQty } },
        });
      }

      const completed = await tx.productionBatch.update({
        where: { id },
        data: {
          status: ProductionStatus.COMPLETED,
          actualQty: dto.actualQty,
          wasteQty,
          completedAt: new Date(),
          notes: dto.notes ?? batch.notes,
        },
        include: {
          recipe: { include: { product: true } },
        },
      });

      await this.activityService.logTx(tx, {
        action: 'BATCH_COMPLETED',
        entityType: 'PRODUCTION',
        entityId: completed.id,
        summary: `Batch ${completed.batchNumber} completed (${sellableQty} ${batch.recipe.product.name} added to stock)`,
        actorId: userId,
      });

      return completed;
    });
  }

  async cancel(id: string) {
    const batch = await this.prisma.productionBatch.findUnique({ where: { id } });
    if (!batch) throw new NotFoundException('Production batch not found');
    if (batch.status === ProductionStatus.COMPLETED) {
      throw new BadRequestException('Completed batches cannot be cancelled');
    }
    return this.prisma.productionBatch.update({
      where: { id },
      data: { status: ProductionStatus.CANCELLED },
    });
  }
}
