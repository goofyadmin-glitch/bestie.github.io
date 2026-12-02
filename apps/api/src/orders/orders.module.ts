import { Module } from '@nestjs/common';
import { DailySalesModule } from '../daily-sales/daily-sales.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [ReceiptsModule, DailySalesModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
