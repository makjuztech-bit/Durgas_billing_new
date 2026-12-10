import React, { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'sonner';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BillReceipt } from '@/components/billing/BillReceipt';
import { BillingCustomerForm } from '@/components/billing/BillingCustomerForm';
import { BillingItemInput } from '@/components/billing/BillingItemInput';
import { BillingItemsTable } from '@/components/billing/BillingItemsTable';
import { BillingSummaryCard } from '@/components/billing/BillingSummaryCard';
import { BillingPreviewCard } from '@/components/billing/BillingPreviewCard';
import { useBillingState } from '@/components/billing/useBillingState';
import { BillingHeader } from '@/components/billing/BillingHeader';

const Billing: React.FC = () => {
  const {
    billNo, setBillNo,
    billDate, setBillDate,
    billTime, setBillTime,
    billType, setBillType,
    enableRoundOff, setEnableRoundOff,
    termsAndConditions, setTermsAndConditions,
    customerName, setCustomerName,
    customerMobile, setCustomerMobile,
    customerPlace, setCustomerPlace,
    paymentMethod, setPaymentMethod,
    items, setItems,
    paperType, setPaperType,
    calculations,
    isLoadingInvoiceNo, refreshInvoiceNumber,
    handleUpdateItem, handleRemoveItem, handleAddItem,
    handleClearForm, handleSaveBill, handleSaveAndWhatsApp, handleHoldBill,
    editingBillId, cancelEditBill,
    settings, sarees, itemTrie
  } = useBillingState();

  const invoiceRef = useRef<HTMLDivElement>(null);

  const getPageStyle = () => {
    if (paperType === 'thermal') {
      return `
        @page { size: 80mm auto; margin: 0; }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: 80mm !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact;
          }
          .print-thermal-receipt {
            margin: 0 !important;
            width: 76mm !important;
            max-width: 76mm !important;
            color: #000000 !important;
            font-weight: 600 !important;
          }
          .print-thermal-receipt,
          .print-thermal-receipt * {
            color: #000000 !important;
            border-color: #000000 !important;
          }
        }
      `;
    }
    return `
      @page { size: A4 portrait; margin: 5mm; }
      @media print {
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          color: #030712 !important;
          -webkit-print-color-adjust: exact;
        }
        .print-a4-invoice .text-gray-500,
        .print-a4-invoice .text-gray-600 {
          color: #1f2937 !important;
        }
      }
    `;
  };

  const handlePrint = useReactToPrint({
    contentRef: invoiceRef,
    documentTitle: `Durgas_Invoice_${billNo.replace(/\s+/g, '_')}`,
    pageStyle: getPageStyle(),
    onAfterPrint: () => toast.success('Print job completed'),
  });

  return (
    <div className="space-y-6">
      <BillingHeader
        itemCount={items.length}
        paperType={paperType}
        onPaperTypeChange={setPaperType}
        onClearForm={handleClearForm}
        onHoldBill={handleHoldBill}
      />

      {editingBillId && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-200 gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <Pencil className="h-4 w-4 text-amber-600 shrink-0 animate-pulse" />
            <span>
              Editing Cloud Invoice <span className="font-mono font-bold text-amber-700 dark:text-amber-300">{billNo}</span>: You are currently updating an existing bill. All changes will be saved directly to the cloud.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs shrink-0 border-amber-500/40 hover:bg-amber-500/20"
            onClick={cancelEditBill}
          >
            Cancel Edit / New Bill
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <BillingCustomerForm
            billNo={billNo}
            onBillNoChange={setBillNo}
            onRefreshBillNo={refreshInvoiceNumber}
            isLoadingInvoiceNo={isLoadingInvoiceNo}
            billDate={billDate}
            onBillDateChange={setBillDate}
            billTime={billTime}
            onBillTimeChange={setBillTime}
            billType={billType}
            onBillTypeChange={setBillType}
            termsAndConditions={termsAndConditions}
            onTermsAndConditionsChange={setTermsAndConditions}
            customerName={customerName}
            customerMobile={customerMobile}
            customerPlace={customerPlace}
            onCustomerNameChange={setCustomerName}
            onCustomerMobileChange={setCustomerMobile}
            onCustomerPlaceChange={setCustomerPlace}
          />

          <BillingItemInput
            itemTrie={itemTrie}
            sarees={sarees}
            defaultTaxRate={settings?.taxRate || 5}
            onAddItem={handleAddItem}
          />

          <BillingItemsTable
            items={calculations.items}
            onUpdateItem={handleUpdateItem}
            onRemoveItem={handleRemoveItem}
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <BillingSummaryCard
            itemCount={items.length}
            totalQty={items.reduce((s, i) => s + i.qty, 0)}
            subTotal={calculations.subTotal}
            totalDiscountAmount={calculations.totalDiscountAmount}
            totalTaxAmount={calculations.totalTaxAmount}
            roundOff={calculations.roundOff}
            grandTotal={calculations.grandTotal}
            enableRoundOff={enableRoundOff}
            onEnableRoundOffChange={setEnableRoundOff}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            onSaveBill={(print) => handleSaveBill(print, handlePrint)}
            onSaveAndWhatsApp={handleSaveAndWhatsApp}
            disabled={items.length === 0}
          />

          <BillingPreviewCard
            paperType={paperType}
            items={calculations.items}
            billNo={billNo}
            date={billDate}
            time={billTime}
            billType={billType}
            termsAndConditions={termsAndConditions}
            customerName={customerName}
            customerMobile={customerMobile}
            customerPlace={customerPlace}
            subTotal={calculations.subTotal}
            totalDiscountAmount={calculations.totalDiscountAmount}
            totalTaxAmount={calculations.totalTaxAmount}
            roundOff={calculations.roundOff}
            grandTotal={calculations.grandTotal}
            paymentMethod={paymentMethod}
            settings={settings}
            onPrint={handlePrint}
          />
        </div>
      </div>

      {/* Off-screen container for react-to-print */}
      <div style={{ position: 'absolute', left: '-99999px', top: '-99999px', opacity: 0, pointerEvents: 'none' }} aria-hidden="true">
        <BillReceipt
          ref={invoiceRef}
          paperType={paperType}
          billNo={billNo}
          date={billDate}
          time={billTime}
          billType={billType}
          termsAndConditions={termsAndConditions}
          customerName={customerName}
          customerMobile={customerMobile}
          customerPlace={customerPlace}
          items={calculations.items}
          subTotal={calculations.subTotal}
          discountAmount={calculations.totalDiscountAmount}
          taxAmount={calculations.totalTaxAmount}
          roundOff={calculations.roundOff}
          grandTotal={calculations.grandTotal}
          paymentMethod={paymentMethod}
          settings={settings}
        />
      </div>
    </div>
  );
};

export default Billing;
