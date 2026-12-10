import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { Saree, Supplier, AdjustmentItem, Purchase, AlterationJob, Order, Staff, Bill, StoreSettings } from '@/types';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, addDoc, query, where, writeBatch, increment, serverTimestamp } from 'firebase/firestore';
import { Trie } from '@/lib/trie';
import { DEFAULT_LOGO } from '@/assets/defaultLogo';

interface DataContextType {
    sarees: Saree[];
    suppliers: Supplier[];
    adjustments: AdjustmentItem[];
    purchases: Purchase[];
    addSaree: (saree: Saree) => Promise<Saree>;
    updateSaree: (id: string, updates: Partial<Saree>) => Promise<Saree | null>;
    deleteSaree: (id: string) => Promise<void>;
    addSupplier: (supplier: Supplier) => Promise<void>;
    updateSupplier: (id: string, updates: Partial<Supplier>) => Promise<void>;
    deleteSupplier: (id: string) => Promise<void>;
    addAdjustment: (adjustment: AdjustmentItem) => Promise<void>;
    adjustStock: (productId: string, adjustQty: number, reason?: string, referenceNo?: string) => Promise<Saree | undefined>;
    addPurchase: (purchase: Purchase) => Promise<void>;
    updatePurchase: (id: string, updates: Partial<Purchase>) => Promise<void>;
    purchaseReturns: import('@/types').PurchaseReturn[];
    addPurchaseReturn: (purchaseReturn: import('@/types').PurchaseReturn) => Promise<void>;
    deletePurchaseReturn: (id: string) => Promise<void>;
    alterations: AlterationJob[];
    addAlteration: (job: AlterationJob) => Promise<void>;
    updateAlteration: (id: string, updates: Partial<AlterationJob>) => Promise<void>;
    orders: Order[];
    addOrder: (order: Order) => Promise<void>;
    staffList: Staff[];
    addStaff: (staff: Staff) => Promise<void>;
    bills: Bill[];
    addBill: (bill: Bill) => Promise<Bill>;
    updateBill: (id: string, updates: Partial<Bill>) => Promise<Bill | void>;
    deleteBill: (id: string) => Promise<void>;
    clearAllBills: () => Promise<void>;
    customers: import('@/types').Customer[];
    addCustomer: (customer: Omit<import('@/types').Customer, 'id' | 'totalPurchases' | 'visitCount' | 'createdDate'>) => Promise<void>;
    updateCustomer: (id: string, updates: Partial<import('@/types').Customer>) => Promise<void>;
    settings: StoreSettings;
    updateSettings: (updates: Partial<StoreSettings>) => Promise<void>;
    itemTrie: Trie;
    isLoading: boolean;
    refreshAll: () => Promise<void>;
    refreshProducts: () => Promise<void>;
    refreshBills: () => Promise<void>;
}

const defaultSettings: StoreSettings = {
    shopName: 'DURGAS',
    shopNameTamil: 'துர்காஸ்',
    tagline: 'EXCLUSIVE GOLD & DIAMOND JEWELLERY',
    slogan: 'மக்களின் வருகையே எங்களின் வளர்ச்சி | FOR ALL AGES',
    since: 'SINCE 2026',
    address1: 'No. 1A, Thirukatchi Nambi Street, Near Anna Theatre - Opposite Street',
    address2: 'Kanchipuram - 631 501',
    addressTamil: 'நெ. 1A, திருக்கச்சநம்பி தெரு, (அண்ணா தியேட்டர் அருகில் - எதிர் தெருவில்), காஞ்சிபுரம் - 631 501.',
    phone: '044 46621728, 89251 55521, 89251 55526',
    phoneLandline: '044 46621728',
    phoneMobile1: '89251 55521',
    phoneMobile2: '89251 55526',
    email: 'durgaspos@gmail.com',
    gstNo: '33BWZPN2210D1ZO',
    gstin: '33BWZPN2210D1ZO',
    logoUrl: DEFAULT_LOGO,
    currency: 'INR',
    taxRate: 5,
};

const DataContext = createContext<DataContextType | undefined>(undefined);

