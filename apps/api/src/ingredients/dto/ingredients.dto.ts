import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { BaseUnit, StockMovementType } from '@prisma/client';

export class CreateIngredientDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  sku!: string;

  @IsEnum(BaseUnit)
  baseUnit!: BaseUnit;

  @IsNumber()
  @Min(0)
  reorderLevel!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  avgCostPerUnitCents?: number;

  @IsOptional()
  @IsString()
  supplierId?: string;
}

export class UpdateIngredientDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsEnum(BaseUnit)
  baseUnit?: BaseUnit;

  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderLevel?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  avgCostPerUnitCents?: number;

  @IsOptional()
  @IsString()
  supplierId?: string | null;
}

export class ReceiveStockDto {
  @IsNumber()
  @IsPositive()
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitCostCents!: number;

  @IsOptional()
  @IsString()
  lotCode?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  supplierId?: string;
}

export class AdjustStockDto {
  @IsNumber()
  quantityDelta!: number;

  @IsEnum(StockMovementType)
  type!: StockMovementType;

  @IsOptional()
  @IsString()
  reason?: string;
}
