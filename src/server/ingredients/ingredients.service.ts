import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { ActivityService } from '../activity/activity.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdjustStockDto,
  CreateIngredientDto,
  ReceiveStockDto,
  UpdateIngredientDto,
} from './dto/ingredients.dto';

@Injectable()
export class IngredientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService?: ActivityService,
  ) {}

  findAll() {
    return this.prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        supplier: { select: { id: true, name: true } },
        stockLots: {
          where: { quantityRemaining: { gt: 0 } },
          orderBy: [{ expiresAt: 'asc' }, { receivedAt: 'asc' }],
        },
      },
    });
  }

  async getAlerts(expiringDays = 7) {
    const ingredients = await this.prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    const lowStock = ingredients.filter(
      (ing) => Number(ing.currentStock) <= Number(ing.reorderLevel),
    );

    const cutoff = new Date(Date.now() + expiringDays * 24 * 60 * 60 * 1000);
    const expiringLots = await this.prisma.stockLot.findMany({
      where: {
        quantityRemaining: { gt: 0 },
        expiresAt: { lte: cutoff },
      },
      orderBy: { expiresAt: 'asc' },
      include: {
        ingredient: { select: { id: true, name: true, sku: true, baseUnit: true } },
      },
    });

    return { lowStock, expiringLots };
  }

  async create(dto: CreateIngredientDto) {
    const existing = await this.prisma.ingredient.findUnique({ where: { sku: dto.sku } });
    if (existing) {
      throw new ConflictException(`Ingredient SKU ${dto.sku} already exists`);
    }

    return this.prisma.ingredient.create({
      data: {
        name: dto.name.trim(),
        sku: dto.sku.trim().toUpperCase(),
        baseUnit: dto.baseUnit,
        reorderLevel: dto.reorderLevel,
        avgCostPerUnitCents: dto.avgCostPerUnitCents ?? 0,
        supplierId: dto.supplierId,
      },
    });
  }

  async update(ingredientId: string, dto: UpdateIngredientDto) {
    const existing = await this.prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });
    if (!existing) throw new NotFoundException('Ingredient not found');

    const data: Prisma.IngredientUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.baseUnit !== undefined) data.baseUnit = dto.baseUnit;
    if (dto.reorderLevel !== undefined) data.reorderLevel = dto.reorderLevel;
    if (dto.avgCostPerUnitCents !== undefined) {
      data.avgCostPerUnitCents = dto.avgCostPerUnitCents;
    }
    if (dto.supplierId !== undefined) {
      data.supplier = dto.supplierId
        ? { connect: { id: dto.supplierId } }
        : { disconnect: true };
    }

    return this.prisma.ingredient.update({ where: { id: ingredientId }, data });
  }

  async remove(ingredientId: string) {
    const existing = await this.prisma.ingredient.findUnique({
      where: { id: ingredientId },
    });
    if (!existing) throw new NotFoundException('Ingredient not found');

    // Soft delete: ingredients are referenced by recipe items and historical
    // stock movements, so we deactivate instead of hard-deleting.
    return this.prisma.ingredient.update({
      where: { id: ingredientId },
      data: { isActive: false },
    });
  }

  async receiveStock(ingredientId: string, dto: ReceiveStockDto, createdById?: string) {
    return this.prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.findUnique({ where: { id: ingredientId } });
      if (!ingredient) throw new NotFoundException('Ingredient not found');

      const prevStock = Number(ingredient.currentStock);
      const prevCost = Number(ingredient.avgCostPerUnitCents);
      const newStock = prevStock + dto.quantity;
      const weightedAvgCost =
        newStock > 0
          ? (prevStock * prevCost + dto.quantity * dto.unitCostCents) / newStock
          : dto.unitCostCents;

      const lot = await tx.stockLot.create({
        data: {
          ingredientId,
          supplierId: dto.supplierId ?? ingredient.supplierId,
          lotCode: dto.lotCode,
          quantityReceived: dto.quantity,
          quantityRemaining: dto.quantity,
          unitCostCents: dto.unitCostCents,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        },
      });

      const updatedIngredient = await tx.ingredient.update({
        where: { id: ingredientId },
        data: {
          currentStock: { increment: dto.quantity },
          avgCostPerUnitCents: weightedAvgCost.toFixed(4),
        },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId,
          stockLotId: lot.id,
          type: StockMovementType.PURCHASE,
          quantityDelta: dto.quantity,
          reason: dto.lotCode ? `Received lot ${dto.lotCode}` : 'Stock received',
          createdById,
        },
      });

      if (this.activityService) {
        await this.activityService.logTx(tx, {
          action: 'STOCK_RECEIVED',
          entityType: 'INGREDIENT',
          entityId: ingredientId,
          summary: `Received ${dto.quantity} ${ingredient.baseUnit} of ${ingredient.name}`,
          actorId: createdById,
        });
      }

      return { ingredient: updatedIngredient, lot };
    });
  }

  async adjustStock(ingredientId: string, dto: AdjustStockDto, createdById?: string) {
    if (dto.quantityDelta === 0) {
      throw new BadRequestException('Adjustment quantityDelta cannot be 0');
    }
    if (dto.type === StockMovementType.WASTE && dto.quantityDelta > 0) {
      throw new BadRequestException('WASTE adjustment must have a negative quantityDelta');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.quantityDelta < 0) {
        return this.deductFromLotsTx(
          tx,
          ingredientId,
          Math.abs(dto.quantityDelta),
          dto.type,
          dto.reason ?? 'Manual stock adjustment',
          undefined,
          createdById,
        );
      }

      const ingredient = await tx.ingredient.findUnique({ where: { id: ingredientId } });
      if (!ingredient) throw new NotFoundException('Ingredient not found');

      const updated = await tx.ingredient.update({
        where: { id: ingredientId },
        data: { currentStock: { increment: dto.quantityDelta } },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId,
          type: dto.type,
          quantityDelta: dto.quantityDelta,
          reason: dto.reason ?? 'Manual stock addition',
          createdById,
        },
      });

      return updated;
    });
  }

  /**
   * Atomically deduct ingredient stock across FIFO StockLots inside a Prisma transaction.
   */
  async deductFromLotsTx(
    tx: Prisma.TransactionClient,
    ingredientId: string,
    amountToDeduct: number,
    movementType: StockMovementType,
    reason: string,
    referenceId?: string,
    createdById?: string,
  ) {
    const ingredient = await tx.ingredient.findUnique({ where: { id: ingredientId } });
    if (!ingredient) throw new NotFoundException('Ingredient not found');

    const available = Number(ingredient.currentStock);
    if (available < amountToDeduct) {
      throw new BadRequestException(
        `Insufficient stock for ${ingredient.name}: needed ${amountToDeduct}, available ${available}`,
      );
    }

    const lots = await tx.stockLot.findMany({
      where: { ingredientId, quantityRemaining: { gt: 0 } },
      orderBy: [{ expiresAt: 'asc' }, { receivedAt: 'asc' }],
    });

    let remainingToDeduct = amountToDeduct;

    for (const lot of lots) {
      if (remainingToDeduct <= 0) break;
      const lotAvailable = Number(lot.quantityRemaining);
      const take = Math.min(lotAvailable, remainingToDeduct);

      await tx.stockLot.update({
        where: { id: lot.id },
        data: { quantityRemaining: { decrement: take } },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId,
          stockLotId: lot.id,
          type: movementType,
          quantityDelta: -take,
          reason,
          referenceId,
          createdById,
        },
      });

      remainingToDeduct = Math.round((remainingToDeduct - take) * 1000) / 1000;
    }

    // Fallback movement if historical stock existed outside tracked lots
    if (remainingToDeduct > 0) {
      await tx.stockMovement.create({
        data: {
          ingredientId,
          type: movementType,
          quantityDelta: -remainingToDeduct,
          reason,
          referenceId,
          createdById,
        },
      });
    }

    return tx.ingredient.update({
      where: { id: ingredientId },
      data: { currentStock: { decrement: amountToDeduct } },
    });
  }
}
