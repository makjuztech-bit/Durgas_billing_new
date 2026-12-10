/**
 * WhatsApp integration utility for Durgas POS Billing.
 * Deep-links directly to WhatsApp Desktop or WhatsApp Web via official wa.me URLs.
 */

export interface WhatsAppBillDetails {
  billNo: string;
  date?: string;
  time?: string;
  customerName?: string;
  customerMobile?: string;
  items?: Array<{
    name: string;
    qty: number;
    sellingPrice: number;
    originalPrice?: number;
    isGstIncluded?: boolean;
    taxPercent?: number;
    total?: number;
  }>;
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  roundOff?: number;
  grandTotal: number;
  paymentMethod?: string;
  termsAndConditions?: string;
}

/**
 * Normalizes an Indian phone number to international format (e.g. '9842412345' -> '919842412345')
 */
export function sanitizeMobileForWhatsApp(mobile: string): string {
  if (!mobile) return '';
  // Remove all non-digit characters
  const digits = mobile.replace(/\D/g, '');
  if (!digits) return '';

  // If 10 digits (standard Indian mobile), prepend 91
  if (digits.length === 10) {
    return `91${digits}`;
  }
  // If already starts with 91 and has 12 digits
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  // If starts with 0 and has 11 digits (e.g. 09842412345)
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Builds a clean, professional WhatsApp receipt formatted with markdown
 */
export function formatBillReceiptForWhatsApp(
  bill: WhatsAppBillDetails,
  storeSettings?: { storeName?: string; address?: string; phone?: string }
): string {
  const storeName = storeSettings?.storeName || 'DURGAS GOLD COVERING & TEXTILES';
  const phone = storeSettings?.phone || '';
  const lines: string[] = [];

  lines.push(`✨ *${storeName}* ✨`);
  if (storeSettings?.address) {
    lines.push(`📍 ${storeSettings.address}`);
  }
  if (phone) {
    lines.push(`📞 Contact: ${phone}`);
  }
  lines.push(`----------------------------------------`);
  lines.push(`🧾 *TAX INVOICE: ${bill.billNo}*`);
  lines.push(`🗓 Date: ${bill.date || new Date().toISOString().split('T')[0]}${bill.time ? ` | ${bill.time}` : ''}`);
  lines.push(`👤 Customer: ${bill.customerName || 'Valued Customer'}${bill.customerMobile ? ` (${bill.customerMobile})` : ''}`);
  lines.push(`----------------------------------------`);
  lines.push(`📦 *ITEMS PURCHASED:*`);

  if (bill.items && bill.items.length > 0) {
    bill.items.forEach((item, index) => {
      const itemTotal = item.total !== undefined ? item.total : item.qty * item.sellingPrice;
      const gstText = item.taxPercent !== undefined && item.taxPercent > 0 ? ` [GST ${item.taxPercent}%]` : '';
      const displayRate = item.originalPrice !== undefined
        ? item.originalPrice
        : (item.isGstIncluded && item.taxPercent ? item.sellingPrice / (1 + item.taxPercent / 100) : item.sellingPrice);
      const inclText = item.isGstIncluded ? ' (Incl.)' : '';
      lines.push(`${index + 1}. *${item.name}*`);
      lines.push(`   ${item.qty} × ₹${displayRate.toLocaleString('en-IN')}${gstText}${inclText} = *₹${itemTotal.toLocaleString('en-IN')}*`);
    });
  } else {
    lines.push(`Total Items: Bill summary`);
  }

  lines.push(`----------------------------------------`);
  if (bill.subtotal !== undefined && bill.subtotal > 0 && bill.subtotal !== bill.grandTotal) {
    lines.push(`💵 Subtotal: ₹${bill.subtotal.toLocaleString('en-IN')}`);
  }
  if (bill.discountAmount && bill.discountAmount > 0) {
    lines.push(`🏷 Discount: -₹${bill.discountAmount.toLocaleString('en-IN')}`);
  }
  if (bill.taxAmount && bill.taxAmount > 0) {
    lines.push(`📊 Total GST: ₹${bill.taxAmount.toLocaleString('en-IN')}`);
  }
  if (bill.roundOff && bill.roundOff !== 0) {
    lines.push(`⚖ Round-off: ${bill.roundOff > 0 ? `+₹${bill.roundOff.toFixed(2)}` : `-₹${Math.abs(bill.roundOff).toFixed(2)}`}`);
  }

  lines.push(`💰 *GRAND TOTAL: ₹${Number.isInteger(bill.grandTotal) ? bill.grandTotal.toLocaleString('en-IN') : bill.grandTotal.toFixed(2)}*`);
  lines.push(`💳 Payment Mode: ${bill.paymentMethod || 'Cash'} (Paid)`);
  lines.push(`----------------------------------------`);
  lines.push(`🙏 *Thank you for shopping with us!*`);
  lines.push(`Goods once sold can only be exchanged within 7 days with original receipt.`);

  return lines.join('\n');
}

/**
 * Dispatches an external WhatsApp chat to the customer.
 * Uses Electron's native shell bridge if available, otherwise opens via window.open.
 */
export function sendViaWhatsApp(mobile: string, text: string): boolean {
  const cleanPhone = sanitizeMobileForWhatsApp(mobile);
  if (!cleanPhone || cleanPhone.length < 10) {
    return false;
  }

  const encoded = encodeURIComponent(text);
  const waUrl = `https://wa.me/${cleanPhone}?text=${encoded}`;

  // If running inside Electron desktop app, use native shell.openExternal
  if (typeof window !== 'undefined' && (window as any).electronAPI?.openExternal) {
    try {
      (window as any).electronAPI.openExternal(waUrl);
      return true;
    } catch (e) {
      console.warn('Failed electron openExternal, falling back to window.open', e);
    }
  }

  // Standard web browser fallback
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return true;
}
