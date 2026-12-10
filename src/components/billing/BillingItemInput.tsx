import React, { useState, useEffect, useRef } from 'react';
import { Plus, Percent, Calculator, ScanBarcode } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Trie } from '@/lib/trie';
import { Saree } from '@/types';
import { BillReceiptItem, calculateItemAmounts } from '@/lib/billingCalculations';
import { soundFX } from '@/lib/soundEffects';
import { toast } from 'sonner';

interface BillingItemInputProps {
  itemTrie: Trie;
  sarees: Saree[];
  defaultTaxRate?: number;
  onAddItem: (item: BillReceiptItem) => void;
}

export const BillingItemInput: React.FC<BillingItemInputProps> = ({
  itemTrie,
  sarees,
  defaultTaxRate = 5,
  onAddItem,
}) => {
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [taxPercent, setTaxPercent] = useState(String(defaultTaxRate));
  const [isGstIncluded, setIsGstIncluded] = useState(false);

  interface SuggestionItem {
    name: string;
    price: number;
    barcode?: string;
    gstPercent?: number;
    isGstIncluded?: boolean;
  }

  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus barcode/item input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (name.trim().length > 0) {
      const results = itemTrie.searchPrefix(name);
      const barcodeMatches = sarees
        .filter((s) => s.barcode?.toLowerCase().includes(name.toLowerCase()) || s.sareeCode?.toLowerCase().includes(name.toLowerCase()))
        .map((s) => ({
          name: s.name,
          price: s.sellingPrice || s.mrp || 0,
          barcode: s.barcode || s.sareeCode,
          gstPercent: s.gstPercent !== undefined ? s.gstPercent : (s as any).taxPercent ?? defaultTaxRate,
          isGstIncluded: s.isGstIncluded ?? false,
        }));

      // Enrich trie results with inventory product's actual gstPercent and isGstIncluded if found
      const enrichedResults = results.map((r) => {
        const matched = sarees.find((s) => s.name.toLowerCase() === r.name.toLowerCase());
        return {
          name: r.name,
          price: r.price,
          barcode: matched?.barcode || matched?.sareeCode,
          gstPercent: matched?.gstPercent !== undefined ? matched.gstPercent : (matched as any)?.taxPercent ?? defaultTaxRate,
          isGstIncluded: matched?.isGstIncluded ?? false,
        };
      });

      const combined = [...enrichedResults, ...barcodeMatches].slice(0, 6);
      setSuggestions(combined);
      setShowSuggestions(combined.length > 0);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [name, itemTrie, sarees, defaultTaxRate]);

  const selectSuggestion = (sug: SuggestionItem) => {
    setName(sug.name);
    setPrice(String(sug.price));
    if (sug.barcode) setBarcode(sug.barcode);
    if (sug.gstPercent !== undefined) {
      setTaxPercent(String(sug.gstPercent));
    }
    setIsGstIncluded(Boolean(sug.isGstIncluded));
    setShowSuggestions(false);
  };

  const handleBarcodeOrEnter = () => {
    const trimmedInput = name.trim();
    if (!trimmedInput) return;

    // Check if input directly matches a product barcode or product code or name
    const query = trimmedInput.toLowerCase();
    const matched = sarees.find(
      (s) =>
        s.barcode?.trim().toLowerCase() === query ||
        s.sareeCode?.trim().toLowerCase() === query ||
        s.id?.toLowerCase() === query ||
        s.name.trim().toLowerCase() === query
    );

    if (matched) {
      // Direct Barcode Hit! Add product immediately with inventory price and GST%
      const itemPrice = matched.sellingPrice || matched.mrp || 0;
      const itemQty = Math.max(1, Number(qty) || 1);
      const discPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
      // Read GST from product inventory
      const productGst = matched.gstPercent !== undefined
        ? matched.gstPercent
        : ((matched as any).taxPercent !== undefined ? (matched as any).taxPercent : defaultTaxRate);
      const taxPct = Math.max(0, Number(productGst));
      const itemGstIncluded = Boolean(matched.isGstIncluded);

      const calc = calculateItemAmounts({
        qty: itemQty,
        sellingPrice: itemPrice,
        discountPercent: discPct,
        taxPercent: taxPct,
        isGstIncluded: itemGstIncluded,
        name: matched.name,
      });

      onAddItem({
        id: matched.id || Date.now().toString(),
        name: matched.name,
        barcode: matched.barcode || matched.sareeCode,
        qty: itemQty,
        sellingPrice: itemPrice,
        originalPrice: calc.originalPrice,
        isGstIncluded: itemGstIncluded,
        discountPercent: discPct,
        discountAmount: calc.discountAmount,
        taxPercent: taxPct,
        taxAmount: calc.taxAmount,
        total: calc.total,
      });

      soundFX.playScanSuccess();
      toast.success(
        `Scanned: ${matched.name} (₹${itemPrice.toLocaleString('en-IN')}${itemGstIncluded ? ' [GST Incl]' : ''}, GST: ${taxPct}%)`
      );

      setName('');
      setBarcode('');
      setPrice('');
      setQty('1');
      setDiscountPercent('0');
      setTaxPercent(String(defaultTaxRate));
      setIsGstIncluded(false);
      setShowSuggestions(false);
      inputRef.current?.focus();
      return;
    }

    // If manual price is provided, add item
    if (price && !isNaN(Number(price))) {
      handleAdd();
      return;
    }

    // If price is missing and it looks like a scanned barcode that wasn't found in inventory
    soundFX.playScanError();
    toast.error(`Item with barcode "${trimmedInput}" not found in inventory. Please enter product rate manually.`);
    setBarcode(trimmedInput);
  };

  const handleAdd = () => {
    if (!name.trim() || !price || isNaN(Number(price))) {
      toast.error('Please enter a valid item name and price.');
      return;
    }

    const itemPrice = Number(price);
    const itemQty = Math.max(1, Number(qty) || 1);
    const discPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));

    // Look up if this item matches a known inventory product to fetch inventory GST%
    const query = name.trim().toLowerCase();
    const barcodeQuery = barcode.trim().toLowerCase();
    const matched = sarees.find(
      (s) =>
        (barcodeQuery && s.barcode?.trim().toLowerCase() === barcodeQuery) ||
        (barcodeQuery && s.sareeCode?.trim().toLowerCase() === barcodeQuery) ||
        s.name.trim().toLowerCase() === query
    );

    const inventoryGst = matched?.gstPercent !== undefined ? matched.gstPercent : (matched as any)?.taxPercent;
    const finalTaxPercent = (taxPercent !== '' && !isNaN(Number(taxPercent)))
      ? Number(taxPercent)
      : (inventoryGst !== undefined ? inventoryGst : defaultTaxRate);

    const taxPct = Math.max(0, finalTaxPercent);
    const itemGstIncluded = Boolean(matched?.isGstIncluded ?? isGstIncluded);

    const calc = calculateItemAmounts({
      qty: itemQty,
      sellingPrice: itemPrice,
      discountPercent: discPct,
      taxPercent: taxPct,
      isGstIncluded: itemGstIncluded,
      name: name.trim(),
    });

    onAddItem({
      id: matched?.id || Date.now().toString(),
      name: name.trim(),
      barcode: barcode.trim() || matched?.barcode || matched?.sareeCode || undefined,
      qty: itemQty,
      sellingPrice: itemPrice,
      originalPrice: calc.originalPrice,
      isGstIncluded: itemGstIncluded,
      discountPercent: discPct,
      discountAmount: calc.discountAmount,
      taxPercent: taxPct,
      taxAmount: calc.taxAmount,
      total: calc.total,
    });

    soundFX.playScanSuccess();
    setName('');
    setBarcode('');
    setPrice('');
    setQty('1');
    setDiscountPercent('0');
    setTaxPercent(String(defaultTaxRate));
    setIsGstIncluded(false);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <Card className="shadow-xs">
      <CardHeader className="py-2.5 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
        <CardTitle className="text-xs font-semibold flex items-center gap-2">
          <ScanBarcode className="h-3.5 w-3.5 text-primary" />
          Direct Barcode Scanner & Item Entry
        </CardTitle>
        <span className="text-[10px] text-muted-foreground">Compatible: Code 128, EAN-13, UPC, Code 39, QR</span>
      </CardHeader>
      <CardContent className="p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
              <span>Scan Barcode or Type Name</span>
            </Label>
            <Input
              ref={inputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleBarcodeOrEnter())}
              placeholder="Scan barcode or type item name..."
              className="h-8 text-xs mt-1 font-medium"
            />
            {showSuggestions && (
              <div className="absolute z-20 top-full left-0 w-full bg-popover border rounded-md shadow-lg mt-1 max-h-48 overflow-y-auto">
                {suggestions.map((sug, idx) => (
                  <div
                    key={idx}
                    onClick={() => selectSuggestion(sug)}
                    className="px-3 py-1.5 text-xs hover:bg-muted cursor-pointer flex justify-between items-center border-b last:border-0"
                  >
                    <div>
                      <span className="font-medium">{sug.name}</span>
                      {sug.barcode && <span className="block text-[10px] text-muted-foreground font-mono">{sug.barcode}</span>}
                    </div>
                    <span className="font-bold text-primary">₹{sug.price}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sm:col-span-3">
            <Label className="text-[11px] text-muted-foreground">Rate (₹)</Label>
            <Input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              className="h-8 text-xs mt-1 font-semibold"
            />
          </div>

          <div className="sm:col-span-3">
            <Label className="text-[11px] text-muted-foreground">Qty</Label>
            <Input
              type="number"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              min="1"
              className="h-8 text-xs mt-1 font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1 border-t">
          <div className="sm:col-span-3">
            <Label className="text-[11px] flex items-center gap-1 text-muted-foreground">
              <Percent className="h-3 w-3 text-amber-600" />
              Item Discount (%)
            </Label>
            <Input
              type="number"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              placeholder="0"
              min="0"
              max="100"
              className="h-8 text-xs mt-1"
            />
          </div>

          <div className="sm:col-span-3">
            <Label className="text-[11px] flex items-center gap-1 text-muted-foreground">
              <Calculator className="h-3 w-3 text-sky-600" />
              Item GST (%)
            </Label>
            <Input
              type="number"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              placeholder="5"
              className="h-8 text-xs mt-1"
            />
          </div>

          <div className="sm:col-span-3">
            <Label className="text-[11px] text-muted-foreground">GST In Price?</Label>
            <button
              type="button"
              onClick={() => setIsGstIncluded(!isGstIncluded)}
              className={`h-8 w-full mt-1 px-2 text-xs rounded border transition-colors flex items-center justify-center font-medium ${
                isGstIncluded
                  ? 'bg-primary/10 border-primary text-primary font-bold'
                  : 'bg-background hover:bg-muted text-muted-foreground border-border'
              }`}
            >
              {isGstIncluded ? '✓ Included' : '+ Extra'}
            </button>
          </div>

          <div className="sm:col-span-3 flex items-end">
            <Button type="button" onClick={handleAdd} className="w-full h-8 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
