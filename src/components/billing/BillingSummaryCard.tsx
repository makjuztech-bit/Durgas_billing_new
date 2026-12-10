import React from 'react';
import { Save, Printer, MessageSquare } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

import { Switch } from '@/components/ui/switch';

interface BillingSummaryCardProps {
  itemCount: number;
  totalQty: number;
  subTotal: number;
  totalDiscountAmount: number;
  totalTaxAmount: number;
  roundOff: number;
  grandTotal: number;
  enableRoundOff?: boolean;
  onEnableRoundOffChange?: (enabled: boolean) => void;
  paymentMethod: string;
  onPaymentMethodChange: (method: string) => void;
  onSaveBill: (print: boolean) => void;
  onSaveAndWhatsApp?: () => void;
  disabled?: boolean;
}

export const BillingSummaryCard: React.FC<BillingSummaryCardProps> = ({
  itemCount,
  totalQty,
  subTotal,
  totalDiscountAmount,
  totalTaxAmount,
  roundOff,
  grandTotal,
  enableRoundOff = true,
  onEnableRoundOffChange,
  paymentMethod,
  onPaymentMethodChange,
  onSaveBill,
  onSaveAndWhatsApp,
  disabled = false,
}) => {
  return (
    <Card className="shadow-sm border-primary/20">
      <CardHeader className="py-2.5 px-4 bg-primary/5 border-b">
        <CardTitle className="text-xs font-semibold flex items-center justify-between">
          <span>Billing Summary</span>
          <Badge variant="outline" className="text-[10px]">
            {itemCount} Items | {totalQty} Qty
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3.5 space-y-3">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Gross Subtotal</span>
            <span className="font-mono font-medium text-foreground">₹{subTotal.toFixed(2)}</span>
          </div>

          {totalDiscountAmount > 0 && (
            <div className="flex justify-between text-amber-600 font-medium">
              <span>Total Item Discounts</span>
              <span className="font-mono">-₹{totalDiscountAmount.toFixed(2)}</span>
            </div>
          )}

          {totalTaxAmount > 0 && (
            <div className="flex justify-between text-sky-600 font-medium">
              <span>Total Item GST</span>
              <span className="font-mono">+₹{totalTaxAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="flex items-center justify-between py-1 border-t border-dashed text-[11px]">
            <span className="text-muted-foreground font-medium flex items-center gap-1">
              Round-off
              {enableRoundOff && roundOff !== 0 && (
                <span className="font-mono text-[10px]">
                  ({roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`})
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground font-mono">
                {enableRoundOff ? 'ON' : 'OFF'}
              </span>
              {onEnableRoundOffChange && (
                <Switch
                  checked={enableRoundOff}
                  onCheckedChange={onEnableRoundOffChange}
                  className="scale-75 origin-right"
                />
              )}
            </div>
          </div>

          <div className="border-t pt-2 flex justify-between items-baseline font-bold">
            <span className="text-sm text-primary uppercase">Grand Total</span>
            <span className="text-xl font-extrabold text-primary font-mono">
              ₹{Number.isInteger(grandTotal) ? grandTotal.toLocaleString('en-IN') : grandTotal.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t">
          <Label className="text-[11px] font-semibold text-muted-foreground">Payment Mode</Label>
          <div className="grid grid-cols-4 gap-1 mt-1.5">
            {['Cash', 'UPI', 'Card', 'Credit'].map((mode) => (
              <Button
                key={mode}
                type="button"
                variant={paymentMethod === mode ? 'default' : 'outline'}
                size="sm"
                onClick={() => onPaymentMethodChange(mode)}
                className="h-7 text-[11px] px-1.5"
              >
                {mode}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onSaveBill(false)}
            disabled={disabled}
            className="h-9 text-xs gap-1.5"
          >
            <Save className="h-3.5 w-3.5" />
            Save Only
          </Button>

          <Button
            type="button"
            onClick={() => onSaveBill(true)}
            disabled={disabled}
            className="h-9 text-xs gap-1.5 bg-primary hover:bg-primary/90 font-bold"
          >
            <Printer className="h-3.5 w-3.5" />
            Save & Print
          </Button>
        </div>

        {onSaveAndWhatsApp && (
          <Button
            type="button"
            variant="outline"
            onClick={onSaveAndWhatsApp}
            disabled={disabled}
            className="w-full mt-2 h-8 text-xs gap-1.5 border-emerald-600/30 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/30 font-medium"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Save & WhatsApp Bill
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
