import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
    Download,
    Upload,
    FileSpreadsheet,
    AlertCircle,
    CheckCircle2,
    Database,
    RefreshCw,
    ShieldAlert
} from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useData } from '@/contexts/DataContext';

export const DataMigration: React.FC = () => {
    const [module, setModule] = useState<string>('Products');
    const [isExporting, setIsExporting] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [importResult, setImportResult] = useState<any>(null);

    const { sarees, customers, bills, suppliers, staffList } = useData();

    const handleExport = async () => {
        try {
            setIsExporting(true);
            const { utils, writeFile } = await import('xlsx');
            
            let data: any[] = [];
            if (module === 'Products') {
                data = sarees.map(s => ({ ...s }));
            } else if (module === 'Customers') {
                data = customers.map(c => ({ ...c }));
            } else if (module === 'Bills') {
                data = bills.map(b => ({ ...b }));
            } else if (module === 'Suppliers') {
                data = suppliers.map(s => ({ ...s }));
            } else if (module === 'Staff') {
                data = staffList.map(s => ({ ...s }));
            }
            
            const ws = utils.json_to_sheet(data);
            const wb = utils.book_new();
            utils.book_append_sheet(wb, ws, module);
            writeFile(wb, `${module}_Export_${new Date().toISOString().split('T')[0]}.xlsx`);

            toast.success(`${module} data exported successfully`);
        } catch (error) {
            toast.error('Failed to export data');
            console.error(error);
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const { utils, writeFile } = await import('xlsx');
            
            let data: any[] = [];
            if (module === 'Products') {
                data = [{ barcode: '', name: '', nameTamil: '', category: '', department: '', rackLocation: '', purchasePrice: 0, mrp: 0, sellingPrice: 0, stockQty: 0 }];
            } else if (module === 'Customers') {
                data = [{ name: '', mobile: '', place: '', type: 'Retail' }];
            } else if (module === 'Bills') {
                data = [{ billNo: '', customerName: '', customerMobile: '', grandTotal: 0, paymentMethod: 'Cash', date: new Date().toISOString() }];
            } else if (module === 'Suppliers') {
                data = [{ name: '', mobile: '', location: '', gstin: '' }];
            } else if (module === 'Staff') {
                data = [{ name: '', role: '', mobile: '', commissionType: 'Fixed', commissionValue: 0 }];
            }
            
            const ws = utils.json_to_sheet(data);
            const wb = utils.book_new();
            utils.book_append_sheet(wb, ws, module);
            writeFile(wb, `${module}_Template.xlsx`);

            toast.success('Template downloaded');
        } catch (error) {
            toast.error('Failed to download template');
        }
    };

    const handleImport = async () => {
        if (!file) {
            toast.error('Please select a file to upload');
            return;
        }

        try {
            setIsImporting(true);
            setImportResult(null);

            const { read, utils } = await import('xlsx');
            const dataBuffer = await file.arrayBuffer();
            const wb = read(dataBuffer);
            const ws = wb.Sheets[wb.SheetNames[0]];
            const json: any[] = utils.sheet_to_json(ws);
            
            if (json.length === 0) {
                toast.error('File is empty');
                return;
            }

            const { db } = await import('@/lib/firebase');
            const { writeBatch, doc, collection } = await import('firebase/firestore');
            const batch = writeBatch(db);
            const colRef = collection(db, module);
            
            let inserted = 0;
            let updated = 0;
            let failed = 0;
            
            for (const item of json) {
                try {
                    const docRef = item.id ? doc(db, module, item.id) : doc(colRef);
                    batch.set(docRef, item, { merge: true });
                    if (item.id) updated++;
                    else inserted++;
                } catch {
                    failed++;
                }
            }
            
            await batch.commit();

            setImportResult({
                module,
                inserted,
                updated,
                failed,
                errors: []
            });
            toast.success('Import process completed');
            
            // Reload window to sync state
            setTimeout(() => window.location.reload(), 1500);
        } catch (error) {
            toast.error('Error uploading file');
            console.error(error);
        } finally {
            setIsImporting(false);
        }
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight font-display text-primary">Smart Data Migration</h1>
                    <p className="text-muted-foreground">Download, Edit, and Synchronize your data securely.</p>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Export Section */}
                <Card className="border-0 shadow-sm h-full">
                    <CardHeader className="bg-primary/5 pb-4">
                        <CardTitle className="flex items-center gap-2 text-primary">
                            <Download className="h-5 w-5" />
                            Download Data
                        </CardTitle>
                        <CardDescription>
                            Select a module to download its data for offline editing.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6 pt-6">
                        <div className="space-y-2">
                            <Label>Select Module</Label>
                            <Select value={module} onValueChange={setModule}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Products">Products (Inventory)</SelectItem>
                                    <SelectItem value="Customers">Customers</SelectItem>
                                    <SelectItem value="Bills">Bills (Sales Ledger)</SelectItem>
                                    <SelectItem value="Suppliers">Suppliers</SelectItem>
                                    <SelectItem value="Staff">Staff</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Button
                                className="w-full bg-primary hover:bg-primary/90"
                                onClick={handleExport}
                                disabled={isExporting}
                            >
                                {isExporting ? (
                                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                                )}
                                {isExporting ? 'Exporting...' : `Download ${module} Data`}
                            </Button>

                            <Button
                                variant="outline"
                                className="w-full"
                                onClick={handleDownloadTemplate}
                            >
                                Download Empty Template
                            </Button>
                        </div>

                        <Alert className="bg-blue-50 text-blue-800 border-blue-200">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>How it works</AlertTitle>
                            <AlertDescription className="text-xs mt-1">
                                1. Download the current data file.<br />
                                2. Open it in Excel.<br />
                                3. Edit existing rows or add new ones.<br />
                                4. Save and Upload back to update the system.
                            </AlertDescription>
                        </Alert>
                    </CardContent>
                </Card>

                {/* Import Section */}
                <Card className="border-0 shadow-sm h-full">
                    <CardHeader className="bg-secondary/20 pb-4">
                        <CardTitle className="flex items-center gap-2 text-secondary-foreground">
                            <Upload className="h-5 w-5" />
                            Upload & Sync
                        </CardTitle>
                        <CardDescription>
                            Upload your edited Excel file to update the database.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6 pt-6">
                        <div className="space-y-2">
                            <Label>Upload Excel File</Label>
                            <div className="flex gap-2">
                                <Input
                                    type="file"
                                    accept=".xlsx, .xls"
                                    onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                                    className="cursor-pointer"
                                />
                            </div>
                            {file && (
                                <p className="text-xs text-muted-foreground">
                                    Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
                                </p>
                            )}
                        </div>

                        <Button
                            className="w-full bg-green-600 hover:bg-green-700 text-white"
                            onClick={handleImport}
                            disabled={!file || isImporting}
                        >
                            {isImporting ? (
                                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Database className="mr-2 h-4 w-4" />
                            )}
                            {isImporting ? 'Processing...' : 'Upload & Sync Data'}
                        </Button>

                        {importResult && (
                            <div className="rounded-lg border bg-card text-card-foreground shadow-sm animate-in fade-in slide-in-from-bottom-2">
                                <div className="p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="font-semibold text-sm">Import Results</h4>
                                        <span className={`text-xs px-2 py-0.5 rounded-full ${importResult.failed > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                            {importResult.module}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-center text-sm">
                                        <div className="bg-green-50 p-2 rounded">
                                            <div className="text-green-600 font-bold">{importResult.inserted}</div>
                                            <div className="text-xs text-muted-foreground">New</div>
                                        </div>
                                        <div className="bg-blue-50 p-2 rounded">
                                            <div className="text-blue-600 font-bold">{importResult.updated}</div>
                                            <div className="text-xs text-muted-foreground">Updated</div>
                                        </div>
                                        <div className="bg-red-50 p-2 rounded">
                                            <div className="text-red-600 font-bold">{importResult.failed}</div>
                                            <div className="text-xs text-muted-foreground">Failed</div>
                                        </div>
                                    </div>
                                    {importResult.errors.length > 0 && (
                                        <div className="mt-2 text-xs text-red-600 max-h-32 overflow-y-auto bg-red-50 p-2 rounded">
                                            <strong>Errors:</strong>
                                            <ul className="list-disc list-inside mt-1">
                                                {importResult.errors.map((err: string, i: number) => (
                                                    <li key={i}>{err}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Admin Warning</AlertTitle>
                <AlertDescription>
                    This is a powerful tool directly affecting your live database. Always <strong>Download a Backup</strong> before preforming large bulk updates.
                </AlertDescription>
            </Alert>
        </div>
    );
};
