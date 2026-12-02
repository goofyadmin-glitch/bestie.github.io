import { Controller, Get, Header, Param, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReceiptsService } from './receipts.service';

@UseGuards(JwtAuthGuard)
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receiptsService: ReceiptsService) {}

  @Get()
  findAll() {
    return this.receiptsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.receiptsService.findOne(id);
  }

  @Get(':id/download')
  @Header('Cache-Control', 'no-store')
  async download(
    @Param('id') id: string,
    @Query('format') format: string = 'html',
    @Res() res: Response,
  ) {
    if (format === 'txt') {
      const { receiptNumber, text } = await this.receiptsService.renderText(id);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="receipt-${receiptNumber}.txt"`,
      );
      res.send(text);
      return;
    }

    const { receiptNumber, html } = await this.receiptsService.renderHtml(id);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="receipt-${receiptNumber}.html"`,
    );
    res.send(html);
  }
}
