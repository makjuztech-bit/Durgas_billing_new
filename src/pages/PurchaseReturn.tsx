import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  RotateCcw,
  Search,
  Printer,
  Trash2,
  MapPin,
  IndianRupee,
  Calendar,
  FileText,
  CheckCircle2,
  TrendingDown,
  Package,
  Plus,
  ChevronDown,
  ChevronUp,
  History,
  User,
  Phone,
  Receipt,
  ArrowUpRight
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { useData } from '@/contexts/DataContext';
import { PurchaseReturn as PurchaseReturnType, Saree } from '@/types';

export const getInventoryReturnPrice = (p: Partial<Saree> | undefined): number => {
  if (!p) return 0;
  const num = (v: any) => {
    const parsed = typeof v === 'number' ? v : parseFloat(v);
    return isNaN(parsed) ? 0 : parsed;
  };
  // Prioritize MRP or the price it was sold (sellingPrice)
  return num(p.mrp) || num(p.sellingPrice) || num(p.purchasePrice) || num((p as any).costPrice) || 0;
};

export const getInventoryCost = getInventoryReturnPrice;

export interface ReturnItemRow {
  id: string;
  barcode: string;
  name: string;
  qty: number;
  costPrice: number; // Unit return price (MRP or selling price)
  mrp?: number;
  sellingPrice?: number;
  currentStock: number;
  reason: string;
}

const RETURN_REASONS = [
  'Customer Return - Defective / Damaged Goods',
  'Customer Return - Size / Quality Mismatch',
  'Customer Return - Exchange / Changed Mind',
  'Customer Return - Wrong Item Sold',
  'Customer Return - Duplicate / Excess Purchase',
  'Other'
];

