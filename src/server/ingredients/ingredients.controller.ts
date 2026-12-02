import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, type AuthenticatedUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AdjustStockDto,
  CreateIngredientDto,
  ReceiveStockDto,
  UpdateIngredientDto,
} from './dto/ingredients.dto';
import { IngredientsService } from './ingredients.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ingredients')
export class IngredientsController {
  constructor(private readonly ingredientsService: IngredientsService) {}

  @Get()
  findAll() {
    return this.ingredientsService.findAll();
  }

  @Get('alerts')
  getAlerts(@Query('days') days?: string) {
    const parsedDays = days ? Number(days) : 7;
    return this.ingredientsService.getAlerts(Number.isFinite(parsedDays) ? parsedDays : 7);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post()
  create(@Body() dto: CreateIngredientDto) {
    return this.ingredientsService.create(dto);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateIngredientDto) {
    return this.ingredientsService.update(id, dto);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ingredientsService.remove(id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Post(':id/receive')
  receiveStock(
    @Param('id') id: string,
    @Body() dto: ReceiveStockDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ingredientsService.receiveStock(id, dto, user.id);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Post(':id/adjust')
  adjustStock(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ingredientsService.adjustStock(id, dto, user.id);
  }
}
