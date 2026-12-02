import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UpsertRecipeDto } from './dto/recipes.dto';
import { RecipesService } from './recipes.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('recipes')
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll() {
    return this.recipesService.findAll();
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.BAKER)
  @Put('product/:productId')
  upsertForProduct(
    @Param('productId') productId: string,
    @Body() dto: UpsertRecipeDto,
  ) {
    return this.recipesService.upsertForProduct(productId, dto);
  }
}
