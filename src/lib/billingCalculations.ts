export interface BillReceiptItem {
  id?: string;
  name: string;
  barcode?: string;
  qty: number;
  sellingPrice: number;
  originalPrice?: number; // Base price excluding tax when isGstIncluded is true
  isGstIncluded?: boolean; // True if sellingPrice already includes GST
  discountPercent?: number;
  discountAmount?: number;
  taxPercent?: number;
  taxAmount?: number;
  total?: number;
}

export interface ItemCalculationResult {
  originalPrice: number;
  baseAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
}

export interface BillingCalculationsResult {
  items: BillReceiptItem[];
  subTotal: number;
  totalDiscountAmount: number;
  totalTaxAmount: number;
  roundOff: number;
  grandTotal: number;
  enableRoundOff?: boolean;
}

/**
 * Calculates item financial values supporting both GST Exclusive and GST Inclusive pricing.
 *
 * For GST Inclusive items (isGstIncluded = true):
 * - The original amount (base price before GST) is computed by reducing the GST percent:
 *   unitOriginalPrice = sellingPrice / (1 + GST%)
 * - The total properly adds up with GST to match the inclusive price (minus discounts).
 *
 * For GST Exclusive items (isGstIncluded = false or undefined):
 * - sellingPrice is treated as the pre-tax base rate, and GST is added on top.
 */
export function calculateItemAmounts(item: BillReceiptItem): ItemCalculationResult {
  const qty = Number(item.qty) || 1;
  const sellingPrice = Number(item.sellingPrice) || 0;
  const discountPercent = Math.max(0, Math.min(100, Number(item.discountPercent) || 0));
  const taxPercent = Math.max(0, Number(item.taxPercent) || 0);
  const isGstIncluded = Boolean(item.isGstIncluded);

  const taxRate = taxPercent / 100;

  if (isGstIncluded && taxRate > 0) {
    // Price entered already includes GST.
    // Unit pre-tax base rate (original amount):
    const unitOriginalPrice = sellingPrice / (1 + taxRate);
    const grossTotal = qty * sellingPrice;
    const grossDiscount = grossTotal * (discountPercent / 100);
    const grossAfterDiscount = grossTotal - grossDiscount;

    const taxableAmount = grossAfterDiscount / (1 + taxRate);
    const taxAmount = grossAfterDiscount - taxableAmount;
    const baseAmount = grossTotal / (1 + taxRate);
    const discountAmount = grossDiscount / (1 + taxRate);

    return {
      originalPrice: Number(unitOriginalPrice.toFixed(2)),
      baseAmount: Number(baseAmount.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      taxableAmount: Number(taxableAmount.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      total: Number(grossAfterDiscount.toFixed(2)),
    };
  } else {
    // Price entered is exclusive of GST (or 0% GST) - backward compatible
    const originalPrice = sellingPrice;
    const baseAmount = qty * sellingPrice;
    const discountAmount = baseAmount * (discountPercent / 100);
    const taxableAmount = baseAmount - discountAmount;
    const taxAmount = taxableAmount * taxRate;
    const total = taxableAmount + taxAmount;

    return {
      originalPrice: Number(originalPrice.toFixed(2)),
      baseAmount: Number(baseAmount.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      taxableAmount: Number(taxableAmount.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      total: Number(total.toFixed(2)),
    };
  }
}

export function computeBillCalculations(
  items: BillReceiptItem[],
  enableRoundOffOrOptions: boolean | { enableRoundOff?: boolean } = true
): BillingCalculationsResult {
  const enableRoundOff = typeof enableRoundOffOrOptions === 'boolean'
    ? enableRoundOffOrOptions
    : (enableRoundOffOrOptions?.enableRoundOff ?? true);
  let subTotal = 0;
  let totalDiscountAmount = 0;
  let totalTaxAmount = 0;

  const calculatedItems = items.map((item) => {
    const calc = calculateItemAmounts(item);

    subTotal += calc.baseAmount;
    totalDiscountAmount += calc.discountAmount;
    totalTaxAmount += calc.taxAmount;

    return {
      ...item,
      originalPrice: calc.originalPrice,
      discountAmount: calc.discountAmount,
      taxAmount: calc.taxAmount,
      total: calc.total,
    };
  });

  const exactTotal = subTotal - totalDiscountAmount + totalTaxAmount;
  const grandTotal = enableRoundOff ? Math.round(exactTotal) : Number(exactTotal.toFixed(2));
  const roundOff = enableRoundOff ? Number((grandTotal - exactTotal).toFixed(2)) : 0;

  return {
    items: calculatedItems,
    subTotal: Number(subTotal.toFixed(2)),
    totalDiscountAmount: Number(totalDiscountAmount.toFixed(2)),
    totalTaxAmount: Number(totalTaxAmount.toFixed(2)),
    roundOff,
    grandTotal,
    enableRoundOff,
  };
}
