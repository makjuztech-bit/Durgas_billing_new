import React, { forwardRef } from 'react';
import { Phone, MapPin, ShieldCheck, Award } from 'lucide-react';
import { DEFAULT_LOGO } from '@/assets/defaultLogo';
import { BillReceiptItem, calculateItemAmounts } from '@/lib/billingCalculations';

export type { BillReceiptItem };

export interface BillReceiptProps {
  paperType: 'thermal' | 'a4';
  billNo?: string;
  customerName?: string;
  customerMobile?: string;
  customerPlace?: string;
  items: BillReceiptItem[];
  subTotal: number;
  discountPercent?: number;
  discountAmount?: number;
  taxPercent?: number;
  taxAmount?: number;
  roundOff?: number;
  grandTotal: number;
  date?: string;
  time?: string;
  paymentMethod?: string;
  billType?: string;
  termsAndConditions?: string;
  settings?: {
    shopName?: string;
    shopNameTamil?: string;
    tagline?: string;
    slogan?: string;
    since?: string;
    address1?: string;
    address2?: string;
    addressTamil?: string;
    phone?: string;
    phoneLandline?: string;
    phoneMobile1?: string;
    phoneMobile2?: string;
    email?: string;
    gstNo?: string;
    gstin?: string;
    logoUrl?: string;
    terms?: string;
    termsConditions?: string;
  };
}

