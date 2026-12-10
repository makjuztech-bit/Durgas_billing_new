import { describe, it, expect } from 'vitest';
import { calculateItemAmounts, computeBillCalculations, BillReceiptItem } from '@/lib/billingCalculations';
import { Saree } from '@/types';

describe('GST Calculation Engine: Inclusive & Exclusive Pricing Suite', () => {
  describe('calculateItemAmounts - Unit Calculations', () => {
    it('handles legacy product without isGstIncluded (defaults to exclusive GST)', () => {
      const legacyItem: BillReceiptItem = {
        name: 'Traditional Kanchi Pattu Saree',
        qty: 1,
        sellingPrice: 1000,
        taxPercent: 5,
        // isGstIncluded is undefined (legacy item)
      };

      const result = calculateItemAmounts(legacyItem);

      expect(result.originalPrice).toBe(1000);
      expect(result.baseAmount).toBe(1000);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableAmount).toBe(1000);
      expect(result.taxAmount).toBe(50);
      expect(result.total).toBe(1050);
    });

    it('handles explicit GST Exclusive item (isGstIncluded: false)', () => {
      const item: BillReceiptItem = {
        name: 'Cotton Dhoti',
        qty: 2,
        sellingPrice: 400,
        taxPercent: 5,
        isGstIncluded: false,
      };

      const result = calculateItemAmounts(item);

      expect(result.originalPrice).toBe(400);
      expect(result.baseAmount).toBe(800);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableAmount).toBe(800);
      expect(result.taxAmount).toBe(40);
      expect(result.total).toBe(840);
    });

    it('correctly reduces GST percent for GST Inclusive item (isGstIncluded: true) at 5% GST', () => {
      // Selling price is ₹1,050 which includes 5% GST
      // Original base amount: 1050 / 1.05 = ₹1,000.00
      // GST: ₹50.00
      // Total: ₹1,050.00
      const item: BillReceiptItem = {
        name: 'Art Silk Saree (GST Included)',
        qty: 1,
        sellingPrice: 1050,
        taxPercent: 5,
        isGstIncluded: true,
      };

      const result = calculateItemAmounts(item);

      expect(result.originalPrice).toBe(1000);
      expect(result.baseAmount).toBe(1000);
      expect(result.taxableAmount).toBe(1000);
      expect(result.taxAmount).toBe(50);
      expect(result.total).toBe(1050);
    });

    it('correctly reduces GST across various standard GST slabs (3%, 12%, 18%, 28%)', () => {
      // 1. Gold Jewelry at 3% GST: entered price ₹103,000 includes 3% GST
      const gold = calculateItemAmounts({
        name: '22K Gold Bangle',
        qty: 1,
        sellingPrice: 103000,
        taxPercent: 3,
        isGstIncluded: true,
      });
      expect(gold.originalPrice).toBe(100000);
      expect(gold.taxAmount).toBe(3000);
      expect(gold.total).toBe(103000);

      // 2. Readymade garments at 12% GST: entered price ₹1,120 includes 12% GST
      const garment = calculateItemAmounts({
        name: 'Sherwani Set',
        qty: 1,
        sellingPrice: 1120,
        taxPercent: 12,
        isGstIncluded: true,
      });
      expect(garment.originalPrice).toBe(1000);
      expect(garment.taxAmount).toBe(120);
      expect(garment.total).toBe(1120);

      // 3. Accessories at 18% GST: entered price ₹1,180 includes 18% GST
      const accessory = calculateItemAmounts({
        name: 'Designer Clutch',
        qty: 1,
        sellingPrice: 1180,
        taxPercent: 18,
        isGstIncluded: true,
      });
      expect(accessory.originalPrice).toBe(1000);
      expect(accessory.taxAmount).toBe(180);
      expect(accessory.total).toBe(1180);

      // 4. Luxury items at 28% GST: entered price ₹1,280 includes 28% GST
      const luxury = calculateItemAmounts({
        name: 'Luxury Velvet Shawl',
        qty: 1,
        sellingPrice: 1280,
        taxPercent: 28,
        isGstIncluded: true,
      });
      expect(luxury.originalPrice).toBe(1000);
      expect(luxury.taxAmount).toBe(280);
      expect(luxury.total).toBe(1280);
    });

    it('handles 0% GST correctly for both inclusive and exclusive items', () => {
      const exemptInclusive = calculateItemAmounts({
        name: 'Handloom Towel (Exempt)',
        qty: 2,
        sellingPrice: 150,
        taxPercent: 0,
        isGstIncluded: true,
      });
      expect(exemptInclusive.originalPrice).toBe(150);
      expect(exemptInclusive.baseAmount).toBe(300);
      expect(exemptInclusive.taxAmount).toBe(0);
      expect(exemptInclusive.total).toBe(300);

      const exemptExclusive = calculateItemAmounts({
        name: 'Handloom Towel (Exempt)',
        qty: 2,
        sellingPrice: 150,
        taxPercent: 0,
        isGstIncluded: false,
      });
      expect(exemptExclusive.originalPrice).toBe(150);
      expect(exemptExclusive.baseAmount).toBe(300);
      expect(exemptExclusive.taxAmount).toBe(0);
      expect(exemptExclusive.total).toBe(300);
    });

    it('computes GST inclusive items with quantity > 1 accurately', () => {
      // Selling price ₹1,050 with 5% GST included, qty = 4
      // Total price with GST: 4 * 1050 = ₹4,200.00
      // Pre-tax base rate per unit: ₹1,000.00
      // Pre-tax base subtotal: 4 * 1000 = ₹4,000.00
      // Tax: ₹200.00
      const item: BillReceiptItem = {
        name: 'Silk Saree',
        qty: 4,
        sellingPrice: 1050,
        taxPercent: 5,
        isGstIncluded: true,
      };

      const result = calculateItemAmounts(item);

      expect(result.originalPrice).toBe(1000);
      expect(result.baseAmount).toBe(4000);
      expect(result.taxAmount).toBe(200);
      expect(result.total).toBe(4200);
    });

    it('computes discount on GST inclusive items preserving exact total balance', () => {
      // Selling price ₹1,050 with 5% GST included, qty = 2 -> Gross = ₹2,100
      // 10% discount: Gross discount = ₹210 -> Customer pays net ₹1,890
      // Pre-tax base: 2100 / 1.05 = ₹2,000.00
      // Pre-tax discount: 210 / 1.05 = ₹200.00
      // Taxable: ₹1,800.00
      // GST (5% of 1800): ₹90.00
      // Total: 1800 + 90 = ₹1,890.00
      const item: BillReceiptItem = {
        name: 'Bridal Saree',
        qty: 2,
        sellingPrice: 1050,
        discountPercent: 10,
        taxPercent: 5,
        isGstIncluded: true,
      };

      const result = calculateItemAmounts(item);

      expect(result.originalPrice).toBe(1000);
      expect(result.baseAmount).toBe(2000);
      expect(result.discountAmount).toBe(200);
      expect(result.taxableAmount).toBe(1800);
      expect(result.taxAmount).toBe(90);
      expect(result.total).toBe(1890);
    });

    it('handles realistic odd-value prices and recurring decimals accurately', () => {
      // Selling price ₹999 with 18% GST included, qty = 1
      // Base: 999 / 1.18 = 846.610169... -> 846.61
      // Tax: 999 - 846.61 = 152.39
      // Total: 846.61 + 152.39 = 999.00
      const item: BillReceiptItem = {
        name: 'Fancy Accessory',
        qty: 1,
        sellingPrice: 999,
        taxPercent: 18,
        isGstIncluded: true,
      };

      const result = calculateItemAmounts(item);

      expect(result.originalPrice).toBe(846.61);
      expect(result.taxAmount).toBe(152.39);
      expect(result.total).toBe(999);
      expect(Number((result.baseAmount + result.taxAmount).toFixed(2))).toBe(999);
    });
  });

  describe('computeBillCalculations - Mixed Carts & Bill Summaries', () => {
    it('accurately computes a bill with mixed inclusive, exclusive, and legacy items', () => {
      const items: BillReceiptItem[] = [
        // 1. Inclusive: ₹1,050 with 5% GST included -> Base 1000, Tax 50, Net 1050
        {
          name: 'Item A (GST Incl 5%)',
          qty: 1,
          sellingPrice: 1050,
          taxPercent: 5,
          isGstIncluded: true,
        },
        // 2. Exclusive: ₹500 with 5% GST extra -> Base 500, Tax 25, Net 525
        {
          name: 'Item B (GST Excl 5%)',
          qty: 1,
          sellingPrice: 500,
          taxPercent: 5,
          isGstIncluded: false,
        },
        // 3. Legacy (no isGstIncluded field): ₹2,000 with 12% GST -> Base 2000, Tax 240, Net 2240
        {
          name: 'Item C (Legacy)',
          qty: 1,
          sellingPrice: 2000,
          taxPercent: 12,
        },
        // 4. Exempt: ₹300 with 0% tax -> Base 300, Tax 0, Net 300
        {
          name: 'Item D (Exempt)',
          qty: 1,
          sellingPrice: 300,
          taxPercent: 0,
        },
      ];

      const result = computeBillCalculations(items, false);

      // Subtotal = 1000 + 500 + 2000 + 300 = 3800
      expect(result.subTotal).toBe(3800);
      // Total Tax = 50 + 25 + 240 + 0 = 315
      expect(result.totalTaxAmount).toBe(315);
      // Grand Total = 3800 + 315 = 4115
      expect(result.grandTotal).toBe(4115);

      // Line items verification
      expect(result.items[0].originalPrice).toBe(1000);
      expect(result.items[0].total).toBe(1050);

      expect(result.items[1].originalPrice).toBe(500);
      expect(result.items[1].total).toBe(525);

      expect(result.items[2].originalPrice).toBe(2000);
      expect(result.items[2].total).toBe(2240);

      expect(result.items[3].originalPrice).toBe(300);
      expect(result.items[3].total).toBe(300);
    });

    it('verifies round-off calculation with GST inclusive items', () => {
      // Item: ₹999 with 5% GST included -> Base = 951.43, Tax = 47.57, Total = 999
      // With 5% discount: Net total = 999 - 49.95 = 949.05
      const items: BillReceiptItem[] = [
        {
          name: 'Designer Dupatta',
          qty: 1,
          sellingPrice: 999,
          taxPercent: 5,
          discountPercent: 5,
          isGstIncluded: true,
        },
      ];

      const withRoundOff = computeBillCalculations(items, true);
      // Exact net is 949.05. Rounded to nearest integer is 949.
      expect(withRoundOff.grandTotal).toBe(949);
      expect(withRoundOff.roundOff).toBe(-0.05);

      const withoutRoundOff = computeBillCalculations(items, false);
      expect(withoutRoundOff.grandTotal).toBe(949.05);
      expect(withoutRoundOff.roundOff).toBe(0);
    });
  });

  describe('Inventory Saree Model & Product Editing Integration', () => {
    it('allows creating a new product with isGstIncluded specified as true or false', () => {
      const newProductIncl: Partial<Saree> = {
        name: 'New Bridal Saree',
        barcode: 'SK-999001',
        sellingPrice: 5250,
        gstPercent: 5,
        isGstIncluded: true,
      };

      const newProductExcl: Partial<Saree> = {
        name: 'New Casual Saree',
        barcode: 'SK-999002',
        sellingPrice: 2000,
        gstPercent: 5,
        isGstIncluded: false,
      };

      expect(newProductIncl.isGstIncluded).toBe(true);
      expect(newProductExcl.isGstIncluded).toBe(false);
    });

    it('handles old products when editing: preserves undefined as false fallback', () => {
      const oldProduct: Saree = {
        id: 'old-1',
        sareeCode: 'OLD-001',
        barcode: 'SK-100001',
        name: 'Legacy Silk Saree',
        nameTamil: '',
        category: 'Silk',
        brand: 'Durgas',
        material: 'Silk',
        zariType: 'Zari',
        borderType: 'Zari',
        color: 'Red',
        designType: 'Classic',
        length: '6.2m',
        weight: '600g',
        blouseIncluded: true,
        blousePiece: 'Running',
        purchasePrice: 1500,
        sellingPrice: 2500,
        mrp: 3000,
        gstPercent: 5,
        // Notice: isGstIncluded is not present on this legacy product
        stockType: 'unique',
        stockQty: 2,
        rackLocation: 'A1',
        supplier: 'Supplier 1',
        images: [],
        description: '',
        status: 'available',
        addedDate: '2025-01-01',
      };

      // When converting to bill receipt item:
      const billItem: BillReceiptItem = {
        name: oldProduct.name,
        qty: 1,
        sellingPrice: oldProduct.sellingPrice,
        taxPercent: oldProduct.gstPercent,
        isGstIncluded: oldProduct.isGstIncluded, // undefined
      };

      const calc = calculateItemAmounts(billItem);
      // Works seamlessly as exclusive GST
      expect(calc.originalPrice).toBe(2500);
      expect(calc.taxAmount).toBe(125);
      expect(calc.total).toBe(2625);

      // Now suppose the user edits the old product and enables isGstIncluded = true
      const updatedProduct: Saree = {
        ...oldProduct,
        isGstIncluded: true,
      };

      const updatedBillItem: BillReceiptItem = {
        name: updatedProduct.name,
        qty: 1,
        sellingPrice: updatedProduct.sellingPrice,
        taxPercent: updatedProduct.gstPercent,
        isGstIncluded: updatedProduct.isGstIncluded,
      };

      const updatedCalc = calculateItemAmounts(updatedBillItem);
      // Reduces GST percent to get original amount: 2500 / 1.05 = 2380.95
      expect(updatedCalc.originalPrice).toBe(2380.95);
      expect(updatedCalc.taxAmount).toBe(119.05);
      expect(updatedCalc.total).toBe(2500);
    });
  });
});

