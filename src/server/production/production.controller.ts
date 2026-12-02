import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, type AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CompleteProductionBatchDto,
  CreateProductionBatchDto,
} from './dto/production.dto';
import { ProductionService } from './production.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('production')
export class ProductionController {
  constructor(private readonly productionService: ProductionService) {}

  @Get()
  findAll() {
    return this.productionService.findAll();
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Post()
  create(
    @Body() dto: CreateProductionBatchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.productionService.create(dto, user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Patch(':id/start')
  start(@Param('id') id: string) {
    return this.productionService.start(id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Patch(':id/complete')
  complete(
    @Param('id') id: string,
    @Body() dto: CompleteProductionBatchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.productionService.complete(id, dto, user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Patch(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.productionService.cancel(id);
  }
}
