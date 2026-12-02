import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCategoryDto,
  CreateProductDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from './dto/products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  findAllCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = dto.slug.trim().toLowerCase();
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing) throw new ConflictException('Category slug already exists');

    return this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        slug,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');

    const data: { name?: string; slug?: string; sortOrder?: number } = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;

    if (dto.slug !== undefined) {
      const slug = dto.slug.trim().toLowerCase();
      if (slug !== existing.slug) {
        const clash = await this.prisma.category.findUnique({ where: { slug } });
        if (clash) throw new ConflictException('Category slug already exists');
        data.slug = slug;
      }
    }

    return this.prisma.category.update({ where: { id }, data });
  }

  async removeCategory(id: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      select: { name: true, _count: { select: { products: true } } },
    });
    if (!existing) throw new NotFoundException('Category not found');

    if (existing._count.products > 0) {
      throw new ConflictException(
        `Cannot delete ${existing.name}: ${existing._count.products} product(s) still use this category. ` +
          'Move those products to another category first.',
      );
    }

    await this.prisma.category.delete({ where: { id } });
    return { id, deleted: true };
  }

  findAllProducts(includeInactive = false) {
    return this.prisma.product.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        recipe: { select: { id: true, yieldQuantity: true } },
      },
    });
  }

  async createProduct(dto: CreateProductDto) {
    const sku = dto.sku.trim().toUpperCase();
    const existing = await this.prisma.product.findUnique({ where: { sku } });
    if (existing) throw new ConflictException(`Product SKU ${sku} already exists`);

    return this.prisma.product.create({
      data: {
        name: dto.name.trim(),
        sku,
        categoryId: dto.categoryId,
        sellingPriceCents: dto.sellingPriceCents,
        currentStock: dto.currentStock ?? 0,
        trackInventory: dto.trackInventory ?? true,
        description: dto.description,
      },
      include: { category: true },
    });
  }

  async updateProduct(id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found');

    return this.prisma.product.update({
      where: { id },
      data: dto,
      include: { category: true },
    });
  }

  async removeProduct(id: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found');

    // Soft delete: products are referenced by order items and receipts, so we
    // deactivate instead of hard-deleting to preserve historical records.
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
      include: { category: true },
    });
  }
}