export function cleanDocumentData<T extends Record<string, any>>(obj: T): T {
    if (!obj || typeof obj !== 'object') return obj;
    const cleaned: any = Array.isArray(obj) ? [] : {};
    for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (val !== undefined) {
            if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
                cleaned[key] = cleanDocumentData(val);
            } else if (Array.isArray(val)) {
                cleaned[key] = val.map(item => (typeof item === 'object' && item !== null ? cleanDocumentData(item) : item));
            } else {
                cleaned[key] = val;
            }
        }
    }
    return cleaned;
}

export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [sarees, setSarees] = useState<Saree[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_sarees');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_suppliers');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [adjustments, setAdjustments] = useState<AdjustmentItem[]>([]);
    const [purchases, setPurchases] = useState<Purchase[]>([]);
    const [purchaseReturns, setPurchaseReturns] = useState<import('@/types').PurchaseReturn[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_purchase_returns');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });
    const [alterations, setAlterations] = useState<AlterationJob[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);

    const [staffList, setStaffList] = useState<Staff[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_staff');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [bills, setBills] = useState<Bill[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_bills');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [settings, setSettings] = useState<StoreSettings>(() => {
        try {
            const saved = localStorage.getItem('durgas_settings');
            return saved ? JSON.parse(saved) : defaultSettings;
        } catch {
            return defaultSettings;
        }
    });

    const [customers, setCustomers] = useState<import('@/types').Customer[]>(() => {
        try {
            const saved = localStorage.getItem('durgas_customers');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [isLoading, setIsLoading] = useState<boolean>(true);
    const itemTrie = useMemo(() => new Trie(), []);

    // Synchronize Trie indexes whenever products or bills update
    useEffect(() => {
        bills.forEach((bill: Bill) => {
            bill.items?.forEach(item => {
                if (item.name) {
                    itemTrie.insert(item.name, item.sellingPrice || 0);
                }
            });
        });
        sarees.forEach((saree: Saree) => {
            if (saree.name) {
                itemTrie.insert(saree.name, saree.sellingPrice || saree.mrp || 0);
            }
        });
    }, [bills, sarees, itemTrie]);

    // Fetch all entities from SQLite backend
        const fetchData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [sareesSnap, billsSnap, suppliersSnap, staffSnap, settingsSnap, adjustmentsSnap, customersSnap, returnsSnap] = await Promise.allSettled([
                getDocs(collection(db, 'Products')),
                getDocs(collection(db, 'Bills')),
                getDocs(collection(db, 'Suppliers')),
                getDocs(collection(db, 'Staff')),
                getDocs(collection(db, 'Settings')),
                getDocs(collection(db, 'Adjustments')),
                getDocs(collection(db, 'Customers')),
                getDocs(collection(db, 'PurchaseReturns')),
            ]);

            if (sareesSnap.status === 'fulfilled') {
                const arr = sareesSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as Saree[];
                setSarees(arr);
                localStorage.setItem('durgas_sarees', JSON.stringify(arr));
            }
            if (billsSnap.status === 'fulfilled') {
                const arr = billsSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as Bill[];
                setBills(arr);
                localStorage.setItem('durgas_bills', JSON.stringify(arr));
            }
            if (suppliersSnap.status === 'fulfilled') {
                const arr = suppliersSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as Supplier[];
                setSuppliers(arr);
                localStorage.setItem('durgas_suppliers', JSON.stringify(arr));
            }
            if (staffSnap.status === 'fulfilled') {
                const arr = staffSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as Staff[];
                setStaffList(arr);
                localStorage.setItem('durgas_staff', JSON.stringify(arr));
            }
            if (settingsSnap.status === 'fulfilled') {
                let sData = defaultSettings;
                if (!settingsSnap.value.empty) {
                    sData = { ...defaultSettings, ...settingsSnap.value.docs[0].data() };
                }
                setSettings(sData);
                localStorage.setItem('durgas_settings', JSON.stringify(sData));
            }
            if (adjustmentsSnap.status === 'fulfilled') {
                const arr = adjustmentsSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as AdjustmentItem[];
                setAdjustments(arr);
            }
            if (customersSnap.status === 'fulfilled') {
                const arr = customersSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as import('@/types').Customer[];
                setCustomers(arr);
                localStorage.setItem('durgas_customers', JSON.stringify(arr));
            }
            if (returnsSnap.status === 'fulfilled') {
                const arr = returnsSnap.value.docs.map(d => ({ id: d.id, ...d.data() })) as import('@/types').PurchaseReturn[];
                setPurchaseReturns(arr);
                localStorage.setItem('durgas_purchase_returns', JSON.stringify(arr));
            }
        } catch (error) {
            console.warn('Backend sync in offline cached mode:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

        const refreshProducts = useCallback(async () => {
        try {
            const snap = await getDocs(collection(db, 'Products'));
            const arr = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Saree[];
            setSarees(arr);
            localStorage.setItem('durgas_sarees', JSON.stringify(arr));
        } catch (err) {
            console.error('Error refreshing products:', err);
        }
    }, []);

        const refreshBills = useCallback(async () => {
        try {
            const snap = await getDocs(collection(db, 'Bills'));
            const arr = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Bill[];
            setBills(arr);
            localStorage.setItem('durgas_bills', JSON.stringify(arr));
        } catch (err) {
            console.error('Error refreshing bills:', err);
        }
    }, []);

    const addSaree = async (saree: Saree): Promise<Saree> => {
        try {
            const docRef = await addDoc(collection(db, 'Products'), saree);
            const newSaree = { ...saree, id: docRef.id };
            setSarees(prev => {
                const updated = [...prev, newSaree];
                localStorage.setItem('durgas_sarees', JSON.stringify(updated));
                return updated;
            });
            toast.success(`Product "${newSaree.name}" added successfully!`);
            return newSaree;
        } catch (error) {
            console.error('Error adding saree:', error);
            toast.error('Failed to add product');
            throw error;
        }
    };

    const updateSaree = async (id: string, updates: Partial<Saree>): Promise<Saree | null> => {
        try {
            const docRef = doc(db, 'Products', id);
            await updateDoc(docRef, updates);
            let updatedSaree: Saree | null = null;
            setSarees(prev => {
                const list = prev.map(s => {
                    if (s.id === id) {
                        updatedSaree = { ...s, ...updates };
                        return updatedSaree;
                    }
                    return s;
                });
                localStorage.setItem('durgas_sarees', JSON.stringify(list));
                return list;
            });
            toast.success('Product updated!');
            return updatedSaree;
        } catch (error) {
            console.error('Error updating saree:', error);
            toast.error('Failed to update product');
            return null;
        }
    };

    const deleteSaree = async (id: string): Promise<void> => {
        try {
            await deleteDoc(doc(db, 'Products', id));
            setSarees(prev => {
                const list = prev.filter(saree => saree.id !== id);
                localStorage.setItem('durgas_sarees', JSON.stringify(list));
                return list;
            });
            toast.success('Product removed!');
        } catch (error) {
            console.error('Error deleting saree:', error);
            toast.error('Failed to remove product');
        }
    };

    const addSupplier = async (supplier: Supplier): Promise<void> => {
        try {
            const docRef = await addDoc(collection(db, 'Suppliers'), supplier);
            const newSupplier = { ...supplier, id: docRef.id };
            setSuppliers(prev => [...prev, newSupplier]);
        } catch (error) {
            console.error('Error adding supplier:', error);
        }
    };

    const updateSupplier = async (id: string, updates: Partial<Supplier>): Promise<void> => {
        try {
            await updateDoc(doc(db, 'Suppliers', id), updates);
            setSuppliers(prev => prev.map(s => (s.id === id ? { ...s, ...updates } : s)));
        } catch (error) {
            console.error('Error updating supplier:', error);
        }
    };

    const deleteSupplier = async (id: string): Promise<void> => {
        try {
            await deleteDoc(doc(db, 'Suppliers', id));
            setSuppliers(prev => prev.filter(s => s.id !== id));
        } catch (error) {
            console.error('Error deleting supplier:', error);
        }
    };

    const addAdjustment = async (adjustment: AdjustmentItem): Promise<void> => {
        try {
            const docRef = await addDoc(collection(db, 'Adjustments'), adjustment);
            const newAdj = { ...adjustment, id: docRef.id };
            setAdjustments(prev => [...prev, newAdj]);
            await refreshProducts();
        } catch (error) {
            console.error('Error adding adjustment:', error);
        }
    };

    const adjustStock = async (productId: string, adjustQty: number, reason?: string, referenceNo?: string): Promise<Saree | undefined> => {
        try {
            const product = sarees.find(s => s.id === productId);
            if (!product) throw new Error("Product not found");
            
            const docRef = doc(db, 'Products', productId);
            const newStockQty = (product.stockQty || 0) + adjustQty;
            
            await updateDoc(docRef, { stockQty: newStockQty });
            
            const adjustment: AdjustmentItem = {
                id: `ADJ-${Date.now().toString().slice(-4)}`,
                barcode: product.barcode || '',
                name: product.name || '',
                currentStock: product.stockQty || 0,
                adjustQty,
                reason: reason || 'Manual Adjustment',
                date: new Date().toISOString(),
                status: 'approved'
            };
            
            const adjDocRef = await addDoc(collection(db, 'Adjustments'), adjustment);
            const newAdj = { ...adjustment, id: adjDocRef.id };
            
            const updatedProduct = { ...product, stockQty: newStockQty };
            
            setSarees(prev => {
                const updated = prev.map(s => (s.id === productId ? updatedProduct : s));
                localStorage.setItem('durgas_sarees', JSON.stringify(updated));
                return updated;
            });
            setAdjustments(prev => [newAdj, ...prev]);
            
            toast.success(`Stock updated: ${updatedProduct.name} (Current: ${updatedProduct.stockQty})`);
            return updatedProduct;
        } catch (error) {
            console.error('Error adjusting stock:', error);
            toast.error('Failed to update stock');
        }
    };

    const addPurchase = async (purchase: Purchase): Promise<void> => {
        try {
            // Note: Purchase backend route isn't fully implemented in the frontend since it wasn't tracked, 
            // but for completeness we add it to the Purchases collection
            const docRef = await addDoc(collection(db, 'Purchases'), purchase);
            const newPurchase = { ...purchase, id: docRef.id };
            setPurchases(prev => [...prev, newPurchase]);
            await refreshProducts();
        } catch (error) {
            console.error('Error adding purchase:', error);
            throw error;
        }
    };

    const updatePurchase = async (id: string, updates: Partial<Purchase>): Promise<void> => {
        try {
            const docRef = doc(db, 'Purchases', id);
            await updateDoc(docRef, updates);
            setPurchases(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
        } catch (error) {
            console.error('Error updating purchase:', error);
            throw error;
        }
    };

    const addPurchaseReturn = async (purchaseReturn: import('@/types').PurchaseReturn): Promise<void> => {
        try {
            const customerName = purchaseReturn.customerName || purchaseReturn.supplierName || 'Walk-in Customer';
            const customerMobile = purchaseReturn.customerMobile || purchaseReturn.supplierNumber || '';
            const customerPlace = purchaseReturn.customerPlace || purchaseReturn.supplierLocation || '';

            const returnData = {
                ...purchaseReturn,
                customerName,
                customerMobile,
                customerPlace,
                supplierName: customerName,
                supplierNumber: customerMobile,
                supplierLocation: customerPlace,
                createdDate: purchaseReturn.createdDate || new Date().toISOString()
            };
            const docRef = await addDoc(collection(db, 'PurchaseReturns'), returnData);
            const newReturn = { ...returnData, id: docRef.id };
            
            setPurchaseReturns(prev => {
                const updated = [newReturn, ...prev];
                localStorage.setItem('durgas_purchase_returns', JSON.stringify(updated));
                return updated;
            });

            // Adjust customer pending due if credit adjustment / dues adjusted
            const returnTotal = Number(purchaseReturn.totalAmount || purchaseReturn.amount || 0);
            if (purchaseReturn.paymentMode === 'credit_adjusted' && returnTotal > 0) {
                const matchedCustomer = customers.find(c => 
                    (customerMobile && c.mobile === customerMobile) ||
                    (customerName && c.name.toLowerCase() === customerName.toLowerCase())
                );
                if (matchedCustomer && matchedCustomer.id) {
                    const currentDue = Number(matchedCustomer.pendingDue) || 0;
                    const newDue = Math.max(0, currentDue - returnTotal);
                    await updateCustomer(matchedCustomer.id, { pendingDue: newDue });
                }

                // Also adjust supplier pending due if a supplier with that name exists (backward compatibility)
                const matchedSupplier = suppliers.find(s => s.name.toLowerCase() === customerName.toLowerCase());
                if (matchedSupplier) {
                    const newDue = Math.max(0, (matchedSupplier.pendingDue || 0) - returnTotal);
                    await updateSupplier(matchedSupplier.id, { pendingDue: newDue });
                }
            }

            // Customer returns items -> items are restored back INTO the shop's inventory stock!
            if (purchaseReturn.items && Array.isArray(purchaseReturn.items) && purchaseReturn.items.length > 0) {
                const batch = writeBatch(db);
                const updatedSareesLocal = new Map<string, number>();
                const newAdjustmentsLocal: AdjustmentItem[] = [];
                
                for (const item of purchaseReturn.items) {
                    const q = Number(item.qty) || 0;
                    if (q <= 0) continue;

                    const itemBarcodeClean = (item.barcode || '').trim().toLowerCase();
                    const itemNameClean = (item.name || '').trim().toLowerCase();
                    const itemIdClean = (item.id || '').trim();

                    // Match product by id, barcode, sareeCode, or name (case-insensitive & trimmed)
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
                        // Customer Return: Stock increases
                        const newQty = currentStock + q;
                        updatedSareesLocal.set(matchedProduct.id, newQty);

                        const sareeRef = doc(db, 'Products', matchedProduct.id);
                        batch.update(sareeRef, {
                            stockQty: newQty
                        });
                        
                        const adjRef = doc(collection(db, 'Adjustments'));
                        const adjData: AdjustmentItem = {
                            id: adjRef.id,
                            barcode: matchedProduct.barcode || item.barcode || '',
                            name: matchedProduct.name || item.name || '',
                            currentStock: currentStock,
                            adjustQty: q, // Positive: added back into stock
                            reason: `Customer Return: ${newReturn.returnNo}${item.reason ? ` - ${item.reason}` : ''}`,
                            date: new Date().toISOString(),
                            status: 'approved'
                        };
                        batch.set(adjRef, adjData);
                        newAdjustmentsLocal.push(adjData);
                    }
                }
                
                if (updatedSareesLocal.size > 0) {
                    try {
                        await batch.commit();
                    } catch (batchErr) {
                        console.warn('Batch commit on customer return failed, falling back to individual updateDoc:', batchErr);
                        for (const [prodId, newQty] of updatedSareesLocal.entries()) {
                            try {
                                await updateDoc(doc(db, 'Products', prodId), { stockQty: newQty });
                            } catch (uErr) {
                                console.error('Individual updateDoc failed:', uErr);
                            }
                        }
                    }

                    // Update local sarees state and localStorage immediately
                    setSarees(prev => {
                        const updated = prev.map(s => {
                            if (updatedSareesLocal.has(s.id)) {
                                return { ...s, stockQty: updatedSareesLocal.get(s.id)! };
                            }
                            return s;
                        });
                        localStorage.setItem('durgas_sarees', JSON.stringify(updated));
                        return updated;
                    });

                    // Update local adjustments state and localStorage
                    if (newAdjustmentsLocal.length > 0) {
                        setAdjustments(prev => {
                            const updated = [...newAdjustmentsLocal, ...prev];
                            localStorage.setItem('durgas_adjustments', JSON.stringify(updated));
                            return updated;
                        });
                    }
                }
            }
            toast.success(`Customer return ${newReturn.returnNo} recorded successfully! Stock updated.`);
        } catch (error) {
            console.error('Error adding customer return:', error);
            toast.error('Failed to record customer return');
            throw error;
        }
    };

    const deletePurchaseReturn = async (id: string): Promise<void> => {
        try {
            const ret = purchaseReturns.find(r => r.id === id || r.returnNo === id);
            if (ret && ret.id) {
                await deleteDoc(doc(db, 'PurchaseReturns', ret.id));

                // Revert customer due if was credit_adjusted
                const returnTotal = Number(ret.totalAmount || ret.amount || 0);
                if (ret.paymentMode === 'credit_adjusted' && returnTotal > 0) {
                    const custName = ret.customerName || ret.supplierName || '';
                    const custMobile = ret.customerMobile || ret.supplierNumber || '';
                    const matchedCust = customers.find(c =>
                        (custMobile && c.mobile === custMobile) ||
                        (custName && c.name.toLowerCase() === custName.toLowerCase())
                    );
                    if (matchedCust && matchedCust.id) {
                        const currentDue = Number(matchedCust.pendingDue) || 0;
                        await updateCustomer(matchedCust.id, { pendingDue: currentDue + returnTotal });
                    }
                }

                // If items were returned in this return, reverse stock upon deletion (take back out of stock)
                if (ret.items && Array.isArray(ret.items) && ret.items.length > 0) {
                    const batch = writeBatch(db);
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
                            // Deletion reverses the return: stock decrements
                            const newQty = Math.max(0, currentStock - q);
                            restoredSareesLocal.set(matchedProduct.id, newQty);

                            const sareeRef = doc(db, 'Products', matchedProduct.id);
                            batch.update(sareeRef, {
                                stockQty: newQty
                            });

                            const adjRef = doc(collection(db, 'Adjustments'));
                            const adjData: AdjustmentItem = {
                                id: adjRef.id,
                                barcode: matchedProduct.barcode || item.barcode || '',
                                name: matchedProduct.name || item.name || '',
                                currentStock: currentStock,
                                adjustQty: -q, // Decrement
                                reason: `Customer Return Reversal (${ret.returnNo})`,
                                date: new Date().toISOString(),
                                status: 'approved'
                            };
                            batch.set(adjRef, adjData);
                            restoreAdjustments.push(adjData);
                        }
                    }

                    try {
                        if (restoredSareesLocal.size > 0) {
                            await batch.commit();
                        }
                    } catch (bErr) {
                        console.warn('Batch commit on return delete failed, falling back to updateDoc:', bErr);
                        for (const [prodId, newQty] of restoredSareesLocal.entries()) {
                            try {
                                await updateDoc(doc(db, 'Products', prodId), { stockQty: newQty });
                            } catch (uErr) {
                                console.error('Individual updateDoc failed:', uErr);
                            }
                        }
                    }

                    if (restoredSareesLocal.size > 0) {
                        setSarees(prev => {
                            const updated = prev.map(s => {
                                if (restoredSareesLocal.has(s.id)) {
                                    return { ...s, stockQty: restoredSareesLocal.get(s.id)! };
                                }
                                return s;
                            });
                            localStorage.setItem('durgas_sarees', JSON.stringify(updated));
                            return updated;
                        });
                    }

                    if (restoreAdjustments.length > 0) {
                        setAdjustments(prev => {
                            const updated = [...restoreAdjustments, ...prev];
                            localStorage.setItem('durgas_adjustments', JSON.stringify(updated));
                            return updated;
                        });
                    }
                }
            }
            setPurchaseReturns(prev => {
                const updated = prev.filter(r => r.id !== id && r.returnNo !== id);
                localStorage.setItem('durgas_purchase_returns', JSON.stringify(updated));
                return updated;
            });
            toast.success('Customer return removed and stock adjusted.');
        } catch (error) {
            console.error('Error deleting return:', error);
            toast.error('Failed to remove return');
        }
    };

    const addAlteration = async (job: AlterationJob): Promise<void> => {
        try {
            const docRef = await addDoc(collection(db, 'Alterations'), job);
            const newJob = { ...job, id: docRef.id };
            setAlterations(prev => [...prev, newJob]);
        } catch (error) {
            console.error('Error adding alteration:', error);
        }
    };

    const updateAlteration = async (id: string, updates: Partial<AlterationJob>): Promise<void> => {
        try {
            await updateDoc(doc(db, 'Alterations', id), updates);
            setAlterations(prev => prev.map(a => (a.id === id ? { ...a, ...updates } : a)));
        } catch (error) {
            console.error('Error updating alteration:', error);
        }
    };

    const addOrder = async (order: Order): Promise<void> => {
        try {
            const docRef = await addDoc(collection(db, 'Orders'), order);
            const newOrder = { ...order, id: docRef.id };
            setOrders(prev => [...prev, newOrder]);
        } catch (error) {
            console.error('Error adding order:', error);
        }
    };

    const addStaff = async (staff: Staff): Promise<void> => {
        try {
            const docRef = await addDoc(collection(db, 'Staff'), staff);
            const newStaff = { ...staff, id: docRef.id };
            setStaffList(prev => [...prev, newStaff]);
        } catch (error) {
            console.error('Error adding staff:', error);
        }
    };

    const addBill = async (bill: Bill): Promise<Bill> => {
        try {
            const rawBillData = {
                ...bill,
                createdDate: bill.createdDate || new Date().toISOString()
            };
            const billData = cleanDocumentData(rawBillData);
            
            const docRef = await addDoc(collection(db, 'Bills'), billData);
            const newBill = { ...billData, id: docRef.id };
            
            setBills(prev => {
                const updated = [newBill, ...prev];
                localStorage.setItem('durgas_bills', JSON.stringify(updated));
                return updated;
            });
            
            newBill.items?.forEach(item => {
                if (item.name) {
                    itemTrie.insert(item.name, item.sellingPrice || item.mrp || 0);
                }
            });
            
            // Note: the backend was updating stock for each item in a transaction.
            // Since we're doing this from the client now, we will sequentially update stock here.
            // For a robust system, this could use writeBatch.
            const batch = writeBatch(db);
            const updatedSareesLocal = new Map();
            
            if (bill.items && Array.isArray(bill.items)) {
                for (const item of bill.items) {
                    const pId = (item as any).sareeId || (item as any).productId;
                    const q = (item as any).qty || (item as any).quantity;
                    if (pId && q) {
                        const product = sarees.find(s => s.id === pId || s.barcode === pId);
                        if (product) {
                            const pRef = doc(db, 'Products', product.id);
                            const newQty = Math.max(0, (product.stockQty || 0) - q);
                            batch.update(pRef, { stockQty: newQty });
                            updatedSareesLocal.set(product.id, newQty);
                        }
                    }
                }
                
                await batch.commit();
                
                if (updatedSareesLocal.size > 0) {
                    setSarees(prev => {
                        const updated = prev.map(s => {
                            if (updatedSareesLocal.has(s.id)) {
                                return { ...s, stockQty: updatedSareesLocal.get(s.id) };
                            }
                            return s;
                        });
                        localStorage.setItem('durgas_sarees', JSON.stringify(updated));
                        return updated;
                    });
                }
            }
            
            toast.success(`Bill ${newBill.billNo} saved to cloud successfully!`);
            return newBill;
        } catch (error) {
            console.error('Error saving bill to cloud:', error);
            toast.error('Failed to save bill to cloud');
            throw error;
        }
    };

    const updateBill = async (id: string, updates: Partial<Bill>): Promise<Bill | void> => {
        try {
            const cleanUpdates = cleanDocumentData(updates);
            // Find bill document ID (might be id or billNo in frontend)
            const bill = bills.find(b => b.id === id || b.billNo === id);
            if (bill && bill.id) {
                await updateDoc(doc(db, 'Bills', bill.id), cleanUpdates);
            }
            
            setBills(prev => {
                const updated = prev.map(b => (b.id === id || b.billNo === id ? { ...b, ...cleanUpdates } : b));
                localStorage.setItem('durgas_bills', JSON.stringify(updated));
                return updated;
            });
            toast.success('Bill updated in cloud successfully');
        } catch (error) {
            console.error('Error updating bill in cloud:', error);
            toast.error('Failed to update bill in cloud');
        }
    };

    const deleteBill = async (id: string): Promise<void> => {
        try {
            const bill = bills.find(b => b.id === id || b.billNo === id);
            if (bill && bill.id) {
                await deleteDoc(doc(db, 'Bills', bill.id));
            }
            
            setBills(prev => {
                const updated = prev.filter(b => b.id !== id && b.billNo !== id);
                localStorage.setItem('durgas_bills', JSON.stringify(updated));
                return updated;
            });
            toast.success('Bill deleted successfully');
        } catch (error) {
            console.error('Error deleting bill:', error);
            toast.error('Failed to delete bill');
        }
    };

    const clearAllBills = async (): Promise<void> => {
        try {
            // Note: Deleting a collection from a client is not recommended. 
            // In a real app, this should only be a backend admin operation.
            // For now, we just clear local cache.
            setBills([]);
            localStorage.removeItem('durgas_bills');
            toast.success('All bills cleared locally');
        } catch (error) {
            console.error('Error clearing bills:', error);
            toast.error('Failed to clear bills');
        }
    };

    const addCustomer = async (customer: Omit<import('@/types').Customer, 'id' | 'totalPurchases' | 'visitCount' | 'createdDate'>): Promise<void> => {
        try {
            const newCust = {
                ...customer,
                totalPurchases: 0,
                visitCount: 0,
                createdDate: new Date().toISOString()
            };
            const docRef = await addDoc(collection(db, 'Customers'), newCust);
            setCustomers(prev => {
                const arr = [...prev, { ...newCust, id: docRef.id } as import('@/types').Customer];
                localStorage.setItem('durgas_customers', JSON.stringify(arr));
                return arr;
            });
        } catch (error) {
            console.error('Error adding customer:', error);
            throw error;
        }
    };

    const updateCustomer = async (id: string, updates: Partial<import('@/types').Customer>): Promise<void> => {
        try {
            await updateDoc(doc(db, 'Customers', id), updates);
            setCustomers(prev => {
                const arr = prev.map(c => c.id === id ? { ...c, ...updates } : c);
                localStorage.setItem('durgas_customers', JSON.stringify(arr));
                return arr;
            });
        } catch (error) {
            console.error('Error updating customer:', error);
            throw error;
        }
    };

    const updateSettings = async (updates: Partial<StoreSettings>): Promise<void> => {
        try {
            const cleanUpdates = cleanDocumentData(updates);
            const q = query(collection(db, 'Settings'));
            const snap = await getDocs(q);
            
            if (snap.empty) {
                await addDoc(collection(db, 'Settings'), cleanUpdates);
            } else {
                await updateDoc(doc(db, 'Settings', snap.docs[0].id), cleanUpdates);
            }
            
            setSettings(prev => {
                const updated = { ...prev, ...cleanUpdates };
                localStorage.setItem('durgas_settings', JSON.stringify(updated));
                return updated;
            });
            toast.success('Settings updated in cloud successfully');
        } catch (error) {
            console.error('Error updating settings in cloud:', error);
            toast.error('Failed to update settings in cloud');
        }
    };

    return (
        <DataContext.Provider
            value={{
                sarees,
                suppliers,
                adjustments,
                purchases,
                alterations,
                orders,
                staffList,
                bills,
                customers,
                addSaree,
                updateSaree,
                deleteSaree,
                addSupplier,
                updateSupplier,
                deleteSupplier,
                addAdjustment,
                adjustStock,
                addPurchase,
                updatePurchase,
                purchaseReturns,
                addPurchaseReturn,
                deletePurchaseReturn,
                addAlteration,
                updateAlteration,
                addOrder,
                addStaff,
                addBill,
                updateBill,
                deleteBill,
                clearAllBills,
                addCustomer,
                updateCustomer,
                settings,
                updateSettings,
                itemTrie,
                isLoading,
                refreshAll: fetchData,
                refreshProducts,
                refreshBills,
            }}
        >
            {children}
        </DataContext.Provider>
    );
};

export const useData = () => {
    const context = useContext(DataContext);
    if (context === undefined) {
        throw new Error('useData must be used within a DataProvider');
    }
    return context;
};
