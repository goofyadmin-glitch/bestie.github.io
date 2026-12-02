import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.supplier.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { ingredients: true } } },
    });
  }

  create(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: dto });
  }

  async update(id: string, dto: Partial<CreateSupplierDto>) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Supplier not found');
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const existing = await this.prisma.supplier.findUnique({
      where: { id },
      select: { name: true, _count: { select: { ingredients: true } } },
    });
    if (!existing) throw new NotFoundException('Supplier not found');

    if (existing._count.ingredients > 0) {
      throw new ConflictException(
        `Cannot delete ${existing.name}: ${existing._count.ingredients} ingredient(s) are linked to it. ` +
          'Reassign those ingredients first.',
      );
    }

    await this.prisma.supplier.delete({ where: { id } });
    return { id, deleted: true };
  }
}
