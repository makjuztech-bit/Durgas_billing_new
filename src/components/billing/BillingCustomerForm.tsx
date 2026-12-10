import React, { useState } from 'react';
import { User, FileText, RotateCcw, Calendar, Clock, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface BillingCustomerFormProps {
  billNo: string;
  onBillNoChange: (val: string) => void;
  onRefreshBillNo?: () => void;
  isLoadingInvoiceNo?: boolean;
  billDate: string;
  onBillDateChange: (val: string) => void;
  billTime: string;
  onBillTimeChange: (val: string) => void;
  billType: string;
  onBillTypeChange: (val: string) => void;
  termsAndConditions: string;
  onTermsAndConditionsChange: (val: string) => void;
  customerName: string;
  customerMobile: string;
  customerPlace: string;
  onCustomerNameChange: (val: string) => void;
  onCustomerMobileChange: (val: string) => void;
  onCustomerPlaceChange: (val: string) => void;
}

export const BillingCustomerForm: React.FC<BillingCustomerFormProps> = ({
  billNo,
  onBillNoChange,
  onRefreshBillNo,
  isLoadingInvoiceNo,
  billDate,
  onBillDateChange,
  billTime,
  onBillTimeChange,
  billType,
  onBillTypeChange,
  termsAndConditions,
  onTermsAndConditionsChange,
  customerName,
  customerMobile,
  customerPlace,
  onCustomerNameChange,
  onCustomerMobileChange,
  onCustomerPlaceChange,
}) => {
  const [showTermsEditor, setShowTermsEditor] = useState(false);

  return (
    <Card className="shadow-xs">
      <CardHeader className="py-2.5 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
        <CardTitle className="text-xs font-semibold flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-primary" />
          Invoice & Customer Details (Fully Editable)
        </CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowTermsEditor((prev) => !prev)}
          className="h-6 text-[11px] gap-1 text-primary hover:text-primary/80 px-2 font-medium"
        >
          <ShieldCheck className="h-3 w-3" />
          {showTermsEditor ? 'Hide Terms' : 'Edit Terms & Conditions'}
          {showTermsEditor ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </Button>
      </CardHeader>

      <CardContent className="p-3.5 space-y-3">
        {/* Invoice Metadata Row: Bill No, Date, Time, Type */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/10 p-2.5 rounded-md border border-border/60">
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold text-primary">Invoice Number</Label>
              {onRefreshBillNo && (
                <button
                  type="button"
                  onClick={onRefreshBillNo}
                  disabled={isLoadingInvoiceNo}
                  title="Check last bill in DB & refresh sequential invoice number"
                  className="text-[10px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-0.5"
                >
                  <RotateCcw className={`h-2.5 w-2.5 ${isLoadingInvoiceNo ? 'animate-spin' : ''}`} />
                  Sync
                </button>
              )}
            </div>
            <Input
              value={billNo}
              onChange={(e) => onBillNoChange(e.target.value)}
              placeholder="DJ - 0001"
              className="h-8 text-xs mt-1 font-mono font-bold border-primary/40 focus:border-primary"
            />
          </div>

          <div>
            <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3 text-muted-foreground" />
              Bill Date
            </Label>
            <Input
              type="date"
              value={billDate}
              onChange={(e) => onBillDateChange(e.target.value)}
              className="h-8 text-xs mt-1"
            />
          </div>

          <div>
            <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3 text-muted-foreground" />
              Bill Time
            </Label>
            <Input
              value={billTime}
              onChange={(e) => onBillTimeChange(e.target.value)}
              placeholder="e.g. 10:30 AM"
              className="h-8 text-xs mt-1 font-mono"
            />
          </div>

          <div>
            <Label className="text-[11px] text-muted-foreground">Invoice Type</Label>
            <select
              value={billType}
              onChange={(e) => onBillTypeChange(e.target.value)}
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs mt-1 font-semibold text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
            >
              <option value="TAX INVOICE">TAX INVOICE</option>
              <option value="RETAIL INVOICE">RETAIL INVOICE</option>
              <option value="ESTIMATE">ESTIMATE</option>
              <option value="CASH MEMO">CASH MEMO</option>
              <option value="PROFORMA INVOICE">PROFORMA INVOICE</option>
            </select>
          </div>
        </div>

        {/* Customer Information Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
              <User className="h-3 w-3" /> Customer Name
            </Label>
            <Input
              value={customerName}
              onChange={(e) => onCustomerNameChange(e.target.value)}
              placeholder="e.g. Meenakshi Ammal"
              className="h-8 text-xs mt-1"
            />
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">Mobile Number</Label>
            <Input
              value={customerMobile}
              onChange={(e) => onCustomerMobileChange(e.target.value)}
              placeholder="e.g. 9876543210"
              className="h-8 text-xs mt-1 font-mono"
            />
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">City / Town</Label>
            <Input
              value={customerPlace}
              onChange={(e) => onCustomerPlaceChange(e.target.value)}
              placeholder="e.g. Kanchipuram"
              className="h-8 text-xs mt-1"
            />
          </div>
        </div>

        {/* Changeable Terms and Conditions Accordion */}
        {showTermsEditor && (
          <div className="pt-2 border-t space-y-1.5 animate-in fade-in-50 duration-200">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold text-primary flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Terms & Conditions / Exchange Policy (Printed on Invoice)
              </Label>
              <span className="text-[10px] text-muted-foreground">One policy term per line</span>
            </div>
            <Textarea
              value={termsAndConditions}
              onChange={(e) => onTermsAndConditionsChange(e.target.value)}
              rows={4}
              placeholder="Enter terms and conditions to print on this bill..."
              className="text-xs font-mono leading-relaxed resize-y"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
