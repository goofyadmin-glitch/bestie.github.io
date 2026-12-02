import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertRecipeDto } from './dto/recipes.dto';

@Injectable()
export class RecipesService {
  constructor(private readonly prisma: PrismaService) {}

  private withCostMetrics<
    T extends {
      yieldQuantity: number;
      items: Array<{
        quantity: unknown;
        ingredient: { avgCostPerUnitCents: unknown };
      }>;
    },
  >(recipe: T) {
    const batchCostCents = Math.round(
      recipe.items.reduce(
        (sum, item) =>
          sum + Number(item.quantity) * Number(item.ingredient.avgCostPerUnitCents),
        0,
      ),
    );
    const unitCostCents =
      recipe.yieldQuantity > 0 ? Math.round(batchCostCents / recipe.yieldQuantity) : 0;

    return {
      ...recipe,
      batchCostCents,
      unitCostCents,
    };
  }

  async findAll() {
    const recipes = await this.prisma.recipe.findMany({
      orderBy: { product: { name: 'asc' } },
      include: {
        product: {
          select: { id: true, name: true, sku: true, sellingPriceCents: true },
        },
        items: {
          include: {
            ingredient: {
              select: {
                id: true,
                name: true,
                sku: true,
                baseUnit: true,
                currentStock: true,
                avgCostPerUnitCents: true,
              },
            },
          },
        },
      },
    });

    return recipes.map((r) => this.withCostMetrics(r));
  }

  async upsertForProduct(productId: string, dto: UpsertRecipeDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found');

    const recipe = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.recipe.findUnique({ where: { productId } });
      if (existing) {
        await tx.recipeItem.deleteMany({ where: { recipeId: existing.id } });
        return tx.recipe.update({
          where: { id: existing.id },
          data: {
            yieldQuantity: dto.yieldQuantity,
            prepMinutes: dto.prepMinutes ?? 0,
            bakeMinutes: dto.bakeMinutes ?? 0,
            instructions: dto.instructions,
            items: {
              create: dto.items.map((item) => ({
                ingredientId: item.ingredientId,
                quantity: item.quantity,
              })),
            },
          },
          include: {
            product: { select: { id: true, name: true, sku: true, sellingPriceCents: true } },
            items: { include: { ingredient: true } },
          },
        });
      }

      return tx.recipe.create({
        data: {
          productId,
          yieldQuantity: dto.yieldQuantity,
          prepMinutes: dto.prepMinutes ?? 0,
          bakeMinutes: dto.bakeMinutes ?? 0,
          instructions: dto.instructions,
          items: {
            create: dto.items.map((item) => ({
              ingredientId: item.ingredientId,
              quantity: item.quantity,
            })),
          },
        },
        include: {
          product: { select: { id: true, name: true, sku: true, sellingPriceCents: true } },
          items: { include: { ingredient: true } },
        },
      });
    });

    return this.withCostMetrics(recipe);
  }
}
