import { describe, it, expect } from 'vitest';
import { incrementInvoiceNumber } from '../lib/invoiceUtils';
import { computeBillCalculations } from '../lib/billingCalculations';

describe('Invoice Number Generation & Sequential Ordering', () => {
  it('increments DJ - 0001 to DJ - 0002 with proper padding', () => {
    expect(incrementInvoiceNumber('DJ - 0001')).toBe('DJ - 0002');
    expect(incrementInvoiceNumber('DJ - 0009')).toBe('DJ - 0010');
    expect(incrementInvoiceNumber('DJ - 0099')).toBe('DJ - 0100');
    expect(incrementInvoiceNumber('DJ - 0999')).toBe('DJ - 1000');
    expect(incrementInvoiceNumber('DJ - 9999')).toBe('DJ - 10000');
  });

  it('handles variations or legacy formats gracefully by resetting legacy non-DJ bills to DJ - 0001', () => {
    expect(incrementInvoiceNumber('BILL-98349')).toBe('DJ - 0001');
    expect(incrementInvoiceNumber('INV-0005')).toBe('DJ - 0001');
    expect(incrementInvoiceNumber('DJ-0042')).toBe('DJ - 0043');
    expect(incrementInvoiceNumber('DJ - 0000')).toBe('DJ - 0001');
    expect(incrementInvoiceNumber('')).toBe('DJ - 0001');
    expect(incrementInvoiceNumber(undefined)).toBe('DJ - 0001');
  });
});

describe('Round-Off Toggle and Bill Calculations', () => {
  const items = [
    {
      name: 'Silk Saree',
      qty: 1,
      sellingPrice: 1000.35,
      discountPercent: 0,
      taxPercent: 5,
    },
  ];

  it('calculates round-off when enableRoundOff is true', () => {
    // 1000.35 + 5% tax (50.0175 -> 50.02) = 1050.37
    // Round to 1050, roundOff is -0.37
    const result = computeBillCalculations(items, { enableRoundOff: true });
    expect(result.subTotal).toBe(1000.35);
    expect(result.totalTaxAmount).toBe(50.02);
    expect(result.roundOff).toBe(-0.37);
    expect(result.grandTotal).toBe(1050);
  });

  it('preserves exact decimals when enableRoundOff is false', () => {
    const result = computeBillCalculations(items, { enableRoundOff: false });
    expect(result.subTotal).toBe(1000.35);
    expect(result.totalTaxAmount).toBe(50.02);
    expect(result.roundOff).toBe(0);
    expect(result.grandTotal).toBe(1050.37);
  });
});

describe('Product Inventory GST Configuration', () => {
  it('assigns custom GST percentage to inventory products and applies to billing calculations', () => {
    // 1. Jewelry item with 3% GST
    const goldChoker = {
      name: '22K Gold Choker',
      qty: 1,
      sellingPrice: 50000,
      discountPercent: 0,
      taxPercent: 3, // Configured from product inventory gstPercent
    };

    const res3 = computeBillCalculations([goldChoker], { enableRoundOff: true });
    expect(res3.subTotal).toBe(50000);
    expect(res3.totalTaxAmount).toBe(1500); // 3% of 50000
    expect(res3.grandTotal).toBe(51500);

    // 2. Apparel item with 12% GST
    const designerSuit = {
      name: 'Designer Silk Suit',
      qty: 2,
      sellingPrice: 4000,
      discountPercent: 10, // 8000 - 800 = 7200
      taxPercent: 12,
    };

    const res12 = computeBillCalculations([designerSuit], { enableRoundOff: true });
    expect(res12.subTotal).toBe(8000);
    expect(res12.totalDiscountAmount).toBe(800);
    expect(res12.totalTaxAmount).toBe(864); // 12% of 7200
    expect(res12.grandTotal).toBe(8064);
  });
});
