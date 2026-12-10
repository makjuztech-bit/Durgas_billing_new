import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  sanitizeMobileForWhatsApp,
  formatBillReceiptForWhatsApp,
  sendViaWhatsApp,
} from '@/lib/whatsapp';

describe('WhatsApp Integration Utility', () => {
  describe('sanitizeMobileForWhatsApp', () => {
    it('normalizes 10-digit Indian numbers with 91 prefix', () => {
      expect(sanitizeMobileForWhatsApp('9842412345')).toBe('919842412345');
    });

    it('strips dashes, spaces, and formatting characters', () => {
      expect(sanitizeMobileForWhatsApp('+91 98424-12345')).toBe('919842412345');
      expect(sanitizeMobileForWhatsApp('(98424) 12345')).toBe('919842412345');
    });

    it('handles numbers already prefixed with 91', () => {
      expect(sanitizeMobileForWhatsApp('919842412345')).toBe('919842412345');
    });

    it('handles numbers prefixed with leading zero (09842412345)', () => {
      expect(sanitizeMobileForWhatsApp('09842412345')).toBe('919842412345');
    });

    it('returns empty string for invalid inputs', () => {
      expect(sanitizeMobileForWhatsApp('')).toBe('');
      expect(sanitizeMobileForWhatsApp('abc')).toBe('');
    });
  });

  describe('formatBillReceiptForWhatsApp', () => {
    it('formats a structured receipt with store info, items, totals, and return policy', () => {
      const receipt = formatBillReceiptForWhatsApp(
        {
          billNo: 'DJ - 0001',
          date: '2026-10-22',
          time: '11:30 AM',
          customerName: 'Priya',
          customerMobile: '9842412345',
          items: [
            {
              name: 'Kanchipuram Silk Saree',
              qty: 2,
              sellingPrice: 3500,
              taxPercent: 5,
              total: 7000,
            },
          ],
          subtotal: 7000,
          discountAmount: 200,
          taxAmount: 350,
          roundOff: 0,
          grandTotal: 7150,
          paymentMethod: 'UPI',
        },
        {
          storeName: 'DURGAS TEXTILES',
          address: 'Main Bazaar, Madurai',
          phone: '0452-2345678',
        }
      );

      expect(receipt).toContain('DURGAS TEXTILES');
      expect(receipt).toContain('TAX INVOICE: DJ - 0001');
      expect(receipt).toContain('Customer: Priya (9842412345)');
      expect(receipt).toContain('Kanchipuram Silk Saree');
      expect(receipt).toContain('2 × ₹3,500 [GST 5%] = *₹7,000*');
      expect(receipt).toContain('GRAND TOTAL: ₹7,150');
      expect(receipt).toContain('Payment Mode: UPI');
    });
  });

  describe('sendViaWhatsApp', () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it('uses window.electronAPI.openExternal when running in Electron desktop app', () => {
      const mockOpenExternal = vi.fn();
      (window as any).electronAPI = { openExternal: mockOpenExternal };

      const result = sendViaWhatsApp('9842412345', 'Hello World');
      expect(result).toBe(true);
      expect(mockOpenExternal).toHaveBeenCalledTimes(1);
      const urlArg = mockOpenExternal.mock.calls[0][0];
      expect(urlArg).toContain('https://wa.me/919842412345?text=Hello%20World');

      delete (window as any).electronAPI;
    });

    it('falls back to window.open in web browser mode', () => {
      const mockWindowOpen = vi.spyOn(window, 'open').mockImplementation(() => null);

      const result = sendViaWhatsApp('9842412345', 'Hello Browser');
      expect(result).toBe(true);
      expect(mockWindowOpen).toHaveBeenCalledTimes(1);
      const urlArg = mockWindowOpen.mock.calls[0][0];
      expect(urlArg).toContain('https://wa.me/919842412345?text=Hello%20Browser');
    });

    it('returns false for invalid mobile numbers', () => {
      const result = sendViaWhatsApp('123', 'Hello');
      expect(result).toBe(false);
    });
  });
});
