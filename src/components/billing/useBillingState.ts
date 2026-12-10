import { useState, useEffect, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import { useData } from '@/contexts/DataContext';
import { BillReceiptItem } from './BillReceipt';
import { computeBillCalculations, calculateItemAmounts } from '@/lib/billingCalculations';
import { fetchNextInvoiceNumber, incrementInvoiceNumber } from '@/lib/invoiceUtils';
import { formatBillReceiptForWhatsApp, sendViaWhatsApp, sanitizeMobileForWhatsApp } from '@/lib/whatsapp';

export const DRAFT_STORAGE_KEY = 'durgas_active_bill_draft';

export const DEFAULT_BILL_TERMS = `1. Gold purity & authenticity guaranteed with 916 Hallmark standards.
2. Goods once sold can only be exchanged within 7 days with original receipt.
3. No cash refunds will be provided under any circumstances.
4. Altered, broken, or customized ornaments are not eligible for standard exchange.`;

export interface ActiveBillDraft {
  editingBillId?: string;
  billNo?: string;
  billDate?: string;
  billTime?: string;
  billType?: string;
  customerName: string;
  customerMobile: string;
  customerPlace: string;
  paymentMethod: string;
  items: BillReceiptItem[];
  paperType: 'thermal' | 'a4';
  enableRoundOff?: boolean;
  termsAndConditions?: string;
}

export function useBillingState() {
  const { addBill, updateBill, itemTrie, settings, sarees } = useData();

  const savedDraft = useMemo<ActiveBillDraft | null>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ActiveBillDraft) : null;
    } catch {
      return null;
    }
  }, []);

  const [editingBillId, setEditingBillId] = useState<string | undefined>(savedDraft?.editingBillId);
  const [billNo, setBillNo] = useState<string>(() => {
    if (!savedDraft?.editingBillId && savedDraft?.billNo === 'DJ - 98350') {
      return 'DJ - 0001';
    }
    return savedDraft?.billNo || 'DJ - 0001';
  });
  const [billDate, setBillDate] = useState<string>(savedDraft?.billDate || new Date().toISOString().split('T')[0]);
  const [billTime, setBillTime] = useState<string>(
    savedDraft?.billTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [billType, setBillType] = useState<string>(savedDraft?.billType || 'TAX INVOICE');
  const [customerName, setCustomerName] = useState(savedDraft?.customerName || '');
  const [customerMobile, setCustomerMobile] = useState(savedDraft?.customerMobile || '');
  const [customerPlace, setCustomerPlace] = useState(savedDraft?.customerPlace || '');
  const [paymentMethod, setPaymentMethod] = useState(savedDraft?.paymentMethod || 'Cash');
  const [items, setItems] = useState<BillReceiptItem[]>(savedDraft?.items || []);
  const [paperType, setPaperType] = useState<'thermal' | 'a4'>(savedDraft?.paperType || 'thermal');
  const [enableRoundOff, setEnableRoundOff] = useState<boolean>(
    savedDraft?.enableRoundOff !== undefined ? savedDraft.enableRoundOff : true
  );
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    savedDraft?.termsAndConditions || settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS
  );
  const [isLoadingInvoiceNo, setIsLoadingInvoiceNo] = useState(false);

  // When settings load or change, if terms are still default, sync with store settings
  useEffect(() => {
    if (settings?.termsConditions && !savedDraft?.termsAndConditions) {
      setTermsAndConditions(settings.termsConditions);
    }
  }, [settings?.termsConditions, savedDraft?.termsAndConditions]);

  // Retrieve next invoice number from database on mount if no draft billNo exists
  const refreshInvoiceNumber = useCallback(async () => {
    setIsLoadingInvoiceNo(true);
    try {
      const nextNo = await fetchNextInvoiceNumber();
      setBillNo(nextNo);
    } catch (e) {
      console.error('Error refreshing invoice number:', e);
    } finally {
      setIsLoadingInvoiceNo(false);
    }
  }, []);

  useEffect(() => {
    if (!savedDraft?.billNo || (!savedDraft?.editingBillId && savedDraft?.billNo === 'DJ - 98350')) {
      refreshInvoiceNumber();
    }
  }, [savedDraft?.billNo, savedDraft?.editingBillId, refreshInvoiceNumber]);

  // Sync draft to localStorage on every change
  useEffect(() => {
    const draft: ActiveBillDraft = {
      editingBillId,
      billNo,
      billDate,
      billTime,
      billType,
      customerName,
      customerMobile,
      customerPlace,
      paymentMethod,
      items,
      paperType,
      enableRoundOff,
      termsAndConditions,
    };
    try {
      if (items.length > 0 || customerName || customerMobile || customerPlace || editingBillId) {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } else {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // non-blocking
    }
  }, [
    editingBillId,
    billNo,
    billDate,
    billTime,
    billType,
    customerName,
    customerMobile,
    customerPlace,
    paymentMethod,
    items,
    paperType,
    enableRoundOff,
    termsAndConditions,
  ]);

  const calculations = useMemo(() => computeBillCalculations(items, enableRoundOff), [items, enableRoundOff]);

  const handleUpdateItem = (id: string, updates: Partial<BillReceiptItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const merged = { ...item, ...updates };
          const calc = calculateItemAmounts(merged);
          return {
            ...merged,
            qty: Number(merged.qty) || 1,
            sellingPrice: Number(merged.sellingPrice) || 0,
            originalPrice: calc.originalPrice,
            isGstIncluded: Boolean(merged.isGstIncluded),
            discountPercent: Number(merged.discountPercent) || 0,
            discountAmount: calc.discountAmount,
            taxPercent: Number(merged.taxPercent) || 0,
            taxAmount: calc.taxAmount,
            total: calc.total,
          };
        }
        return item;
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleAddItem = (newItem: BillReceiptItem) => {
    setItems((prev) => {
      // If item with same barcode, ID, or name & price & GST mode already exists, increment quantity
      const existingIdx = prev.findIndex(
        (i) =>
          (newItem.barcode && i.barcode && i.barcode.toLowerCase() === newItem.barcode.toLowerCase()) ||
          (newItem.id && i.id === newItem.id) ||
          (i.name.toLowerCase() === newItem.name.toLowerCase() &&
            i.sellingPrice === newItem.sellingPrice &&
            Boolean(i.isGstIncluded) === Boolean(newItem.isGstIncluded))
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = existing.qty + (newItem.qty || 1);
        const merged = { ...existing, qty: newQty };
        const calc = calculateItemAmounts(merged);
        updated[existingIdx] = {
          ...merged,
          originalPrice: calc.originalPrice,
          discountAmount: calc.discountAmount,
          taxAmount: calc.taxAmount,
          total: calc.total,
        };
        return updated;
      }
      const calc = calculateItemAmounts(newItem);
      return [
        ...prev,
        {
          ...newItem,
          originalPrice: calc.originalPrice,
          discountAmount: calc.discountAmount,
          taxAmount: calc.taxAmount,
          total: calc.total,
        },
      ];
    });
  };

  const handleClearForm = () => {
    setItems([]);
    setCustomerName('');
    setCustomerMobile('');
    setCustomerPlace('');
    setBillDate(new Date().toISOString().split('T')[0]);
    setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setEditingBillId(undefined);
    refreshInvoiceNumber();
    toast.info('Billing form reset to fresh state.');
  };

  const cancelEditBill = async () => {
    setEditingBillId(undefined);
    setItems([]);
    setCustomerName('');
    setCustomerMobile('');
    setCustomerPlace('');
    setBillDate(new Date().toISOString().split('T')[0]);
    setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    setBillType('TAX INVOICE');
    setTermsAndConditions(settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    await refreshInvoiceNumber();
    toast.info('Cancelled edit mode. Started fresh invoice.');
  };

  const handleSaveBill = async (printReceipt: boolean, printCallback?: () => void) => {
    if (items.length === 0) {
      toast.error('Add at least one item to save the bill.');
      return;
    }

    const currentBillNo = billNo.trim() || 'DJ - 0001';

    const billData = {
      id: editingBillId || Date.now().toString(),
      billNo: currentBillNo,
      items: calculations.items.map((i) => ({
        sareeId: i.id || '',
        name: i.name || '',
        barcode: i.barcode || '',
        qty: i.qty || 0,
        sellingPrice: i.sellingPrice || 0,
        originalPrice: i.originalPrice,
        isGstIncluded: Boolean(i.isGstIncluded),
        discountPercent: i.discountPercent || 0,
        discountAmount: i.discountAmount || 0,
        taxPercent: i.taxPercent || 0,
        taxAmount: i.taxAmount || 0,
        total: i.total || i.qty * i.sellingPrice || 0,
      })),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerMobile: customerMobile.trim(),
      customerPlace: customerPlace.trim(),
      subtotal: calculations.subTotal,
      discountAmount: calculations.totalDiscountAmount,
      taxAmount: calculations.totalTaxAmount,
      roundOff: calculations.roundOff,
      grandTotal: calculations.grandTotal,
      status: 'Paid',
      paymentMethod,
      date: billDate || new Date().toISOString().split('T')[0],
      time: billTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      billType: billType || 'TAX INVOICE',
      termsAndConditions: termsAndConditions || settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS,
      enableRoundOff,
      createdDate: new Date().toISOString(),
    };

    try {
      if (editingBillId) {
        await updateBill(editingBillId, billData as any);
        toast.success(`Bill ${billData.billNo} updated in cloud successfully!`);
      } else {
        await addBill(billData as any);
      }

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }

      if (printReceipt && printCallback) {
        printCallback();
      }

      const wasEditing = !!editingBillId;
      setEditingBillId(undefined);

      // Automatically advance to next ordered invoice number if this was a new bill
      if (!wasEditing) {
        const nextNo = incrementInvoiceNumber(currentBillNo);
        setBillNo(nextNo);
      } else {
        await refreshInvoiceNumber();
      }

      setItems([]);
      setCustomerName('');
      setCustomerMobile('');
      setCustomerPlace('');
      setBillDate(new Date().toISOString().split('T')[0]);
      setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setBillType('TAX INVOICE');
      setTermsAndConditions(settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save bill to cloud.');
    }
  };

  const handleSaveAndWhatsApp = async () => {
    if (items.length === 0) {
      toast.error('Add at least one item to save the bill.');
      return;
    }

    let targetMobile = customerMobile.trim();
    if (!targetMobile) {
      const inputMobile = window.prompt('Enter customer WhatsApp mobile number (10 digits):');
      if (!inputMobile) {
        toast.error('Customer mobile number is required to send via WhatsApp.');
        return;
      }
      targetMobile = inputMobile.trim();
    }

    const cleanMobile = sanitizeMobileForWhatsApp(targetMobile);
    if (!cleanMobile || cleanMobile.length < 10) {
      toast.error('Please provide a valid 10-digit mobile number.');
      return;
    }

    const currentBillNo = billNo.trim() || 'DJ - 0001';

    const billData = {
      id: editingBillId || Date.now().toString(),
      billNo: currentBillNo,
      items: calculations.items.map((i) => ({
        sareeId: i.id || '',
        name: i.name || '',
        barcode: i.barcode || '',
        qty: i.qty || 0,
        sellingPrice: i.sellingPrice || 0,
        originalPrice: i.originalPrice,
        isGstIncluded: Boolean(i.isGstIncluded),
        discountPercent: i.discountPercent || 0,
        discountAmount: i.discountAmount || 0,
        taxPercent: i.taxPercent || 0,
        taxAmount: i.taxAmount || 0,
        total: i.total || i.qty * i.sellingPrice || 0,
      })),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerMobile: targetMobile,
      customerPlace: customerPlace.trim(),
      subtotal: calculations.subTotal,
      discountAmount: calculations.totalDiscountAmount,
      taxAmount: calculations.totalTaxAmount,
      roundOff: calculations.roundOff,
      grandTotal: calculations.grandTotal,
      status: 'Paid',
      paymentMethod,
      date: billDate || new Date().toISOString().split('T')[0],
      time: billTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      billType: billType || 'TAX INVOICE',
      termsAndConditions: termsAndConditions || settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS,
      enableRoundOff,
      createdDate: new Date().toISOString(),
    };

    try {
      if (editingBillId) {
        await updateBill(editingBillId, billData as any);
        toast.success(`Bill ${billData.billNo} updated in cloud!`);
      } else {
        await addBill(billData as any);
      }

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }

      const receiptText = formatBillReceiptForWhatsApp(
        {
          billNo: billData.billNo,
          date: billData.date,
          time: billData.time,
          customerName: billData.customerName,
          customerMobile: billData.customerMobile,
          items: billData.items,
          subtotal: billData.subtotal,
          discountAmount: billData.discountAmount,
          taxAmount: billData.taxAmount,
          roundOff: billData.roundOff,
          grandTotal: billData.grandTotal,
          paymentMethod: billData.paymentMethod,
          termsAndConditions: billData.termsAndConditions,
        },
        {
          storeName: settings?.storeName,
          address: settings?.address,
          phone: settings?.phone,
        }
      );

      sendViaWhatsApp(targetMobile, receiptText);
      toast.success(`Bill saved and opened in WhatsApp!`);

      const wasEditing = !!editingBillId;
      setEditingBillId(undefined);

      if (!wasEditing) {
        const nextNo = incrementInvoiceNumber(currentBillNo);
        setBillNo(nextNo);
      } else {
        await refreshInvoiceNumber();
      }

      setItems([]);
      setCustomerName('');
      setCustomerMobile('');
      setCustomerPlace('');
      setBillDate(new Date().toISOString().split('T')[0]);
      setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setBillType('TAX INVOICE');
      setTermsAndConditions(settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save bill to cloud.');
    }
  };

  const handleHoldBill = async () => {
    if (items.length === 0) {
      toast.error('Add at least one item to hold the bill.');
      return;
    }

    const currentBillNo = billNo.trim() || `HLD-${Date.now().toString().slice(-4)}`;

    const billData = {
      id: editingBillId || Date.now().toString(),
      billNo: currentBillNo,
      items: calculations.items.map((i) => ({
        sareeId: i.id || '',
        name: i.name || '',
        barcode: i.barcode || '',
        qty: i.qty || 0,
        sellingPrice: i.sellingPrice || 0,
        originalPrice: i.originalPrice,
        isGstIncluded: Boolean(i.isGstIncluded),
        discountPercent: i.discountPercent || 0,
        discountAmount: i.discountAmount || 0,
        taxPercent: i.taxPercent || 0,
        taxAmount: i.taxAmount || 0,
        total: i.total || i.qty * i.sellingPrice || 0,
      })),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerMobile: customerMobile.trim(),
      customerPlace: customerPlace.trim(),
      subtotal: calculations.subTotal,
      discountAmount: calculations.totalDiscountAmount,
      taxAmount: calculations.totalTaxAmount,
      roundOff: calculations.roundOff,
      grandTotal: calculations.grandTotal,
      status: 'Hold',
      paymentMethod,
      date: billDate || new Date().toISOString().split('T')[0],
      time: billTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      billType: billType || 'TAX INVOICE',
      termsAndConditions: termsAndConditions || settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS,
      enableRoundOff,
      createdDate: new Date().toISOString(),
    };

    try {
      if (editingBillId) {
        await updateBill(editingBillId, billData as any);
        toast.success(`Bill ${billData.billNo} updated on hold in cloud!`);
      } else {
        await addBill(billData as any);
        toast.success(`Bill ${billData.billNo} placed on hold in cloud!`);
      }

      const wasEditing = !!editingBillId;
      setEditingBillId(undefined);

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }

      if (!wasEditing) {
        const nextNo = incrementInvoiceNumber(currentBillNo);
        setBillNo(nextNo);
      } else {
        await refreshInvoiceNumber();
      }

      setItems([]);
      setCustomerName('');
      setCustomerMobile('');
      setCustomerPlace('');
      setBillDate(new Date().toISOString().split('T')[0]);
      setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setBillType('TAX INVOICE');
      setTermsAndConditions(settings?.termsConditions || settings?.terms || DEFAULT_BILL_TERMS);
    } catch (err) {
      console.error(err);
      toast.error('Failed to hold bill in cloud.');
    }
  };

  return {
    billNo,
    setBillNo,
    billDate,
    setBillDate,
    billTime,
    setBillTime,
    billType,
    setBillType,
    enableRoundOff,
    setEnableRoundOff,
    termsAndConditions,
    setTermsAndConditions,
    customerName,
    setCustomerName,
    customerMobile,
    setCustomerMobile,
    customerPlace,
    setCustomerPlace,
    paymentMethod,
    setPaymentMethod,
    items,
    setItems,
    paperType,
    setPaperType,
    calculations,
    isLoadingInvoiceNo,
    refreshInvoiceNumber,
    handleUpdateItem,
    handleRemoveItem,
    handleAddItem,
    handleClearForm,
    handleSaveBill,
    handleSaveAndWhatsApp,
    handleHoldBill,
    editingBillId,
    cancelEditBill,
    settings,
    sarees,
    itemTrie,
  };
}
