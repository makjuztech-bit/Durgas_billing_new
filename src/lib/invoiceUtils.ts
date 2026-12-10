import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Parses an invoice string and produces the next sequential 'DJ - XXXX' number.
 * e.g. 'DJ - 0001' -> 'DJ - 0002'
 *      'DJ - 0099' -> 'DJ - 0100'
 *      'DJ-0042'   -> 'DJ - 0043'
 *
 * If the input does not match the DJ sequence (e.g. legacy 'BILL-98349' or empty),
 * it starts cleanly at 'DJ - 0001'.
 */
export function incrementInvoiceNumber(lastBillNo?: string): string {
  if (!lastBillNo || typeof lastBillNo !== 'string') {
    return 'DJ - 0001';
  }

  // 1. Match 'DJ - 0001', 'DJ-0001', 'DJ 0001', 'DJ0001'
  const djMatch = lastBillNo.match(/DJ\s*[-–—]?\s*(\d+)/i);
  if (djMatch && djMatch[1]) {
    const num = parseInt(djMatch[1], 10);
    const nextNum = isNaN(num) ? 1 : num + 1;
    return `DJ - ${String(nextNum).padStart(4, '0')}`;
  }

  // If the last bill wasn't a DJ series bill (e.g. legacy BILL-98349),
  // start the DJ sequence fresh at DJ - 0001
  return 'DJ - 0001';
}

/**
 * Retrieves ONLY the single most recent DJ series bill from Firestore database to determine
 * the next invoice number in ordered sequence. Does NOT fetch all bills.
 */
export async function fetchNextInvoiceNumber(): Promise<string> {
  try {
    const billsCol = collection(db, 'Bills');

    // Query 1: Query specifically for the highest billNo in the DJ series
    try {
      const qDj = query(
        billsCol,
        where('billNo', '>=', 'DJ'),
        where('billNo', '<=', 'DJ\uf8ff'),
        orderBy('billNo', 'desc'),
        limit(1)
      );
      const snapDj = await getDocs(qDj);
      if (!snapDj.empty) {
        const data = snapDj.docs[0].data();
        if (data && data.billNo && /DJ\s*[-–—]?\s*\d+/i.test(data.billNo)) {
          return incrementInvoiceNumber(data.billNo);
        }
      }
    } catch (djErr) {
      console.warn('Query for DJ bills failed, attempting createdDate fallback:', djErr);
    }

    // Query 2: Get the single latest bill ordered by createdDate descending (limit 1)
    try {
      const qDesc = query(billsCol, orderBy('createdDate', 'desc'), limit(1));
      const snap = await getDocs(qDesc);
      if (!snap.empty) {
        const data = snap.docs[0].data();
        if (data && data.billNo && /DJ\s*[-–—]?\s*\d+/i.test(data.billNo)) {
          return incrementInvoiceNumber(data.billNo);
        }
      }
    } catch (indexErr) {
      console.warn('Single bill query by createdDate failed:', indexErr);
    }
  } catch (err) {
    console.warn('Network or db error while fetching last bill:', err);
  }

  // Fallback: Check local cache if offline or db has no DJ bills yet
  try {
    const local = localStorage.getItem('durgas_bills');
    if (local) {
      const bills = JSON.parse(local);
      if (Array.isArray(bills) && bills.length > 0) {
        // Find the most recent bill that belongs to the DJ series
        const djBill = bills.find((b: any) => b && b.billNo && /DJ\s*[-–—]?\s*\d+/i.test(b.billNo));
        if (djBill && djBill.billNo) {
          return incrementInvoiceNumber(djBill.billNo);
        }
      }
    }
  } catch {
    // ignore
  }

  return 'DJ - 0001';
}
