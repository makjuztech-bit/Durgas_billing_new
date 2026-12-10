export interface BillItem {
    id?: string;
    sareeId?: string;
    barcode: string;
    name: string;
    qty: number;
    sellingPrice: number;
    originalPrice?: number;
    isGstIncluded?: boolean;
    mrp?: number;
    discountPercent?: number;
    discountAmount?: number;
    taxPercent?: number;
    taxAmount?: number;
    total: number;
}

export interface Bill {
    id: string;
    billNo: string;
    customerName: string;
    customerMobile: string;
    customerPlace?: string;
    customerType?: string;
    customerGst?: string;
    items: BillItem[];
    subtotal: number;
    discountPercent?: number;
    discountAmount: number;
    taxPercent?: number;
    taxAmount?: number;
    gstAmount?: number;
    roundOff?: number;
    grandTotal: number;
    paymentMethod: string;
    status: 'Paid' | 'Hold' | 'Due' | 'Cancelled' | string;
    dueAmount?: number;
    date: string;
    time?: string;
    billType?: string;
    termsAndConditions?: string;
    enableRoundOff?: boolean;
    createdDate?: string;
}