export const BillReceipt = forwardRef<HTMLDivElement, BillReceiptProps>((props, ref) => {
  const {
    paperType,
    billNo = 'DRAFT',
    customerName,
    customerMobile,
    customerPlace,
    items = [],
    subTotal = 0,
    discountAmount = 0,
    taxAmount = 0,
    roundOff = 0,
    grandTotal = 0,
    date = new Date().toLocaleDateString('en-IN'),
    time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    paymentMethod = 'CASH',
    billType = 'TAX INVOICE',
    termsAndConditions,
    settings,
  } = props;

  const shopNameTamil = settings?.shopNameTamil || 'துர்காஸ்';
  const shopName = settings?.shopName || 'DURGAS';
  const tagline = settings?.tagline || 'EXCLUSIVE GOLD & DIAMOND JEWELLERY';
  const slogan = settings?.slogan || 'மக்களின் வருகையே எங்களின் வளர்ச்சி | FOR ALL AGES';
  const since = settings?.since || 'SINCE 2026';
  const addressTamil = settings?.addressTamil || 'நெ. 1A, திருக்கச்சநம்பி தெரு, (அண்ணா தியேட்டர் அருகில் - எதிர் தெருவில்), காஞ்சிபுரம் - 631 501.';
  const address = settings?.address1
    ? (settings.address2 ? `${settings.address1}, ${settings.address2}` : settings.address1)
    : 'No. 1A, Thirukatchi Nambi Street, Near Anna Theatre - Opposite Street, Kanchipuram - 631 501';
  const phone = settings?.phone || '044 46621728, 89251 55521, 89251 55526';
  const email = settings?.email || 'durgaspos@gmail.com';
  const gstNo = settings?.gstNo || settings?.gstin || '33BWZPN2210D1ZO';

  // Reliable logo source: use base64 data URL which works in ALL environments
  // (web, Electron file://, print preview, offline). Only use settings.logoUrl
  // if it's a user-uploaded base64 image (not a file path).
  const isCustomLogo = settings?.logoUrl
    && settings.logoUrl !== '/durgas-logo.jpeg'
    && settings.logoUrl !== './durgas-logo.jpeg'
    && settings.logoUrl !== DEFAULT_LOGO
    && !settings.logoUrl.startsWith('/')  // reject any relative/absolute file paths
    && !settings.logoUrl.startsWith('.');
  const logoSrc = isCustomLogo ? settings.logoUrl : DEFAULT_LOGO;

  // Total Quantity calculation
  const totalQty = items.reduce((sum, item) => sum + (item.qty || 0), 0);

  // Dynamic changeable Terms & Conditions
  const rawTerms = termsAndConditions || settings?.termsConditions || settings?.terms;
  const termsList: string[] = rawTerms
    ? rawTerms
        .split('\n')
        .map((t) => t.trim().replace(/^(\d+[\.\)]\s*|-\s*|\*\s*)/, ''))
        .filter(Boolean)
    : [
        'Gold purity & authenticity guaranteed with 916 Hallmark standards.',
        'Goods once sold can only be exchanged within 7 days with original receipt.',
        'No cash refunds will be provided under any circumstances.',
        'Altered, broken, or customized ornaments are not eligible for standard exchange.',
      ];

  return (
    <div ref={ref} className="print-container flex justify-center w-full">
      {paperType === 'thermal' ? (
        /* -------------------------------------------------------------------------- */
        /* OPTIMIZED SINGLE THERMAL RECEIPT (80mm)                                    */
        /* -------------------------------------------------------------------------- */
        <div className="w-full flex justify-center p-1 sm:p-2">
          <div
            className="print-thermal-receipt bg-white p-3 shadow-md border border-gray-300 rounded-sm w-full max-w-[300px] font-mono text-[11px] text-black leading-tight select-none print:shadow-none print:border-none print:p-0 print:w-full print:m-0"
            style={{ fontFamily: "'Courier New', 'Noto Sans Tamil', 'Latha', Courier, monospace" }}
          >
            {/* Store Brand Header */}
            <div className="text-center space-y-1 mb-2 border-b-2 border-dashed border-black pb-2 flex flex-col items-center">
              <img
                src={logoSrc}
                alt="Logo"
                className="h-12 w-12 object-contain grayscale contrast-125 mx-auto mb-1"
              />
              <h1 className="text-sm font-bold text-black break-words leading-tight font-tamil">
                {shopNameTamil}
              </h1>
              <h2 className="text-base font-black uppercase tracking-wider text-black break-words leading-tight">
                {shopName}
              </h2>
              {tagline && (
                <p className="text-[10px] font-bold uppercase tracking-wider text-black">
                  {tagline}
                </p>
              )}
              {slogan && (
                <p className="text-[9px] font-bold text-black leading-tight">
                  {slogan}
                </p>
              )}
              
              <div className="text-center w-full font-black uppercase py-0.5 border-y border-dashed border-black my-1 text-[10px] text-black">
                {billType}
              </div>

              {/* Address */}
              <div className="text-[10px] text-black pt-0.5 space-y-0.5 leading-snug">
                <p className="break-words font-bold text-black font-tamil">{addressTamil}</p>
                <p className="text-[10px] font-bold text-black break-words">{address}</p>
              </div>
              <p className="text-[10px] font-black tracking-tight text-black pt-0.5">
                Ph: {phone}
              </p>
              {email && (
                <p className="text-[10px] font-mono font-bold text-black break-all">
                  Email: {email}
                </p>
              )}
              {gstNo && (
                <p className="text-[10px] font-black text-black pt-0.5 tracking-wider">
                  GSTIN: {gstNo}
                </p>
              )}
            </div>

            {/* Bill Metadata Grid */}
            <div className="text-[10px] text-black mb-2 pb-1.5 border-b border-dashed border-black space-y-0.5">
              <div className="flex justify-between items-center">
                <span className="truncate mr-2 font-bold">Bill No: <strong className="font-black">{billNo}</strong></span>
                <span className="whitespace-nowrap font-bold">Mode: <strong className="font-black uppercase">{paymentMethod}</strong></span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold">
                <span>Date: {date}</span>
                <span>Time: {time}</span>
              </div>
            </div>

            {/* Customer Information (if present) */}
            {(customerName || customerMobile || customerPlace) && (
              <div className="mb-2 border-b border-dashed border-black pb-1.5 text-[10px] text-black space-y-0.5 font-bold">
                {customerName && <p className="break-words">Cust: <strong className="font-black uppercase text-black">{customerName}</strong></p>}
                {customerMobile && <p className="whitespace-nowrap font-mono font-bold">Mob : {customerMobile}</p>}
                {customerPlace && <p className="break-words font-bold">Loc : {customerPlace}</p>}
              </div>
            )}

            {/* Itemized Table */}
            <table className="w-full text-left mb-2 text-[10px] text-black">
              <thead>
                <tr className="border-b-2 border-black font-black uppercase text-[10px] text-black">
                  <th className="py-1 w-[40%] text-left">Item</th>
                  <th className="py-1 w-[20%] text-right">Rate</th>
                  <th className="py-1 w-[15%] text-center">Qty</th>
                  <th className="py-1 w-[25%] text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300">
                {items.map((item, idx) => {
                  const calc = calculateItemAmounts(item);
                  const displayRate = item.originalPrice !== undefined ? item.originalPrice : calc.originalPrice;
                  const itemNet = item.total ?? calc.total;

                  return (
                    <tr key={idx} className="print-break-inside-avoid">
                      <td className="py-1 text-left leading-snug break-words">
                        <span className="font-bold text-black">{item.name}</span>
                        {item.barcode && (
                          <span className="block text-[9px] text-black font-bold font-mono">[{item.barcode}]</span>
                        )}
                        {item.isGstIncluded && (
                          <span className="block text-[8px] text-black font-semibold">(GST Incl)</span>
                        )}
                      </td>
                      <td className="py-1 text-right align-top tabular-nums font-bold text-black">{displayRate.toFixed(2)}</td>
                      <td className="py-1 text-center align-top tabular-nums font-bold text-black">{item.qty}</td>
                      <td className="py-1 text-right align-top font-black tabular-nums whitespace-nowrap text-black">{itemNet.toFixed(0)}</td>
                    </tr>
                  );
                })}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-3 text-center text-black font-bold italic">No items added</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Summary Breakdown */}
            <div className="border-t-2 border-dashed border-black pt-1.5 space-y-1 text-[10.5px] font-bold text-black print-break-inside-avoid">
              <div className="flex justify-between items-center">
                <span>Subtotal</span>
                <span className="tabular-nums font-mono font-bold">₹{subTotal.toFixed(2)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between items-center text-black">
                  <span>Discounts</span>
                  <span className="tabular-nums font-mono font-bold">-₹{discountAmount.toFixed(2)}</span>
                </div>
              )}

              {taxAmount > 0 && (
                <div className="flex justify-between items-center text-black">
                  <span>GST Total</span>
                  <span className="tabular-nums font-mono font-bold">+₹{taxAmount.toFixed(2)}</span>
                </div>
              )}

              {roundOff !== 0 && (
                <div className="flex justify-between items-center text-black text-[10px]">
                  <span>Round-off</span>
                  <span className="tabular-nums font-mono font-bold">{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
                </div>
              )}

              {/* NET GRAND TOTAL */}
              <div className="flex justify-between items-center font-black text-sm pt-1 mt-1 border-t-2 border-b-2 border-black py-1 text-black uppercase">
                <span>NET TOTAL</span>
                <span className="tabular-nums font-mono text-base font-black">
                  ₹{Number.isInteger(grandTotal) ? grandTotal.toLocaleString('en-IN') : grandTotal.toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between items-center text-[10px] font-bold text-black pt-0.5">
                <span>Items: {items.length}</span>
                <span>Total Qty: {totalQty}</span>
              </div>
            </div>

            {/* Footer & Store Policy */}
            <div className="mt-3 text-center text-[10px] space-y-0.5 border-t border-dashed border-black pt-2 text-black print-break-inside-avoid">
              <p className="font-black uppercase text-[10.5px] text-black">Thank You! Visit Again</p>
              {termsList.map((term, i) => (
                <p key={i} className="text-[9.5px] font-bold text-black leading-tight">
                  {term}
                </p>
              ))}
              <p className="italic font-bold text-[10px] text-black pt-0.5">-- {shopName} --</p>
            </div>
          </div>
        </div>
      ) : (
        /* -------------------------------------------------------------------------- */
        /* OPTIMIZED SINGLE A4 PROFESSIONAL TAX INVOICE FORMAT                        */
        /* -------------------------------------------------------------------------- */
        <div
          className="print-a4-invoice bg-white w-[794px] min-h-[1123px] p-8 border border-gray-300 rounded-lg shadow-xl text-gray-950 font-sans flex flex-col justify-between print:shadow-none print:border-none print:w-full print:max-w-none print:p-0 print:min-h-0 select-none box-border shrink-0"
          style={{ width: '794px', minHeight: '1123px' }}
        >
          {/* TOP / BODY SECTION: Banner Header, Customer Info, Items Table */}
          <div className="flex-1 flex flex-col">
            {/* Top Banner Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start pb-4 border-b-2 border-primary mb-4 gap-4">
              <div className="flex items-start gap-4 min-w-0 max-w-full sm:max-w-[72%] text-left">
                <img
                  src={logoSrc}
                  alt={shopName}
                  className="h-20 w-20 object-contain rounded-lg shrink-0 border border-amber-200/50 p-1 bg-white shadow-2xs"
                />
                <div className="space-y-1 min-w-0">
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-gray-950 leading-tight font-tamil">
                      {shopNameTamil}
                    </h2>
                    <h1 className="font-display text-3xl font-black tracking-tight text-primary uppercase leading-tight">
                      {shopName}
                    </h1>
                    {tagline && (
                      <p className="text-xs font-black text-amber-800 uppercase tracking-wide">
                        {tagline}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-gray-950 space-y-0.5 pt-1">
                    <p className="text-sm leading-snug font-bold text-gray-950 break-words font-tamil">
                      {addressTamil}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-gray-950 break-words mt-1">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      <span className="break-words">{address}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-gray-950 pt-1">
                      <span className="flex items-center gap-1">
                        <Phone className="h-4 w-4 text-primary shrink-0" />
                        <strong className="font-bold text-gray-950">Ph:</strong> {phone}
                      </span>
                      {email && (
                        <span className="text-sm font-bold text-gray-950">
                          <strong className="font-bold text-gray-950">Email:</strong> {email}
                        </span>
                      )}
                    </div>
                    {gstNo && (
                      <p className="text-sm font-bold text-gray-950 pt-1">
                        GSTIN: <span className="font-mono font-black text-primary">{gstNo}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="w-full sm:w-auto text-left sm:text-right space-y-1 border-t sm:border-t-0 pt-2 sm:pt-0">
                <div className="inline-block bg-primary text-white font-extrabold px-4 py-1.5 rounded text-sm tracking-wider uppercase mb-2">
                  {billType}
                </div>
                <p className="text-sm font-bold text-gray-950">Invoice #: <span className="font-mono text-primary font-black">{billNo}</span></p>
                <p className="text-xs font-bold text-gray-950">Date: <span className="font-bold text-gray-950">{date}</span></p>
                <p className="text-xs font-bold text-gray-950">Time: <span className="font-bold text-gray-950">{time}</span></p>
                <p className="text-xs font-bold text-gray-950">Payment: <span className="font-black text-green-800 uppercase">{paymentMethod}</span></p>
              </div>
            </div>

            {/* Customer Billed To Section */}
            <div className="bg-slate-50 border border-gray-300 rounded-lg p-3.5 mb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 print-break-inside-avoid">
              <div className="min-w-0">
                <span className="text-[10.5px] font-extrabold text-gray-950 uppercase tracking-wider block">Billed To Customer</span>
                <h3 className="text-sm sm:text-base font-extrabold text-gray-950 capitalize mt-0.5 truncate">
                  {customerName || 'Walk-in Customer'}
                </h3>
                {customerPlace && <p className="text-xs font-bold text-gray-950 break-words">{customerPlace}</p>}
              </div>
              {customerMobile && (
                <div className="sm:text-right min-w-0">
                  <span className="text-[10.5px] font-extrabold text-gray-950 uppercase tracking-wider block">Contact Mobile</span>
                  <p className="text-sm font-extrabold text-gray-950 font-mono mt-0.5 whitespace-nowrap">{customerMobile}</p>
                </div>
              )}
            </div>

            {/* Itemized Invoice Table */}
            <div className="w-full overflow-x-auto rounded-lg border border-gray-300 mb-5">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[560px]">
                <thead>
                  <tr className="bg-primary text-white uppercase text-[11px] tracking-wider font-bold">
                    <th className="p-2.5 text-center w-[5%]">#</th>
                    <th className="p-2.5 text-left w-[14%] whitespace-nowrap">Rate (₹)</th>
                    <th className="p-2.5 w-[30%]">Item Description</th>
                    <th className="p-2.5 text-center w-[8%]">Qty</th>
                    <th className="p-2.5 text-right w-[9%] whitespace-nowrap">Disc %</th>
                    <th className="p-2.5 text-right w-[9%] whitespace-nowrap">GST %</th>
                    <th className="p-2.5 text-right w-[15%] whitespace-nowrap">Total (₹)</th>
                    <th className="p-2.5 text-right w-[10%]">Barcode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-300">
                  {items.map((item, index) => {
                    const calc = calculateItemAmounts(item);
                    const displayRate = item.originalPrice !== undefined ? item.originalPrice : calc.originalPrice;
                    const itemNet = item.total ?? calc.total;

                    return (
                      <tr key={index} className={`print-break-inside-avoid ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/80'}`}>
                        <td className="p-2.5 text-center text-xs font-mono font-bold text-gray-950">{index + 1}</td>
                        <td className="p-2.5 text-left font-mono font-bold text-gray-950 tabular-nums whitespace-nowrap">
                          ₹{displayRate.toFixed(2)}
                          {item.isGstIncluded && (
                            <span className="block text-[9px] text-muted-foreground font-normal">(Incl.)</span>
                          )}
                        </td>
                        <td className="p-2.5 font-bold text-gray-950 capitalize break-words">
                          {item.name}
                        </td>
                        <td className="p-2.5 text-center font-mono font-bold text-gray-950 tabular-nums">{item.qty}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-gray-950 tabular-nums whitespace-nowrap">{item.discountPercent || 0}%</td>
                        <td className="p-2.5 text-right font-mono font-bold text-gray-950 tabular-nums whitespace-nowrap">{item.taxPercent || 0}%</td>
                        <td className="p-2.5 text-right font-mono font-black text-primary tabular-nums whitespace-nowrap">₹{itemNet.toFixed(2)}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-gray-950 text-[11px] break-all">{item.barcode || '-'}</td>
                      </tr>
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-gray-950 font-bold italic">No items added to this invoice.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* BOTTOM SECTION: Pinned to bottom of the A4 sheet */}
          <div className="mt-auto pt-4 space-y-4">
            {/* Summary Totals & Terms Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start print-break-inside-avoid">
              {/* Terms & Conditions */}
              <div className="border border-gray-300 rounded-lg p-3 bg-slate-50/90 space-y-1.5 text-xs text-gray-950">
                <div className="flex items-center gap-1.5 font-black text-gray-950 uppercase text-[11px] tracking-wider">
                  <ShieldCheck className="h-4 w-4 text-primary shrink-0" /> Store Terms & Exchange Policy
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-gray-950 font-bold">
                  {termsList.map((term, i) => (
                    <li key={i}>{term}</li>
                  ))}
                </ol>
              </div>

              {/* Totals Breakdown */}
              <div className="border border-gray-300 rounded-lg p-3.5 bg-white space-y-1.5 text-xs shadow-xs">
                <div className="flex justify-between items-center font-bold text-gray-950">
                  <span>Subtotal ({items.length} items, {totalQty} qty)</span>
                  <span className="font-mono font-black text-gray-950 tabular-nums whitespace-nowrap">₹{subTotal.toFixed(2)}</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-amber-900 font-bold">
                    <span>Total Item Discounts</span>
                    <span className="font-mono font-black tabular-nums whitespace-nowrap">-₹{discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {taxAmount > 0 && (
                  <>
                    <div className="flex justify-between items-center text-sky-900 font-bold">
                      <span>CGST</span>
                      <span className="font-mono font-black tabular-nums whitespace-nowrap">₹{(taxAmount / 2).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sky-900 font-bold">
                      <span>SGST</span>
                      <span className="font-mono font-black tabular-nums whitespace-nowrap">₹{(taxAmount / 2).toFixed(2)}</span>
                    </div>
                  </>
                )}

                {roundOff !== 0 && (
                  <div className="flex justify-between items-center text-gray-950 font-bold text-xs">
                    <span>Round-off</span>
                    <span className="font-mono font-bold tabular-nums whitespace-nowrap">{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
                  </div>
                )}

                <div className="flex justify-between items-center font-black text-sm sm:text-base pt-2 border-t-2 border-primary text-primary mt-1">
                  <span>NET GRAND TOTAL</span>
                  <span className="font-mono text-base sm:text-lg text-primary font-black tabular-nums whitespace-nowrap">
                    ₹{Number.isInteger(grandTotal) ? grandTotal.toLocaleString('en-IN') : grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Signatures & Footer */}
            <div className="flex justify-between items-end pt-4 border-t border-dashed border-gray-400 text-xs text-gray-950 print-break-inside-avoid gap-4">
              <div className="min-w-0">
                <p className="font-extrabold text-gray-950 truncate">Thank you for shopping at {shopName}!</p>
                <p className="text-[11px] font-bold text-gray-950">Visit again for exclusive jewellery collections.</p>
              </div>

              <div className="text-center pt-6 border-t-2 border-gray-600 w-40 sm:w-48 shrink-0">
                <p className="font-black text-gray-950 text-[10.5px] uppercase whitespace-nowrap">Authorized Signatory</p>
                <p className="text-[10px] font-bold text-gray-950 truncate">{shopName}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

BillReceipt.displayName = 'BillReceipt';
