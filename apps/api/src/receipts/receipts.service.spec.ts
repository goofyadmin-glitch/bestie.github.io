import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentMethod } from '@prisma/client';
import { ReceiptsService } from './receipts.service';

describe('ReceiptsService', () => {
  it('creates an immutable receipt snapshot and logs activity', async () => {
    let savedData: Record<string, unknown> | undefined;
    let loggedAction: string | undefined;

    const mockTx = {
      paymentReceipt: {
        create: async (args: { data: Record<string, unknown> }) => {
          savedData = args.data;
          return { id: 'rcp-1', ...args.data };
        },
      },
    };
    const mockActivity = {
      logTx: async (_tx: unknown, params: { action: string }) => {
        loggedAction = params.action;
      },
    };

    const service = new ReceiptsService({} as never, mockActivity as never);
    const receipt = await service.issueReceiptTx(
      mockTx as never,
      {
        id: 'ord-1',
        orderNumber: 'ORD-20261202-ABCD',
        type: 'POS',
        customerName: null,
        customerPhone: null,
        subtotalCents: 650,
        discountCents: 0,
        taxCents: 0,
        totalCents: 650,
        paidCents: 650,
        paymentMethod: PaymentMethod.CARD,
        items: [
          {
            productNameSnapshot: 'Bongo Milk Fresh (500ml)',
            quantity: 2,
            unitPriceCents: 250,
            lineTotalCents: 500,
          },
          {
            productNameSnapshot: 'Still Bottled Water (500ml)',
            quantity: 1,
            unitPriceCents: 150,
            lineTotalCents: 150,
          },
        ],
      },
      'user-1',
      'Front Cashier',
    );

    assert.equal(receipt.id, 'rcp-1');
    assert.equal(savedData?.amountPaidCents, 650);
    assert.equal(loggedAction, 'RECEIPT_ISSUED');
  });

  it('escapes HTML and renders printable receipt', async () => {
    const mockPrisma = {
      paymentReceipt: {
        findUnique: async () => ({
          id: 'rcp-1',
          receiptNumber: 'RCP-20261202-1234',
          receiptSnapshot: {
            receiptNumber: 'RCP-20261202-1234',
            orderNumber: 'ORD-20261202-ABCD',
            orderType: 'POS',
            issuedAt: '2026-12-02T12:00:00.000Z',
            cashierName: 'Owner',
            customerName: '<script>alert(1)</script>',
            subtotalCents: 500,
            discountCents: 0,
            taxCents: 0,
            totalCents: 500,
            amountPaidCents: 500,
            paymentMethod: PaymentMethod.CASH,
            items: [
              {
                name: 'Classic Cola Soft Drink (330ml)',
                quantity: 2,
                unitPriceCents: 250,
                lineTotalCents: 500,
              },
            ],
          },
        }),
      },
    };

    const service = new ReceiptsService(mockPrisma as never, {} as never);
    const { html } = await service.renderHtml('rcp-1');

    assert.ok(html.includes('RCP-20261202-1234'));
    assert.ok(html.includes('UGX 5.00'));
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  });
});
