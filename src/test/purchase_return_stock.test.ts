import { describe, it, expect } from 'vitest';
import { Saree, PurchaseReturn, PurchaseReturnItem, AdjustmentItem, Customer } from '@/types';
import { getInventoryCost, getInventoryReturnPrice } from '@/pages/PurchaseReturn';

describe('Customer Sales Return Stock Management & Credit Note Verification', () => {
    // In-memory simulation of the DataContext logic for customer purchase returns
    const createMockStore = () => {
        let sarees: Saree[] = [
            {
                id: 'prod-001',
                barcode: '8901234567890',
                sareeCode: 'SAR-001',
                name: 'Kanchipuram Pure Silk Saree',
                purchasePrice: 4000,
                sellingPrice: 6500,
                mrp: 6500,
                stockQty: 10,
                category: 'Silk',
                status: 'available',
            } as any,
            {
                id: 'prod-002',
                barcode: '8909876543210',
                sareeCode: 'SAR-002',
                name: 'Banarasi Brocade Saree',
                purchasePrice: 3500,
                sellingPrice: 5200,
                mrp: 5200,
                stockQty: 5,
                category: 'Silk',
                status: 'available',
            } as any,
            {
                id: 'prod-003',
                barcode: '8901112223334',
                sareeCode: 'SAR-003',
                name: 'Cotton Daily Wear Saree',
                purchasePrice: 600,
                sellingPrice: 950,
                mrp: 950,
                stockQty: 2,
                category: 'Cotton',
                status: 'available',
            } as any,
        ];

        let customers: Customer[] = [
            {
                id: 'cust-001',
                name: 'Anitha Ramesh',
                mobile: '9876543210',
                place: 'Kanchipuram',
                pendingDue: 5000,
            },
        ];

        let purchaseReturns: PurchaseReturn[] = [];
        let adjustments: AdjustmentItem[] = [];

        const addPurchaseReturn = (purchaseReturn: PurchaseReturn) => {
            const customerName = purchaseReturn.customerName || purchaseReturn.supplierName || 'Walk-in Customer';
            const customerMobile = purchaseReturn.customerMobile || purchaseReturn.supplierNumber || '';
            const customerPlace = purchaseReturn.customerPlace || purchaseReturn.supplierLocation || '';

            const returnData: PurchaseReturn = {
                ...purchaseReturn,
                customerName,
                customerMobile,
                customerPlace,
                supplierName: customerName,
                supplierNumber: customerMobile,
                supplierLocation: customerPlace,
                createdDate: purchaseReturn.createdDate || new Date().toISOString(),
            };
            purchaseReturns = [returnData, ...purchaseReturns];

            // Adjust customer pending due if credit adjustment
            const returnTotal = Number(purchaseReturn.totalAmount || purchaseReturn.amount || 0);
            if (purchaseReturn.paymentMode === 'credit_adjusted' && returnTotal > 0) {
                const matchedCust = customers.find(c =>
                    (customerMobile && c.mobile === customerMobile) ||
                    (customerName && c.name.toLowerCase() === customerName.toLowerCase())
                );
                if (matchedCust) {
                    matchedCust.pendingDue = Math.max(0, (matchedCust.pendingDue || 0) - returnTotal);
                }
            }

            // Customer returns items -> stock is restored back INTO store inventory!
            if (purchaseReturn.items && Array.isArray(purchaseReturn.items) && purchaseReturn.items.length > 0) {
                const updatedSareesLocal = new Map<string, number>();
                const newAdjustmentsLocal: AdjustmentItem[] = [];

                for (const item of purchaseReturn.items) {
                    const q = Number(item.qty) || 0;
                    if (q <= 0) continue;

                    const itemBarcodeClean = (item.barcode || '').trim().toLowerCase();
                    const itemNameClean = (item.name || '').trim().toLowerCase();
                    const itemIdClean = (item.id || '').trim();

                    const matchedProduct = sarees.find(s => {
                        if (itemIdClean && s.id === itemIdClean) return true;
                        if (itemBarcodeClean) {
                            if (s.barcode && s.barcode.trim().toLowerCase() === itemBarcodeClean) return true;
                            if (s.sareeCode && s.sareeCode.trim().toLowerCase() === itemBarcodeClean) return true;
                            if (s.id && s.id.trim().toLowerCase() === itemBarcodeClean) return true;
                        }
                        if (itemNameClean) {
                            if (s.name && s.name.trim().toLowerCase() === itemNameClean) return true;
                        }
                        return false;
                    }) || (itemNameClean ? sarees.find(s => s.name && s.name.trim().toLowerCase().includes(itemNameClean)) : undefined);

                    if (matchedProduct && matchedProduct.id) {
                        const currentStock = updatedSareesLocal.has(matchedProduct.id)
                            ? updatedSareesLocal.get(matchedProduct.id)!
                            : (Number(matchedProduct.stockQty) || 0);
                        // Customer Return: Stock INCREMENTS
                        const newQty = currentStock + q;
                        updatedSareesLocal.set(matchedProduct.id, newQty);

                        const adjData: AdjustmentItem = {
                            id: `ADJ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            barcode: matchedProduct.barcode || item.barcode || '',
                            name: matchedProduct.name || item.name || '',
                            currentStock: currentStock,
                            adjustQty: q, // Positive: added back to inventory
                            reason: `Customer Return: ${returnData.returnNo}${item.reason ? ` - ${item.reason}` : ''}`,
                            date: new Date().toISOString(),
                            status: 'approved',
                        };
                        newAdjustmentsLocal.push(adjData);
                    }
                }

                if (updatedSareesLocal.size > 0) {
                    sarees = sarees.map(s => {
                        if (updatedSareesLocal.has(s.id)) {
                            return { ...s, stockQty: updatedSareesLocal.get(s.id)! };
                        }
                        return s;
                    });
                }

                if (newAdjustmentsLocal.length > 0) {
                    adjustments = [...newAdjustmentsLocal, ...adjustments];
                }
            }
        };

        const deletePurchaseReturn = (id: string) => {
            const ret = purchaseReturns.find(r => r.id === id || r.returnNo === id);
            if (ret) {
                // Revert customer pending due if was credit_adjusted
                const returnTotal = Number(ret.totalAmount || ret.amount || 0);
                if (ret.paymentMode === 'credit_adjusted' && returnTotal > 0) {
                    const custName = ret.customerName || ret.supplierName || '';
                    const custMobile = ret.customerMobile || ret.supplierNumber || '';
                    const matchedCust = customers.find(c =>
                        (custMobile && c.mobile === custMobile) ||
                        (custName && c.name.toLowerCase() === custName.toLowerCase())
                    );
                    if (matchedCust) {
                        matchedCust.pendingDue = (matchedCust.pendingDue || 0) + returnTotal;
                    }
                }

                // If items were returned, deleting the return reverses stock back out (decrements)
                if (ret.items && Array.isArray(ret.items) && ret.items.length > 0) {
                    const restoredSareesLocal = new Map<string, number>();
                    const restoreAdjustments: AdjustmentItem[] = [];

                    for (const item of ret.items) {
                        const q = Number(item.qty) || 0;
                        if (q <= 0) continue;

                        const itemBarcodeClean = (item.barcode || '').trim().toLowerCase();
                        const itemNameClean = (item.name || '').trim().toLowerCase();
                        const itemIdClean = (item.id || '').trim();

                        const matchedProduct = sarees.find(s => {
                            if (itemIdClean && s.id === itemIdClean) return true;
                            if (itemBarcodeClean) {
                                if (s.barcode && s.barcode.trim().toLowerCase() === itemBarcodeClean) return true;
                                if (s.sareeCode && s.sareeCode.trim().toLowerCase() === itemBarcodeClean) return true;
                                if (s.id && s.id.trim().toLowerCase() === itemBarcodeClean) return true;
                            }
                            if (itemNameClean) {
                                if (s.name && s.name.trim().toLowerCase() === itemNameClean) return true;
                            }
                            return false;
                        }) || (itemNameClean ? sarees.find(s => s.name && s.name.trim().toLowerCase().includes(itemNameClean)) : undefined);

                        if (matchedProduct && matchedProduct.id) {
                            const currentStock = restoredSareesLocal.has(matchedProduct.id)
                                ? restoredSareesLocal.get(matchedProduct.id)!
                                : (Number(matchedProduct.stockQty) || 0);
                            const newQty = Math.max(0, currentStock - q);
                            restoredSareesLocal.set(matchedProduct.id, newQty);

                            const adjData: AdjustmentItem = {
                                id: `ADJ-REV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                barcode: matchedProduct.barcode || item.barcode || '',
                                name: matchedProduct.name || item.name || '',
                                currentStock: currentStock,
                                adjustQty: -q, // Decrement
                                reason: `Customer Return Reversal (${ret.returnNo})`,
                                date: new Date().toISOString(),
                                status: 'approved',
                            };
                            restoreAdjustments.push(adjData);
                        }
                    }

                    if (restoredSareesLocal.size > 0) {
                        sarees = sarees.map(s => {
                            if (restoredSareesLocal.has(s.id)) {
                                return { ...s, stockQty: restoredSareesLocal.get(s.id)! };
                            }
                            return s;
                        });
                    }

                    if (restoreAdjustments.length > 0) {
                        adjustments = [...restoreAdjustments, ...adjustments];
                    }
                }
            }

            purchaseReturns = purchaseReturns.filter(r => r.id !== id && r.returnNo !== id);
        };

        return {
            getSarees: () => sarees,
            getCustomers: () => customers,
            getPurchaseReturns: () => purchaseReturns,
            getAdjustments: () => adjustments,
            addPurchaseReturn,
            deletePurchaseReturn,
        };
    };

    it('increments stock correctly when a customer returns items identified by product id', () => {
        const store = createMockStore();

        const returnItem: PurchaseReturnItem = {
            id: 'prod-001',
            barcode: '8901234567890',
            name: 'Kanchipuram Pure Silk Saree',
            qty: 3,
            costPrice: 6500,
            mrp: 6500,
            reason: 'Defective Zari Work',
        };

        const customerReturn: PurchaseReturn = {
            id: 'PR-1001',
            returnNo: 'PR - 0001',
            date: '2026-11-07',
            customerName: 'Anitha Ramesh',
            customerMobile: '9876543210',
            customerPlace: 'Kanchipuram',
            supplierName: 'Anitha Ramesh',
            totalAmount: 19500,
            amount: 19500,
            paymentMode: 'cash',
            items: [returnItem],
        };

        store.addPurchaseReturn(customerReturn);

        const prod = store.getSarees().find(s => s.id === 'prod-001');
        // Initial stock was 10, customer returned 3 -> stock must be 13!
        expect(prod?.stockQty).toBe(13);

        // Verification of audit log adjustment
        const adjs = store.getAdjustments();
        expect(adjs).toHaveLength(1);
        expect(adjs[0].adjustQty).toBe(3); // Positive +3
        expect(adjs[0].barcode).toBe('8901234567890');
        expect(adjs[0].reason).toContain('Customer Return: PR - 0001');
    });

    it('increments stock correctly when matching product by barcode or sareeCode (when id is not passed)', () => {
        const store = createMockStore();

        const returnItem: PurchaseReturnItem = {
            id: '',
            barcode: '8909876543210',
            name: 'Banarasi Brocade Saree',
            qty: 2,
            costPrice: 5200,
            mrp: 5200,
            reason: 'Size / Color Mismatch',
        };

        const customerReturn: PurchaseReturn = {
            id: 'PR-1002',
            returnNo: 'PR - 0002',
            date: '2026-11-07',
            customerName: 'Walk-in Customer',
            customerMobile: '9123456789',
            customerPlace: 'Chennai',
            supplierName: 'Walk-in Customer',
            totalAmount: 10400,
            amount: 10400,
            paymentMode: 'cash',
            items: [returnItem],
        };

        store.addPurchaseReturn(customerReturn);

        const prod = store.getSarees().find(s => s.barcode === '8909876543210');
        // Initial stock was 5, customer returned 2 -> stock must be 7!
        expect(prod?.stockQty).toBe(7);
    });

    it('updates stock correctly when product is matched by name only (no ID, no barcode) or case-insensitive barcode', () => {
        const store = createMockStore();

        // Initial stock of Cotton Daily Wear Saree (prod-003) is 2
        expect(store.getSarees().find(s => s.id === 'prod-003')?.stockQty).toBe(2);

        const returnByNameOnly: PurchaseReturnItem = {
            id: '',
            barcode: '',
            name: 'cotton daily wear saree', // Lowercase name match
            qty: 3,
            costPrice: 950,
            mrp: 950,
            reason: 'Name only match',
        };

        const customerReturn: PurchaseReturn = {
            id: 'PR-NAME-001',
            returnNo: 'PR - 0099',
            date: '2026-11-07',
            customerName: 'Walk-in',
            supplierName: 'Walk-in',
            totalAmount: 2850,
            amount: 2850,
            paymentMode: 'cash',
            items: [returnByNameOnly],
        };

        store.addPurchaseReturn(customerReturn);

        // Stock should be 2 + 3 = 5!
        const prod = store.getSarees().find(s => s.id === 'prod-003');
        expect(prod?.stockQty).toBe(5);
    });

    it('handles multiple returned products in a single customer return voucher correctly', () => {
        const store = createMockStore();

        const items: PurchaseReturnItem[] = [
            {
                id: 'prod-001',
                barcode: '8901234567890',
                name: 'Kanchipuram Pure Silk Saree',
                qty: 2,
                costPrice: 6500,
                mrp: 6500,
                reason: 'Customer changed mind',
            },
            {
                id: 'prod-002',
                barcode: '8909876543210',
                name: 'Banarasi Brocade Saree',
                qty: 1,
                costPrice: 5200,
                mrp: 5200,
                reason: 'Exchange request',
            },
        ];

        const totalAmount = items.reduce((sum, it) => sum + it.qty * it.costPrice, 0);
        expect(totalAmount).toBe(2 * 6500 + 1 * 5200); // 18,200

        const customerReturn: PurchaseReturn = {
            id: 'PR-1004',
            returnNo: 'PR - 0004',
            date: '2026-11-07',
            customerName: 'Priya Sharma',
            supplierName: 'Priya Sharma',
            totalAmount,
            amount: totalAmount,
            items,
        };

        store.addPurchaseReturn(customerReturn);

        const p1 = store.getSarees().find(s => s.id === 'prod-001');
        const p2 = store.getSarees().find(s => s.id === 'prod-002');

        expect(p1?.stockQty).toBe(12); // 10 + 2
        expect(p2?.stockQty).toBe(6);  // 5 + 1

        expect(store.getAdjustments()).toHaveLength(2);
        expect(store.getAdjustments()[0].adjustQty).toBeGreaterThan(0);
        expect(store.getAdjustments()[1].adjustQty).toBeGreaterThan(0);
    });

    it('adjusts customer outstanding due when paymentMode is credit_adjusted', () => {
        const store = createMockStore();

        // Customer Anitha Ramesh starts with pendingDue = 5000
        expect(store.getCustomers()[0].pendingDue).toBe(5000);

        const returnItem: PurchaseReturnItem = {
            id: 'prod-003',
            barcode: '8901112223334',
            name: 'Cotton Daily Wear Saree',
            qty: 2,
            costPrice: 950,
            mrp: 950,
            reason: 'Returned for credit adjustment',
        };

        const customerReturn: PurchaseReturn = {
            id: 'PR-1007',
            returnNo: 'PR - 0007',
            date: '2026-11-07',
            customerName: 'Anitha Ramesh',
            customerMobile: '9876543210',
            supplierName: 'Anitha Ramesh',
            totalAmount: 1900,
            amount: 1900,
            paymentMode: 'credit_adjusted',
            items: [returnItem],
        };

        store.addPurchaseReturn(customerReturn);

        // Due should reduce from 5000 to 5000 - 1900 = 3100
        expect(store.getCustomers()[0].pendingDue).toBe(3100);

        // Stock for prod-003 should increase from 2 to 4
        expect(store.getSarees().find(s => s.id === 'prod-003')?.stockQty).toBe(4);
    });

    it('reverses stock and restores customer due when a customer return is deleted / cancelled', () => {
        const store = createMockStore();

        const returnItem: PurchaseReturnItem = {
            id: 'prod-001',
            barcode: '8901234567890',
            name: 'Kanchipuram Pure Silk Saree',
            qty: 4,
            costPrice: 6500,
            mrp: 6500,
            reason: 'Mistaken return entry',
        };

        const customerReturn: PurchaseReturn = {
            id: 'PR-1005',
            returnNo: 'PR - 0005',
            date: '2026-11-07',
            customerName: 'Anitha Ramesh',
            customerMobile: '9876543210',
            supplierName: 'Anitha Ramesh',
            totalAmount: 26000,
            amount: 26000,
            paymentMode: 'credit_adjusted',
            items: [returnItem],
        };

        store.addPurchaseReturn(customerReturn);
        // Stock increased from 10 to 14
        expect(store.getSarees().find(s => s.id === 'prod-001')?.stockQty).toBe(14);
        // Due was reduced to 0 (5000 - 26000 clamped to 0)
        expect(store.getCustomers()[0].pendingDue).toBe(0);

        // Now delete the customer return
        store.deletePurchaseReturn('PR-1005');

        // Stock should be deducted back down from 14 to 10
        expect(store.getSarees().find(s => s.id === 'prod-001')?.stockQty).toBe(10);
        expect(store.getPurchaseReturns()).toHaveLength(0);

        // Customer due should be restored (0 + 26000 = 26000)
        expect(store.getCustomers()[0].pendingDue).toBe(26000);

        // Adjustment log should have reversal entry with negative adjustment
        const reversalAdj = store.getAdjustments().find(a => a.reason.includes('Reversal'));
        expect(reversalAdj).toBeDefined();
        expect(reversalAdj?.adjustQty).toBe(-4);
    });

    it('allows customer return with customer name and all non-product fields omitted (only product is required)', () => {
        const store = createMockStore();

        const returnItem: PurchaseReturnItem = {
            id: 'prod-002',
            barcode: '8909876543210',
            name: 'Banarasi Brocade Saree',
            qty: 2,
            costPrice: 5200,
            mrp: 5200,
            reason: '',
        };

        // All customer fields omitted / empty
        const customerReturn: PurchaseReturn = {
            id: 'PR-OPT-001',
            returnNo: 'PR - 9999',
            date: '',
            customerName: '',
            customerMobile: '',
            customerPlace: '',
            supplierName: '',
            totalAmount: 10400,
            items: [returnItem],
        };

        store.addPurchaseReturn(customerReturn);

        // Product stock must be updated correctly (+2)
        const prod = store.getSarees().find(s => s.id === 'prod-002');
        expect(prod?.stockQty).toBe(7); // 5 + 2 = 7

        // Return record should default customer name to 'Walk-in Customer'
        const savedReturn = store.getPurchaseReturns().find(r => r.id === 'PR-OPT-001');
        expect(savedReturn?.customerName).toBe('Walk-in Customer');

        // Audit adjustment created
        const adjs = store.getAdjustments();
        expect(adjs).toHaveLength(1);
        expect(adjs[0].adjustQty).toBe(2);
    });

    it('allows lump-sum customer returns without line items without altering stock', () => {
        const store = createMockStore();

        const customerReturn: PurchaseReturn = {
            id: 'PR-1006',
            returnNo: 'PR - 0006',
            date: '2026-11-07',
            customerName: 'Walk-in Customer',
            customerPlace: 'Chennai',
            supplierName: 'Walk-in Customer',
            totalAmount: 5000,
            amount: 5000,
            paymentMode: 'cash',
            items: [],
        };

        store.addPurchaseReturn(customerReturn);

        expect(store.getPurchaseReturns()).toHaveLength(1);
        expect(store.getSarees().find(s => s.id === 'prod-001')?.stockQty).toBe(10);
        expect(store.getSarees().find(s => s.id === 'prod-002')?.stockQty).toBe(5);
        expect(store.getSarees().find(s => s.id === 'prod-003')?.stockQty).toBe(2);
        expect(store.getAdjustments()).toHaveLength(0);
    });

    it('correctly retrieves MRP as the return rate when present', () => {
        const testProduct: Partial<Saree> = {
            id: 'SAR-TEST-1',
            name: 'Test product',
            barcode: 'SK-814852',
            mrp: 2499,
            purchasePrice: 1250,
            sellingPrice: 1999,
            stockQty: 1,
        };

        expect(getInventoryReturnPrice(testProduct)).toBe(2499);
        expect(getInventoryCost(testProduct)).toBe(2499);
    });

    it('retrieves sellingPrice (the price it was sold) when mrp is missing or 0', () => {
        const productWithoutMrp: Partial<Saree> = {
            id: 'SAR-TEST-2',
            name: 'Old Stock Saree',
            barcode: 'SK-999999',
            mrp: 0,
            purchasePrice: 600,
            sellingPrice: 850,
        };

        expect(getInventoryReturnPrice(productWithoutMrp)).toBe(850);
        expect(getInventoryCost(productWithoutMrp)).toBe(850);
    });

    it('falls back to purchasePrice if both mrp and sellingPrice are missing or 0', () => {
        const rawProduct: Partial<Saree> = {
            id: 'SAR-TEST-3',
            name: 'Wholesale Item',
            barcode: 'SK-000111',
            mrp: 0,
            sellingPrice: 0,
            purchasePrice: 450,
        };

        expect(getInventoryReturnPrice(rawProduct)).toBe(450);
    });
});
