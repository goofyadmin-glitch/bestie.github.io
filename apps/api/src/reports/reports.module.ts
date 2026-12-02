import { Module } from '@nestjs/common';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [IngredientsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