export const PurchaseReturn: React.FC = () => {
  const navigate = useNavigate();
  const { sarees, customers, suppliers, purchaseReturns, addPurchaseReturn, deletePurchaseReturn, settings } = useData();

  // Active Tab: 'new' (New Return Form) | 'history' (Ledger & Past Returns)
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');

  // Customer Return Form State
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerPlace, setCustomerPlace] = useState('');
  const [originalBillNo, setOriginalBillNo] = useState('');

  const [amount, setAmount] = useState('');
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnNo, setReturnNo] = useState(() => {
    const nextNum = purchaseReturns.length + 1;
    return `PR - ${String(nextNum).padStart(4, '0')}`;
  });
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'credit_adjusted' | 'pending'>('cash');
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Line items state for inventory return (adds back to stock)
  const [returnItems, setReturnItems] = useState<ReturnItemRow[]>([]);
  const [itemInput, setItemInput] = useState('');
  const [itemQty, setItemQty] = useState(1);
  const [itemPrice, setItemPrice] = useState('');
  const [itemReason, setItemReason] = useState('');
  const [expandedReturnId, setExpandedReturnId] = useState<string | null>(null);

  // Search in History Table
  const [searchTerm, setSearchTerm] = useState('');

  // Selected return for voucher print
  const [printReturn, setPrintReturn] = useState<PurchaseReturnType | null>(null);
  const voucherPrintRef = useRef<HTMLDivElement>(null);

  const handlePrintVoucher = useReactToPrint({
    contentRef: voucherPrintRef,
    documentTitle: `Customer_Return_${printReturn?.returnNo || 'Voucher'}`,
    onAfterPrint: () => toast.success('Customer return voucher printed successfully!'),
  });

  // Calculate items sum
  const itemsTotal = useMemo(() => {
    return returnItems.reduce((acc, it) => acc + (Number(it.qty) || 0) * (Number(it.costPrice) || 0), 0);
  }, [returnItems]);

  // When items change, update amount automatically if returnItems has entries
  useEffect(() => {
    if (returnItems.length > 0) {
      setAmount(itemsTotal.toFixed(2));
    }
  }, [returnItems, itemsTotal]);

  // Handle customer autocomplete selection
  const handleCustomerSelect = (query: string) => {
    setCustomerName(query);
    const matched = customers.find(
      (c) =>
        c.name.toLowerCase() === query.toLowerCase() ||
        c.mobile === query
    );
    if (matched) {
      setCustomerName(matched.name);
      if (matched.mobile) setCustomerMobile(matched.mobile);
      if (matched.place) setCustomerPlace(matched.place);
    }
  };

  const selectedCustomer = useMemo(() => {
    if (!customerName.trim() && !customerMobile.trim()) return null;
    return customers.find(
      (c) =>
        (customerName && c.name.toLowerCase() === customerName.trim().toLowerCase()) ||
        (customerMobile && c.mobile === customerMobile.trim())
    );
  }, [customers, customerName, customerMobile]);

  // Add Item to return list
  const handleAddReturnItem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = itemInput.trim();
    if (!query) {
      toast.error('Please enter product name or barcode');
      return;
    }

    const qClean = query.trim().toLowerCase();
    const product = sarees.find(
      (s) =>
        (s.id && s.id.toLowerCase() === qClean) ||
        (s.barcode && s.barcode.trim().toLowerCase() === qClean) ||
        (s.sareeCode && s.sareeCode.trim().toLowerCase() === qClean) ||
        (s.name && s.name.trim().toLowerCase() === qClean)
    ) || sarees.find(
      (s) =>
        (s.barcode && s.barcode.toLowerCase().includes(qClean)) ||
        (s.sareeCode && s.sareeCode.toLowerCase().includes(qClean)) ||
        (s.name && s.name.toLowerCase().includes(qClean))
    );

    const qtyToAdd = Math.max(1, Number(itemQty) || 1);

    if (product) {
      const existingIdx = returnItems.findIndex(
        (i) => (product.id && i.id === product.id) || (product.barcode && i.barcode === product.barcode)
      );

      if (existingIdx >= 0) {
        setReturnItems((prev) => {
          const next = [...prev];
          next[existingIdx] = {
            ...next[existingIdx],
            qty: next[existingIdx].qty + qtyToAdd,
          };
          return next;
        });
        toast.success(`Incremented quantity for ${product.name}`);
      } else {
        const returnPrice = Number(itemPrice) > 0 ? Number(itemPrice) : getInventoryReturnPrice(product);
        setReturnItems((prev) => [
          ...prev,
          {
            id: product.id,
            barcode: product.barcode || product.sareeCode || '',
            name: product.name,
            qty: qtyToAdd,
            costPrice: returnPrice,
            mrp: product.mrp,
            sellingPrice: product.sellingPrice,
            currentStock: Number(product.stockQty) || 0,
            reason: itemReason.trim() || reason,
          },
        ]);
        toast.success(`Added ${product.name} to return list`);
      }
    } else {
      // Allow custom item
      const cost = Number(itemPrice) || 0;
      setReturnItems((prev) => [
        ...prev,
        {
          id: '',
          barcode: query,
          name: query,
          qty: qtyToAdd,
          costPrice: cost,
          currentStock: 0,
          reason: itemReason.trim() || reason,
        },
      ]);
      toast.info(`Added custom return item "${query}"`);
    }

    setItemInput('');
    setItemQty(1);
    setItemPrice('');
    setItemReason('');
  };

  const handleRemoveReturnItem = (index: number) => {
    setReturnItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateItemQty = (index: number, newQty: number) => {
    const validQty = Math.max(1, isNaN(newQty) ? 1 : newQty);
    setReturnItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], qty: validQty };
      return next;
    });
  };

  const handleUpdateItemCost = (index: number, newCost: number) => {
    const validCost = Math.max(0, isNaN(newCost) ? 0 : newCost);
    setReturnItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], costPrice: validCost };
      return next;
    });
  };

  const handleClearForm = () => {
    setCustomerName('');
    setCustomerMobile('');
    setCustomerPlace('');
    setOriginalBillNo('');
    setAmount('');
    setNotes('');
    setReturnItems([]);
    setItemInput('');
    setItemQty(1);
    setItemPrice('');
    setItemReason('');
  };

  // Calculate statistics
  const stats = useMemo(() => {
    const totalCount = purchaseReturns.length;
    const totalAmount = purchaseReturns.reduce(
      (sum, r) => sum + (Number(r.totalAmount || r.amount) || 0),
      0
    );

    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const thisMonthAmount = purchaseReturns
      .filter((r) => (r.date || r.createdDate || '').startsWith(currentMonth))
      .reduce((sum, r) => sum + (Number(r.totalAmount || r.amount) || 0), 0);

    return { totalCount, totalAmount, thisMonthAmount };
  }, [purchaseReturns]);

  // Filtered returns table
  const filteredReturns = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return purchaseReturns;
    return purchaseReturns.filter(
      (r) =>
        r.returnNo.toLowerCase().includes(term) ||
        (r.customerName && r.customerName.toLowerCase().includes(term)) ||
        (r.customerMobile && r.customerMobile.includes(term)) ||
        (r.customerPlace && r.customerPlace.toLowerCase().includes(term)) ||
        (r.supplierName && r.supplierName.toLowerCase().includes(term)) ||
        (r.originalBillNo && r.originalBillNo.toLowerCase().includes(term)) ||
        (r.reason && r.reason.toLowerCase().includes(term))
    );
  }, [purchaseReturns, searchTerm]);

  // Handle Save
  const handleSave = async (printAfterSave: boolean = false) => {
    // Only product is required! Everything else is optional
    if (returnItems.length === 0) {
      toast.error('Please add at least one product to return');
      return;
    }

    if (returnItems.some((i) => (Number(i.qty) || 0) <= 0)) {
      toast.error('Please ensure all return items have a quantity greater than 0');
      return;
    }

    // Customer name is optional: default to 'Walk-in Customer' if empty
    const trimmedName = customerName.trim() || 'Walk-in Customer';

    // Amount is optional: automatically derive from return items total if not explicitly set
    const parsedAmount = parseFloat(amount);
    const returnAmount = (!isNaN(parsedAmount) && parsedAmount > 0) ? parsedAmount : itemsTotal;

    setIsSubmitting(true);
    try {
      const returnData: PurchaseReturnType = {
        id: Date.now().toString(),
        returnNo: returnNo.trim() || `PR - ${String(purchaseReturns.length + 1).padStart(4, '0')}`,
        date: returnDate || new Date().toISOString().split('T')[0],
        customerName: trimmedName,
        customerMobile: customerMobile.trim(),
        customerPlace: customerPlace.trim(),
        supplierName: trimmedName, // For backwards compatibility
        supplierLocation: customerPlace.trim(),
        supplierNumber: customerMobile.trim(),
        originalBillNo: originalBillNo.trim(),
        totalAmount: returnAmount,
        amount: returnAmount,
        paymentMode,
        reason: `${reason || 'Customer Return'}${notes ? ` - ${notes}` : ''}`,
        createdDate: new Date().toISOString(),
        status: 'Completed',
        items: returnItems.map((item) => {
          const itemBarcodeClean = (item.barcode || '').trim().toLowerCase();
          const itemNameClean = (item.name || '').trim().toLowerCase();
          const itemIdClean = (item.id || '').trim();

          const resolved = item.id
            ? sarees.find(s => s.id === item.id)
            : sarees.find(s => {
                if (itemIdClean && s.id === itemIdClean) return true;
                if (itemBarcodeClean && ((s.barcode && s.barcode.trim().toLowerCase() === itemBarcodeClean) || (s.sareeCode && s.sareeCode.trim().toLowerCase() === itemBarcodeClean))) return true;
                if (itemNameClean && s.name && s.name.trim().toLowerCase() === itemNameClean) return true;
                return false;
              });

          return {
            id: resolved?.id || item.id || '',
            barcode: resolved?.barcode || item.barcode || '',
            name: resolved?.name || item.name,
            qty: Number(item.qty) || 1,
            costPrice: Number(item.costPrice) || 0,
            mrp: resolved?.mrp || item.mrp,
            sellingPrice: resolved?.sellingPrice || item.sellingPrice,
            reason: item.reason || reason || 'Customer Return',
          };
        }),
      };

      await addPurchaseReturn(returnData);

      if (printAfterSave) {
        setPrintReturn(returnData);
        setTimeout(() => handlePrintVoucher(), 200);
      }

      // Reset form & generate next PR number
      handleClearForm();
      const nextNum = purchaseReturns.length + 2;
      setReturnNo(`PR - ${String(nextNum).padStart(4, '0')}`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save customer return');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, no: string) => {
    if (confirm(`Are you sure you want to delete customer return ${no}? Returned stock will be deducted back out of inventory.`)) {
      await deletePurchaseReturn(id);
    }
  };

  const handlePrintExisting = (ret: PurchaseReturnType) => {
    setPrintReturn(ret);
    setTimeout(() => handlePrintVoucher(), 150);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary font-display flex items-center gap-2">
              <RotateCcw className="h-6 w-6 text-primary" />
              Customer Sales Return / Credit Note
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Record customer returns, restore items back into stock inventory, and issue refunds or store credits.
            </p>
          </div>
        </div>
      </div>

      {/* Modern Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as 'new' | 'history')} className="w-full space-y-6">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="new" className="text-xs font-semibold flex items-center gap-2">
            <FileText className="h-4 w-4" />
            New Return Entry
          </TabsTrigger>
          <TabsTrigger value="history" className="text-xs font-semibold flex items-center gap-2">
            <History className="h-4 w-4" />
            Returns Ledger & History
            <Badge variant="secondary" className="ml-1 text-[10px] font-mono px-1.5 py-0">
              {purchaseReturns.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: New Return Entry */}
        <TabsContent value="new" className="mt-0 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (8 cols): Customer Details & Returned Items */}
            <div className="lg:col-span-8 space-y-6">
              {/* Card 1: Customer & Voucher Details */}
              <Card className="shadow-xs border-border">
                <CardHeader className="py-3 px-4 bg-muted/20 border-b">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Customer & Return Voucher Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Customer information, original bill reference, and return voucher number
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-semibold">Credit Note / Return #</Label>
                      <Input
                        value={returnNo}
                        onChange={(e) => setReturnNo(e.target.value)}
                        placeholder="PR - 0001"
                        className="h-8 text-xs mt-1 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        Return Date
                      </Label>
                      <Input
                        type="date"
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="h-8 text-xs mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold flex items-center gap-1">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        Customer Name (Optional)
                      </Label>
                      <Input
                        list="customers-list"
                        value={customerName}
                        onChange={(e) => handleCustomerSelect(e.target.value)}
                        placeholder="Optional (defaults to Walk-in)"
                        className="h-8 text-xs mt-1 font-medium"
                      />
                      <datalist id="customers-list">
                        {customers.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.mobile ? `Ph: ${c.mobile} • ` : ''}{c.place ? `${c.place} • ` : ''}Due: ₹{c.pendingDue || 0}
                          </option>
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-semibold flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        Customer Mobile
                      </Label>
                      <Input
                        value={customerMobile}
                        onChange={(e) => setCustomerMobile(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="h-8 text-xs mt-1 font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                        Place / City
                      </Label>
                      <Input
                        value={customerPlace}
                        onChange={(e) => setCustomerPlace(e.target.value)}
                        placeholder="e.g. Kanchipuram, Chennai"
                        className="h-8 text-xs mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold flex items-center gap-1">
                        <Receipt className="h-3.5 w-3.5 text-muted-foreground" />
                        Original Bill No (Optional)
                      </Label>
                      <Input
                        value={originalBillNo}
                        onChange={(e) => setOriginalBillNo(e.target.value)}
                        placeholder="e.g. BILL-1024"
                        className="h-8 text-xs mt-1 font-mono"
                      />
                    </div>
                  </div>

                  {selectedCustomer && (
                    <div className="flex items-center justify-between text-xs p-2.5 rounded bg-muted/40 border text-muted-foreground">
                      <span>
                        Customer: <strong className="text-foreground">{selectedCustomer.name}</strong> {selectedCustomer.mobile && `(${selectedCustomer.mobile})`}
                        {selectedCustomer.place && ` • ${selectedCustomer.place}`}
                      </span>
                      <span>
                        Outstanding Due: <strong className="font-mono text-amber-700">₹{(selectedCustomer.pendingDue || 0).toLocaleString('en-IN')}</strong>
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Card 2: Returned Items & Stock Restoration */}
              <Card className="shadow-xs border-border">
                <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Package className="h-4 w-4 text-emerald-600" />
                      Returned Products * <span className="text-xs font-normal text-destructive">(Required)</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Search product name or scan barcode. Products are required to restore into inventory stock.
                    </CardDescription>
                  </div>
                  {returnItems.length > 0 && (
                    <Badge variant="secondary" className="font-mono text-xs bg-emerald-500/10 text-emerald-800 border-emerald-500/20">
                      +{returnItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0)} pcs to Stock ({returnItems.length} {returnItems.length === 1 ? 'item' : 'items'})
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  {/* Search Bar & Quick Add */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        list="inventory-products-list"
                        value={itemInput}
                        onChange={(e) => setItemInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddReturnItem();
                          }
                        }}
                        placeholder="Search product name or scan barcode to return..."
                        className="h-9 text-xs pl-8 font-medium"
                      />
                      <datalist id="inventory-products-list">
                        {sarees.flatMap((s) => {
                          const returnPrice = getInventoryReturnPrice(s);
                          const priceText = s.mrp ? `MRP: ₹${s.mrp.toLocaleString('en-IN')}` : `Sold: ₹${returnPrice.toLocaleString('en-IN')}`;
                          const opts = [
                            <option key={`${s.id}-name`} value={s.name}>
                              {s.barcode ? `Barcode: ${s.barcode} • ` : ''}Stock: {s.stockQty ?? 0} • {priceText}
                            </option>
                          ];
                          if (s.barcode) {
                            opts.push(
                              <option key={`${s.id}-barcode`} value={s.barcode}>
                                {s.name} • Stock: {s.stockQty ?? 0} • {priceText}
                              </option>
                            );
                          }
                          return opts;
                        })}
                      </datalist>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        min="1"
                        value={itemQty}
                        onChange={(e) => setItemQty(parseInt(e.target.value) || 1)}
                        placeholder="Qty"
                        className="h-9 text-xs w-20 text-center font-mono font-bold"
                        title="Return Quantity"
                      />
                      <Button
                        type="button"
                        onClick={() => handleAddReturnItem()}
                        className="h-9 text-xs px-4 gap-1.5 shrink-0 font-semibold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Item
                      </Button>
                    </div>
                  </div>

                  {/* Items Table */}
                  {returnItems.length > 0 ? (
                    <div className="border rounded-md overflow-hidden bg-background">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-muted/40 text-muted-foreground uppercase text-[10px] font-semibold border-b">
                            <tr>
                              <th className="p-2.5 w-10 text-center">#</th>
                              <th className="p-2.5">Product Name & Code</th>
                              <th className="p-2.5 text-center w-32">Stock Impact</th>
                              <th className="p-2.5 text-center w-24">Return Qty</th>
                              <th className="p-2.5 text-right w-32">MRP / Sold Price (₹)</th>
                              <th className="p-2.5 text-right w-28">Line Total (₹)</th>
                              <th className="p-2.5">Reason / Note</th>
                              <th className="p-2.5 text-center w-12"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {returnItems.map((item, idx) => (
                              <tr key={idx} className="hover:bg-muted/10 transition-colors">
                                <td className="p-2.5 text-center font-mono text-muted-foreground">{idx + 1}</td>
                                <td className="p-2.5">
                                  <p className="font-bold text-primary text-xs">{item.name}</p>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5">
                                    {item.barcode && <span className="font-mono bg-muted/60 px-1 rounded">Barcode: {item.barcode}</span>}
                                    {item.mrp ? (
                                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1 rounded">
                                        MRP: ₹{item.mrp.toLocaleString('en-IN')}
                                      </span>
                                    ) : null}
                                    {item.sellingPrice && item.sellingPrice !== item.mrp ? (
                                      <span className="font-semibold text-sky-700 dark:text-sky-400 bg-sky-500/10 px-1 rounded">
                                        Sold: ₹{item.sellingPrice.toLocaleString('en-IN')}
                                      </span>
                                    ) : null}
                                  </div>
                                  {item.mrp && item.sellingPrice && item.mrp !== item.sellingPrice && (
                                    <div className="flex items-center gap-1 mt-1">
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateItemCost(idx, item.mrp!)}
                                        className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
                                          item.costPrice === item.mrp
                                            ? 'bg-primary text-primary-foreground font-bold'
                                            : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                        }`}
                                      >
                                        Use MRP ₹{item.mrp}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateItemCost(idx, item.sellingPrice!)}
                                        className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
                                          item.costPrice === item.sellingPrice
                                            ? 'bg-primary text-primary-foreground font-bold'
                                            : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                        }`}
                                      >
                                        Use Sold ₹{item.sellingPrice}
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="flex flex-col items-center">
                                    <Badge variant="outline" className="text-[10px] font-mono bg-emerald-500/10 text-emerald-800 border-emerald-500/20">
                                      +{item.qty} into Stock
                                    </Badge>
                                    <span className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                                      {item.currentStock} ➔ {item.currentStock + item.qty}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-2.5 text-center">
                                  <Input
                                    type="number"
                                    min="1"
                                    value={item.qty}
                                    onChange={(e) => handleUpdateItemQty(idx, parseInt(e.target.value) || 1)}
                                    className="h-7 text-xs text-center p-1 w-16 mx-auto font-mono font-bold"
                                  />
                                </td>
                                <td className="p-2.5 text-right">
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.costPrice}
                                    onChange={(e) => handleUpdateItemCost(idx, parseFloat(e.target.value) || 0)}
                                    className="h-7 text-xs text-right p-1 w-24 ml-auto font-mono font-semibold"
                                  />
                                </td>
                                <td className="p-2.5 text-right font-mono font-bold text-foreground">
                                  ₹{(item.qty * item.costPrice).toLocaleString('en-IN')}
                                </td>
                                <td className="p-2.5">
                                  <Input
                                    value={item.reason}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setReturnItems((prev) => {
                                        const next = [...prev];
                                        next[idx] = { ...next[idx], reason: val };
                                        return next;
                                      });
                                    }}
                                    placeholder="Optional reason"
                                    className="h-7 text-xs p-1"
                                  />
                                </td>
                                <td className="p-2.5 text-center">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRemoveReturnItem(idx)}
                                    className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="bg-muted/30 p-2.5 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <Package className="h-3.5 w-3.5 text-emerald-600" />
                          <span>
                            Total Items: <strong className="text-foreground">{returnItems.length}</strong> (
                            <strong className="text-emerald-700">+{returnItems.reduce((acc, it) => acc + (Number(it.qty) || 0), 0)} units</strong> restored to stock)
                          </span>
                        </span>
                        <div className="flex items-center gap-3">
                          <span>Return Total: <strong className="text-base font-bold font-mono text-primary">₹{itemsTotal.toLocaleString('en-IN')}</strong></span>
                          {parseFloat(amount) !== itemsTotal && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setAmount(itemsTotal.toFixed(2))}
                              className="h-7 text-[11px] font-semibold text-primary"
                            >
                              Sync to Return Amount
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center border-2 border-dashed rounded-lg bg-muted/10 text-muted-foreground space-y-2">
                      <Package className="h-8 w-8 mx-auto text-emerald-600/60" />
                      <p className="text-xs font-medium">No items added to return yet.</p>
                      <p className="text-[11px] text-muted-foreground/80 max-w-sm mx-auto">
                        Search or scan products to automatically restore stock into inventory, or enter a lump-sum return amount on the right.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column (4 cols): Settlement & Actions (Sticky) */}
            <div className="lg:col-span-4 space-y-6">
              <Card className="shadow-xs border-border sticky top-4">
                <CardHeader className="py-3 px-4 bg-muted/20 border-b">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <IndianRupee className="h-4 w-4 text-primary" />
                    Refund & Settlement Actions
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Choose refund mode, adjust customer dues, or issue credit
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  {/* Return Amount Box */}
                  <div className="space-y-1 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold text-amber-900 flex items-center gap-1">
                        <IndianRupee className="h-3.5 w-3.5" />
                        Total Return Amount (₹)
                      </Label>
                      {returnItems.length > 0 && parseFloat(amount) !== itemsTotal && (
                        <button
                          type="button"
                          onClick={() => setAmount(itemsTotal.toFixed(2))}
                          className="text-[10px] text-amber-800 underline font-semibold"
                        >
                          Reset to ₹{itemsTotal}
                        </button>
                      )}
                    </div>
                    <div className="relative mt-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-base font-bold text-amber-800">
                        ₹
                      </span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder={itemsTotal > 0 ? itemsTotal.toFixed(2) : "0.00"}
                        className="h-11 text-lg font-bold font-mono pl-7 bg-white border-amber-500/40 text-amber-950"
                      />
                    </div>
                  </div>

                  {/* Settlement Mode */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Refund / Settlement Mode</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'cash', label: 'Cash Refund' },
                        { id: 'upi', label: 'UPI / Bank' },
                        { id: 'credit_adjusted', label: 'Store Credit / Dues' },
                        { id: 'pending', label: 'Pending Refund' },
                      ].map((mode) => (
                        <Button
                          key={mode.id}
                          type="button"
                          variant={paymentMode === mode.id ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setPaymentMode(mode.id as any)}
                          className="h-8 text-xs font-medium"
                        >
                          {mode.label}
                        </Button>
                      ))}
                    </div>
                    {paymentMode === 'credit_adjusted' && (
                      <div className="text-[11px] text-purple-700 bg-purple-500/10 p-2.5 rounded border border-purple-500/20 space-y-1">
                        {selectedCustomer ? (
                          <>
                            <p className="font-semibold flex items-center gap-1">
                              <ArrowUpRight className="h-3 w-3" />
                              Customer: {selectedCustomer.name}
                            </p>
                            <p>
                              Outstanding due will reduce from ₹{(selectedCustomer.pendingDue || 0).toLocaleString('en-IN')} to ₹{Math.max(0, (selectedCustomer.pendingDue || 0) - (parseFloat(amount) || 0)).toLocaleString('en-IN')}.
                            </p>
                          </>
                        ) : (
                          <p>
                            Amount will be credited to customer's account as store credit / exchange voucher upon save.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Reason for Return */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Return Reason</Label>
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                    >
                      {RETURN_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Reference Notes */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Notes / Special Instructions (Optional)</Label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Returned with original tags intact, exchange requested..."
                      rows={2}
                      className="text-xs resize-none"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2 pt-2">
                    <Button
                      type="button"
                      onClick={() => handleSave(true)}
                      disabled={isSubmitting}
                      className="w-full h-10 text-xs gap-1.5 bg-primary hover:bg-primary/90 font-bold shadow-xs"
                    >
                      <Printer className="h-4 w-4" />
                      Save & Print Credit Note
                    </Button>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleSave(false)}
                        disabled={isSubmitting}
                        className="h-9 text-xs gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Save Return
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleClearForm}
                        disabled={isSubmitting}
                        className="h-9 text-xs"
                      >
                        Clear Form
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Returns Ledger & History */}
        <TabsContent value="history" className="mt-0 space-y-6">
          {/* KPI Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="shadow-xs border-primary/20 bg-primary/5">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Total Returns Count
                  </p>
                  <p className="text-2xl font-bold text-primary font-mono mt-1">
                    {stats.totalCount}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <RotateCcw className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-xs border-amber-500/20 bg-amber-500/5">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-amber-700 uppercase tracking-wider">
                    Total Returned Value
                  </p>
                  <p className="text-2xl font-bold text-amber-800 font-mono mt-1">
                    ₹{stats.totalAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-700">
                  <IndianRupee className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-xs border-emerald-500/20 bg-emerald-500/5">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-emerald-700 uppercase tracking-wider">
                    This Month Returns
                  </p>
                  <p className="text-2xl font-bold text-emerald-800 font-mono mt-1">
                    ₹{stats.thisMonthAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-700">
                  <TrendingDown className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Full Width Ledger Table */}
          <Card className="shadow-xs border-border">
            <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Customer Returns Ledger ({purchaseReturns.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Historical records of customer returns, restocked inventory items, and refund settlements
                </CardDescription>
              </div>

              <div className="w-full sm:w-72">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search return #, customer, mobile..."
                    className="h-8 text-xs pl-8"
                  />
                </div>
              </div>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 text-muted-foreground uppercase text-[10px] sticky top-0 border-b">
                  <tr>
                    <th className="p-3">Return / Credit #</th>
                    <th className="p-3">Customer Details</th>
                    <th className="p-3">Restocked Items</th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-center">Settlement</th>
                    <th className="p-3 text-right">Amount (₹)</th>
                    <th className="p-3 text-center w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredReturns.map((item) => {
                    const custDisplayName = item.customerName || item.supplierName || 'Walk-in Customer';
                    const custDisplayPhone = item.customerMobile || item.supplierNumber;
                    const custDisplayPlace = item.customerPlace || item.supplierLocation;

                    return (
                      <React.Fragment key={item.id}>
                        <tr className="hover:bg-muted/20 transition-colors">
                          <td className="p-3 font-mono font-bold text-primary whitespace-nowrap">
                            {item.returnNo}
                            {item.originalBillNo && (
                              <span className="block font-sans text-[10px] text-muted-foreground font-normal">
                                Ref: {item.originalBillNo}
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="font-semibold block text-foreground">
                              {custDisplayName}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                              {custDisplayPhone && (
                                <span className="font-mono">Ph: {custDisplayPhone}</span>
                              )}
                              {custDisplayPlace && (
                                <span className="flex items-center gap-0.5">
                                  <MapPin className="h-2.5 w-2.5" />
                                  {custDisplayPlace}
                                </span>
                              )}
                              {item.reason && <span className="truncate max-w-[150px]">• {item.reason}</span>}
                            </div>
                          </td>
                          <td className="p-3">
                            {item.items && item.items.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setExpandedReturnId(expandedReturnId === item.id ? null : item.id)}
                                className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
                              >
                                <Badge variant="outline" className="text-[10px] font-mono bg-emerald-500/10 text-emerald-800 border-emerald-500/20 flex items-center gap-1">
                                  <Package className="h-3 w-3" />
                                  +{item.items.reduce((s, i) => s + (Number(i.qty) || 0), 0)} pcs ({item.items.length} {item.items.length === 1 ? 'item' : 'items'})
                                  {expandedReturnId === item.id ? (
                                    <ChevronUp className="h-2.5 w-2.5" />
                                  ) : (
                                    <ChevronDown className="h-2.5 w-2.5" />
                                  )}
                                </Badge>
                              </button>
                            ) : (
                              <span className="text-[10px] text-muted-foreground italic">Lump-sum return</span>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap text-muted-foreground font-mono">
                            {item.date || (item.createdDate ? item.createdDate.slice(0, 10) : '-')}
                          </td>
                          <td className="p-3 text-center">
                            <Badge
                              variant="outline"
                              className={`text-[10px] uppercase font-semibold ${
                                item.paymentMode === 'cash'
                                  ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                                  : item.paymentMode === 'upi'
                                  ? 'bg-sky-500/10 text-sky-700 border-sky-500/20'
                                  : item.paymentMode === 'credit_adjusted'
                                  ? 'bg-purple-500/10 text-purple-700 border-purple-500/20'
                                  : 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                              }`}
                            >
                              {item.paymentMode === 'credit_adjusted'
                                ? 'Store Credit'
                                : item.paymentMode || 'Cash'}
                            </Badge>
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-foreground tabular-nums whitespace-nowrap text-sm">
                            ₹{(Number(item.totalAmount || item.amount) || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handlePrintExisting(item)}
                                title="Print Credit Note Voucher"
                                className="h-8 w-8 p-0 text-primary hover:bg-primary/10"
                              >
                                <Printer className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(item.id, item.returnNo)}
                                title="Delete Record & Reverse Stock"
                                className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>

                        {expandedReturnId === item.id && item.items && item.items.length > 0 && (
                          <tr className="bg-muted/10 border-b">
                            <td colSpan={7} className="p-3 pl-8">
                              <div className="space-y-1.5 text-xs">
                                <p className="font-bold text-muted-foreground uppercase text-[10px] flex items-center gap-1">
                                  <Package className="h-3 w-3 text-emerald-600" />
                                  Restocked Items in this Return ({item.items.length})
                                </p>
                                <div className="border rounded bg-background overflow-hidden max-w-4xl">
                                  <table className="w-full text-[11px] text-left">
                                    <thead className="bg-muted/40 text-muted-foreground uppercase text-[9px]">
                                      <tr>
                                        <th className="p-2 pl-3">Product Name & Barcode</th>
                                        <th className="p-2">Reason</th>
                                        <th className="p-2 text-center">Qty Restocked</th>
                                        <th className="p-2 text-right">MRP / Rate (₹)</th>
                                        <th className="p-2 text-right pr-3">Line Total</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                      {item.items.map((it, itIdx) => (
                                        <tr key={itIdx}>
                                          <td className="p-2 pl-3">
                                            <span className="font-semibold">{it.name}</span>
                                            {it.barcode && (
                                              <span className="block font-mono text-[9px] text-muted-foreground">
                                                Barcode: {it.barcode}
                                              </span>
                                            )}
                                          </td>
                                          <td className="p-2 text-muted-foreground">{it.reason || '-'}</td>
                                          <td className="p-2 text-center font-mono font-bold text-emerald-700">+{it.qty}</td>
                                          <td className="p-2 text-right font-mono">
                                            ₹{Number(it.costPrice || 0).toLocaleString('en-IN')}
                                          </td>
                                          <td className="p-2 text-right pr-3 font-mono font-bold">
                                            ₹{(Number(it.qty || 1) * Number(it.costPrice || 0)).toLocaleString('en-IN')}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {filteredReturns.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-muted-foreground italic">
                        {searchTerm ? 'No matching customer returns found.' : 'No customer returns recorded yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Hidden Credit Note Voucher for Printing */}
      <div style={{ position: 'absolute', left: '-99999px', top: '-99999px', opacity: 0, pointerEvents: 'none' }} aria-hidden="true">
        {printReturn && (
          <div ref={voucherPrintRef} className="p-8 bg-white text-black font-sans w-[700px] border">
            <div className="border-b-2 border-black pb-4 mb-4 text-center">
              <h1 className="text-2xl font-black uppercase tracking-wider">{settings?.shopName || 'DURGAS'}</h1>
              <p className="text-xs font-semibold">{settings?.tagline || 'EXCLUSIVE GOLD & DIAMOND JEWELLERY'}</p>
              <p className="text-xs">{settings?.address1}, {settings?.address2}</p>
              <p className="text-xs font-mono">Ph: {settings?.phone} | GSTIN: {settings?.gstin || settings?.gstNo}</p>
              <div className="inline-block mt-3 px-4 py-1 bg-black text-white font-bold text-sm uppercase tracking-widest">
                CUSTOMER RETURN VOUCHER / CREDIT NOTE
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs mb-6 border p-3 rounded">
              <div>
                <p className="font-bold text-gray-500 uppercase">Customer Details:</p>
                <p className="text-sm font-black mt-1 uppercase">{printReturn.customerName || printReturn.supplierName || 'Customer'}</p>
                {(printReturn.customerPlace || printReturn.supplierLocation) && (
                  <p className="font-medium">City/Place: {printReturn.customerPlace || printReturn.supplierLocation}</p>
                )}
                {(printReturn.customerMobile || printReturn.supplierNumber) && (
                  <p className="font-mono">Ph: {printReturn.customerMobile || printReturn.supplierNumber}</p>
                )}
                {printReturn.originalBillNo && (
                  <p className="font-mono text-gray-700 mt-0.5">Original Bill #: {printReturn.originalBillNo}</p>
                )}
              </div>
              <div className="text-right">
                <p className="font-bold text-gray-500 uppercase">Credit Note Info:</p>
                <p className="text-sm font-black mt-1 font-mono">{printReturn.returnNo}</p>
                <p className="font-medium">Date: {printReturn.date || (printReturn.createdDate ? printReturn.createdDate.slice(0, 10) : '-')}</p>
                <p className="font-bold uppercase text-primary mt-1">
                  Settlement: {printReturn.paymentMode === 'credit_adjusted' ? 'STORE CREDIT' : (printReturn.paymentMode || 'CASH')}
                </p>
              </div>
            </div>

            <div className="border rounded mb-6">
              {printReturn.items && printReturn.items.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-100 uppercase text-[10px] font-bold border-b">
                    <tr>
                      <th className="p-2 w-8 text-center">#</th>
                      <th className="p-2">Returned Product & Barcode</th>
                      <th className="p-2">Reason</th>
                      <th className="p-2 text-center">Qty</th>
                      <th className="p-2 text-right">MRP / Rate (₹)</th>
                      <th className="p-2 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {printReturn.items.map((it, idx) => (
                      <tr key={idx} className="border-b">
                        <td className="p-2 text-center font-mono text-gray-500">{idx + 1}</td>
                        <td className="p-2">
                          <p className="font-bold">{it.name}</p>
                          {it.barcode && <p className="text-[10px] font-mono text-gray-500">Barcode: {it.barcode}</p>}
                        </td>
                        <td className="p-2 text-gray-600">{it.reason || printReturn.reason || 'Customer Return'}</td>
                        <td className="p-2 text-center font-mono font-bold">{it.qty}</td>
                        <td className="p-2 text-right font-mono">₹{Number(it.costPrice || 0).toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right font-mono font-bold">
                          ₹{(Number(it.qty || 1) * Number(it.costPrice || 0)).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 font-bold border-t-2 border-black">
                      <td colSpan={5} className="p-2.5 text-right uppercase tracking-wider text-[11px]">
                        Total Return / Refund Amount:
                      </td>
                      <td className="p-2.5 text-right font-mono font-black text-sm text-primary">
                        ₹{(Number(printReturn.totalAmount || printReturn.amount) || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-100 uppercase text-[10px] font-bold border-b">
                    <tr>
                      <th className="p-2.5">Description / Reason</th>
                      <th className="p-2.5 text-right">Return Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="p-3">
                        <p className="font-bold">{printReturn.reason || 'Customer Sales Return'}</p>
                        <p className="text-[10px] text-gray-600">
                          Customer: {printReturn.customerName || printReturn.supplierName || 'N/A'}
                        </p>
                      </td>
                      <td className="p-3 text-right font-mono font-black text-base">
                        ₹{(Number(printReturn.totalAmount || printReturn.amount) || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-between items-end pt-8 text-xs border-t border-dashed">
              <div>
                <p className="text-[11px] text-gray-600">Returned items verified and restored into inventory stock.</p>
                <p className="text-[10px] text-gray-500 mt-1">Generated: {new Date().toLocaleString()}</p>
              </div>
              <div className="text-center w-48 border-t border-black pt-2">
                <p className="font-bold uppercase text-[11px]">Authorized Signatory</p>
                <p className="text-[10px] text-gray-600">{settings?.shopName || 'DURGAS'}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PurchaseReturn;
