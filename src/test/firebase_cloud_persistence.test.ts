import { describe, it, expect } from 'vitest';
import { cleanDocumentData } from '../contexts/DataContext';

describe('Cloud Data Serialization and Cleanliness', () => {
  it('cleanDocumentData strips out undefined values to prevent Firestore rejection', () => {
    const rawData = {
      billNo: 'DJ - 0001',
      termsAndConditions: '1. Exchange within 7 days',
      customerName: 'Sita',
      customerMobile: undefined,
      notes: undefined,
      items: [
        {
          name: 'Silk Saree',
          qty: 1,
          sellingPrice: 4500,
          discountAmount: undefined,
          taxPercent: 5,
        },
      ],
      metadata: {
        creator: 'Admin',
        extra: undefined,
      },
    };

    const cleaned = cleanDocumentData(rawData);

    expect(cleaned.billNo).toBe('DJ - 0001');
    expect(cleaned.termsAndConditions).toBe('1. Exchange within 7 days');
    expect(cleaned.customerName).toBe('Sita');
    expect('customerMobile' in cleaned).toBe(false);
    expect('notes' in cleaned).toBe(false);
    expect(cleaned.items[0].taxPercent).toBe(5);
    expect('discountAmount' in cleaned.items[0]).toBe(false);
    expect('extra' in cleaned.metadata).toBe(false);
  });

  it('preserves valid null and falsy values without dropping them', () => {
    const rawData = {
      billNo: 'DJ - 0002',
      roundOff: 0,
      enableRoundOff: false,
      discountAmount: 0,
      customerPlace: '',
      remark: null,
    };

    const cleaned = cleanDocumentData(rawData);

    expect(cleaned.roundOff).toBe(0);
    expect(cleaned.enableRoundOff).toBe(false);
    expect(cleaned.discountAmount).toBe(0);
    expect(cleaned.customerPlace).toBe('');
    expect(cleaned.remark).toBe(null);
  });
});
