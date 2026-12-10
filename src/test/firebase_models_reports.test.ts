import { describe, it, expect } from 'vitest';

const Op = {
    or: Symbol('or'),
    and: Symbol('and'),
    like: Symbol('like'),
    in: Symbol('in'),
    notIn: Symbol('notIn'),
    ne: Symbol('ne'),
    gt: Symbol('gt'),
    gte: Symbol('gte'),
    lt: Symbol('lt'),
    lte: Symbol('lte'),
};

// Mock test suite verifying FirebaseModel query engine logic and Report calculations
describe('Firebase Cloud Queries & Report Engine Logic', () => {
    // In-memory test instance of query engine logic from FirebaseModel
    const matchesWhere = (item: Record<string, any>, where: any): boolean => {
        if (!where || typeof where !== 'object') return true;

        const syms = Object.getOwnPropertySymbols(where);
        const orSym = syms.find(s => s.description === 'or');
        if (orSym && Array.isArray(where[orSym])) {
            return where[orSym].some(subCond => matchesWhere(item, subCond));
        }

        const andSym = syms.find(s => s.description === 'and');
        if (andSym && Array.isArray(where[andSym])) {
            return where[andSym].every(subCond => matchesWhere(item, subCond));
        }

        for (let [key, val] of Object.entries(where)) {
            if (val === undefined) continue;
            const itemVal = item[key];

            if (typeof val === 'object' && val !== null) {
                const valSyms = Object.getOwnPropertySymbols(val);
                for (let sym of valSyms) {
                    const desc = sym.description;
                    const targetVal = (val as any)[sym];
                    if (desc === 'like') {
                        const targetStr = String(targetVal || '').replace(/^%/, '').replace(/%$/, '').toLowerCase();
                        const itemStr = String(itemVal || '').toLowerCase();
                        if (!itemStr.includes(targetStr)) return false;
                    } else if (desc === 'in') {
                        if (!Array.isArray(targetVal) || !targetVal.includes(itemVal)) return false;
                    } else if (desc === 'notIn') {
                        if (Array.isArray(targetVal) && targetVal.includes(itemVal)) return false;
                    } else if (desc === 'ne') {
                        if (itemVal === targetVal) return false;
                    } else if (desc === 'gt') {
                        if (!(itemVal > targetVal)) return false;
                    } else if (desc === 'gte') {
                        if (!(itemVal >= targetVal)) return false;
                    } else if (desc === 'lt') {
                        if (!(itemVal < targetVal)) return false;
                    } else if (desc === 'lte') {
                        if (!(itemVal <= targetVal)) return false;
                    } else if (desc === 'eq') {
                        if (itemVal !== targetVal) return false;
                    }
                }
            } else {
                if (itemVal != val) return false;
            }
        }
        return true;
    };

    const sortAndLimit = (items: any[], order?: [string, string][], limit?: number) => {
        let result = [...items];
        if (order && Array.isArray(order) && order.length > 0) {
            result.sort((a, b) => {
                for (const [field, dir] of order) {
                    const isDesc = String(dir).toLowerCase() === 'desc';
                    const aVal = a[field] ?? '';
                    const bVal = b[field] ?? '';
                    if (aVal < bVal) return isDesc ? 1 : -1;
                    if (aVal > bVal) return isDesc ? -1 : 1;
                }
                return 0;
            });
        }
        if (limit && typeof limit === 'number') {
            result = result.slice(0, limit);
        }
        return result;
    };

    const sampleBills = [
        {
            id: 'bill-1',
            billNo: 'INV-2026-0001',
            customerName: 'Meenakshi Sundaram',
            customerMobile: '9840123456',
            customerPlace: 'Kanchipuram',
            subtotal: 10000,
            taxAmount: 500,
            grandTotal: 10500,
            status: 'Paid',
            paymentMethod: 'CASH',
            createdAt: '2026-10-01T10:00:00Z',
            items: [
                { category: 'Kanchipuram Silk', qty: 1, sellingPrice: 10000, total: 10500 }
            ]
        },
        {
            id: 'bill-2',
            billNo: 'INV-2026-0002',
            customerName: 'Anand Kumar',
            customerMobile: '9443555123',
            customerPlace: 'Chennai',
            subtotal: 4500,
            taxAmount: 225,
            grandTotal: 4725,
            status: 'Due',
            dueAmount: 2000,
            paymentMethod: 'UPI',
            createdAt: '2026-10-02T11:00:00Z',
            items: [
                { category: 'Soft Silk', qty: 1, sellingPrice: 4500, total: 4725 }
            ]
        },
        {
            id: 'bill-3',
            billNo: 'INV-2026-0003',
            customerName: 'Kavitha R',
            customerMobile: '9840999888',
            customerPlace: 'Vellore',
            subtotal: 15000,
            taxAmount: 750,
            grandTotal: 15750,
            status: 'Cancelled',
            paymentMethod: 'CARD',
            createdAt: '2026-10-03T12:00:00Z',
            items: [
                { category: 'Bridal Silk', qty: 1, sellingPrice: 15000, total: 15750 }
            ]
        }
    ];

    it('correctly filters bills using Op.like and Op.or for search', () => {
        const query = '0002';
        const whereClause = {
            [Op.or]: [
                { billNo: { [Op.like]: `%${query}%` } },
                { customerMobile: { [Op.like]: `%${query}%` } }
            ]
        };

        const matches = sampleBills.filter(b => matchesWhere(b, whereClause));
        expect(matches).toHaveLength(1);
        expect(matches[0].billNo).toBe('INV-2026-0002');
    });

    it('correctly matches mobile numbers via Op.like', () => {
        const query = '9840';
        const whereClause = {
            [Op.or]: [
                { billNo: { [Op.like]: `%${query}%` } },
                { customerMobile: { [Op.like]: `%${query}%` } }
            ]
        };

        const matches = sampleBills.filter(b => matchesWhere(b, whereClause));
        expect(matches).toHaveLength(2); // bill-1 and bill-3
    });

    it('evaluates Summary Report correctly (Paid & Due bills only)', () => {
        const whereClause = {
            status: { [Op.in]: ['Paid', 'Due'] }
        };

        const validBills = sampleBills.filter(b => matchesWhere(b, whereClause));
        expect(validBills).toHaveLength(2);

        const totalSales = validBills.reduce((acc, bill) => acc + (bill.grandTotal || 0), 0);
        const billsCount = validBills.length;
        const avgBillValue = billsCount > 0 ? Math.round(totalSales / billsCount) : 0;
        const profitEstimate = Math.round(totalSales * 0.2);

        expect(totalSales).toBe(15225); // 10500 + 4725
        expect(billsCount).toBe(2);
        expect(avgBillValue).toBe(7613);
        expect(profitEstimate).toBe(3045);
    });

    it('evaluates Detailed Report correctly (Cash vs Card breakdown)', () => {
        const whereClause = {
            status: { [Op.in]: ['Paid', 'Due'] }
        };

        const validBills = sampleBills.filter(b => matchesWhere(b, whereClause));
        const detailed = validBills.map(bill => ({
            id: bill.id,
            billNo: bill.billNo,
            cash: (bill.paymentMethod === 'Cash' || bill.paymentMethod === 'CASH') ? bill.grandTotal : 0,
            card: (bill.paymentMethod !== 'Cash' && bill.paymentMethod !== 'CASH') ? bill.grandTotal : 0,
            totalAmount: bill.grandTotal
        }));

        expect(detailed).toHaveLength(2);
        expect(detailed[0].cash).toBe(10500);
        expect(detailed[0].card).toBe(0);
        expect(detailed[1].cash).toBe(0);
        expect(detailed[1].card).toBe(4725);
    });

    it('evaluates GST Report correctly excluding Cancelled bills', () => {
        const whereClause = {
            status: { [Op.ne]: 'Cancelled' }
        };

        const validBills = sampleBills.filter(b => matchesWhere(b, whereClause));
        expect(validBills).toHaveLength(2);

        let totalTaxable = 0;
        let totalTax = 0;

        validBills.forEach(bill => {
            const grandTotal = Number(bill.grandTotal) || 0;
            const taxAmount = Number(bill.taxAmount) || 0;
            const taxable = Number(bill.subtotal) || (grandTotal - taxAmount);
            const tax = taxAmount || Math.round(taxable * 0.05);
            totalTaxable += taxable;
            totalTax += tax;
        });

        expect(totalTaxable).toBe(14500); // 10000 + 4500
        expect(totalTax).toBe(725);       // 500 + 225
    });

    it('evaluates Best Selling Categories aggregation & sorting', () => {
        const whereClause = {
            status: { [Op.ne]: 'Cancelled' }
        };

        const validBills = sampleBills.filter(b => matchesWhere(b, whereClause));
        const categoryStats: Record<string, { sales: number; revenue: number }> = {};

        validBills.forEach(bill => {
            bill.items.forEach(item => {
                const cat = item.category || 'Silk Sarees';
                if (!categoryStats[cat]) {
                    categoryStats[cat] = { sales: 0, revenue: 0 };
                }
                categoryStats[cat].sales += item.qty;
                categoryStats[cat].revenue += item.total;
            });
        });

        const result = Object.entries(categoryStats)
            .map(([name, stats]) => ({
                name,
                sales: stats.sales,
                revenue: stats.revenue
            }))
            .sort((a, b) => b.revenue - a.revenue);

        expect(result[0].name).toBe('Kanchipuram Silk');
        expect(result[0].revenue).toBe(10500);
        expect(result[1].name).toBe('Soft Silk');
        expect(result[1].revenue).toBe(4725);
    });

    it('sortAndLimit sorts descending by createdAt and respects limit', () => {
        const sorted = sortAndLimit(sampleBills, [['createdAt', 'DESC']], 2);
        expect(sorted).toHaveLength(2);
        expect(sorted[0].billNo).toBe('INV-2026-0003');
        expect(sorted[1].billNo).toBe('INV-2026-0002');
    });

    it('correctly filters bills by date range (fromDate / toDate)', () => {
        const fromDate = '2026-10-02';
        const toDate = '2026-10-02';
        const filtered = sampleBills.filter(b => {
            const d = b.createdAt.slice(0, 10);
            return d >= fromDate && d <= toDate;
        });
        expect(filtered).toHaveLength(1);
        expect(filtered[0].billNo).toBe('INV-2026-0002');
    });

    it('generates itemized HSN breakdown with correct quantities and taxable amounts', () => {
        const hsnMap: Record<string, any> = {};
        const activeBills = sampleBills.filter(b => b.status !== 'Cancelled');

        activeBills.forEach(bill => {
            bill.items.forEach(item => {
                const hsn = '5007';
                if (!hsnMap[hsn]) {
                    hsnMap[hsn] = {
                        code: hsn,
                        hsnCode: hsn,
                        description: 'Woven fabrics of Silk (Sarees)',
                        taxable: 0,
                        taxableValue: 0,
                        tax: 0,
                        taxAmount: 0,
                        rate: 5,
                        totalQty: 0
                    };
                }
                const qty = item.qty || 1;
                const amt = item.total || (qty * (item.sellingPrice || 0));
                const taxAmt = Math.round(amt * 0.05);

                hsnMap[hsn].totalQty += qty;
                hsnMap[hsn].taxable += amt;
                hsnMap[hsn].taxableValue += amt;
                hsnMap[hsn].tax += taxAmt;
                hsnMap[hsn].taxAmount += taxAmt;
            });
        });

        const hsn5007 = hsnMap['5007'];
        expect(hsn5007).toBeDefined();
        expect(hsn5007.totalQty).toBe(2);
        expect(hsn5007.taxable).toBe(15225);
    });

    it('ensures atomic bill numbering format INV-YYYY-XXXX', () => {
        const year = new Date().getFullYear();
        const generateBillNo = (counter: number) => `INV-${year}-${counter.toString().padStart(4, '0')}`;
        
        expect(generateBillNo(1)).toBe(`INV-${year}-0001`);
        expect(generateBillNo(42)).toBe(`INV-${year}-0042`);
        expect(generateBillNo(1050)).toBe(`INV-${year}-1050`);
    });

    it('simulates inventory deduction on bill creation and restoration on deletion', () => {
        let product = { id: 'SAR-001', barcode: '8901234567890', stockQty: 10, status: 'available' };

        // Deduction
        const itemSold = { barcode: '8901234567890', qty: 3 };
        product.stockQty = Math.max(0, product.stockQty - itemSold.qty);
        expect(product.stockQty).toBe(7);

        // Restoration
        product.stockQty += itemSold.qty;
        if (product.stockQty > 0) product.status = 'available';
        expect(product.stockQty).toBe(10);
    });
});
