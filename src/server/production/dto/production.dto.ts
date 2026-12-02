import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';

export class CreateProductionBatchDto {
  @IsString()
  recipeId!: string;

  @IsNumber()
  @IsPositive()
  multiplier!: number;

  @IsDateString()
  scheduledFor!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CompleteProductionBatchDto {
  @IsInt()
  @Min(0)
  actualQty!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  wasteQty?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
