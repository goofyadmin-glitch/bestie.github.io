import { Module } from '@nestjs/common';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { ProductionController } from './production.controller';
import { ProductionService } from './production.service';

@Module({
  imports: [IngredientsModule],
  controllers: [ProductionController],
  providers: [ProductionService],
})
export class ProductionModule {}
