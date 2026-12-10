import React, { useState } from 'react';
import {
    Palette,
    Layout,
    Type,
    Languages,
    Save,
    Undo
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

import { useData } from '@/contexts/DataContext';
import { Saree } from '@/types';



const AdminCustomization: React.FC = () => {
    const { settings, updateSettings } = useData();
    const [localSettings, setLocalSettings] = useState<any>(null);
    const [isCleaning, setIsCleaning] = useState(false);
    const [cleanStatus, setCleanStatus] = useState<string>('');

    React.useEffect(() => {
        if (settings) {
            setLocalSettings(settings);
        }
    }, [settings]);

    const handleSave = async () => {
        if (localSettings) {
            await updateSettings(localSettings);
            toast.success("Settings saved successfully!");
        }
    };

    const handleCleanBarcodes = async () => {
        setIsCleaning(true);
        setCleanStatus('Initializing Firebase connection...');
        
        try {
            const { db } = await import('@/lib/firebase');
            const { collection, getDocs, doc, updateDoc } = await import('firebase/firestore');
            
            setCleanStatus('Fetching products from cloud directly...');
            const productsRef = collection(db, 'Products');
            const snapshot = await getDocs(productsRef);
            
            let fixedCount = 0;
            const updates: Promise<void>[] = [];
            
            snapshot.forEach((document) => {
                const data = document.data();
                if (data.barcode && typeof data.barcode === 'string') {
                    // Check if it has any ="..." pattern
                    let cleanBarcode = data.barcode;
                    
                    // 1. Remove leading =" pattern
                    cleanBarcode = cleanBarcode.replace(/^="/, '');
                    
                    // 2. Remove any remaining leading or trailing quotes
                    cleanBarcode = cleanBarcode.replace(/^"+|"+$/g, '');

                    if (cleanBarcode !== data.barcode) {
                        const docRef = doc(db, 'Products', document.id);
                        setCleanStatus(`Fixing ${data.name || 'Unknown'} (${cleanBarcode})...`);
                        updates.push(updateDoc(docRef, { barcode: cleanBarcode }));
                        fixedCount++;
                    }
                }
            });
            
            setCleanStatus(`Waiting for ${updates.length} updates to save...`);
            await Promise.all(updates);
            
            toast.success(`Cleaned ${fixedCount} corrupted barcodes directly in Cloud Firestore.`);
            setCleanStatus(`Done. Fixed ${fixedCount} items.`);
        } catch (err: any) {
            console.error('Error cleaning barcodes:', err);
            toast.error('Failed to clean barcodes. Check connection.');
            setCleanStatus('Error occurred: ' + err.message);
        } finally {
            setIsCleaning(false);
        }
    };

    if (!localSettings) return <div className="p-8 text-center text-muted-foreground italic">Loading customization...</div>;
    return (
        <div className="flex flex-col gap-6 max-w-4xl mx-auto">
            <div>
                <h1 className="text-3xl font-bold tracking-tight font-display text-primary">Admin Customization</h1>
                <p className="text-muted-foreground">Tailor the software look and feel to your brand.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Visual Theme */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Palette className="h-5 w-5" /> Theme & Colors
                        </CardTitle>
                        <CardDescription>Customize primary colors and appearance.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Primary Color (Brand Color)</Label>
                            <div className="flex gap-2">
                                {[
                                    { name: 'maroon', class: 'bg-orange-800', hsl: '350 65% 35%' },
                                    { name: 'blue', class: 'bg-blue-800', hsl: '220 70% 35%' },
                                    { name: 'green', class: 'bg-green-800', hsl: '142 70% 30%' },
                                    { name: 'purple', class: 'bg-purple-800', hsl: '270 60% 40%' },
                                    { name: 'red', class: 'bg-red-800', hsl: '0 72% 40%' },
                                ].map(color => (
                                    <div 
                                        key={color.name}
                                        onClick={() => setLocalSettings({ ...localSettings, primaryColor: color.hsl })}
                                        className={`h-8 w-8 rounded-full cursor-pointer ${color.class} ${localSettings.primaryColor === color.hsl ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                                    ></div>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Background Pattern</Label>
                            <Select
                                value={localSettings.backgroundPattern}
                                onValueChange={val => setLocalSettings({ ...localSettings, backgroundPattern: val })}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="silk">Silk Texture (Subtle)</SelectItem>
                                    <SelectItem value="minimal">Minimal / Plain</SelectItem>
                                    <SelectItem value="geometric">Geometric Shapes</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>

                {/* Dashboard Widgets */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Layout className="h-5 w-5" /> Dashboard Layout
                        </CardTitle>
                        <CardDescription>Toggle visible widgets on home screen.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label>Show Today's Sales</Label>
                            <Switch
                                checked={localSettings.visibleWidgets?.todaySales}
                                onCheckedChange={checked => setLocalSettings({
                                    ...localSettings,
                                    visibleWidgets: { ...localSettings.visibleWidgets, todaySales: checked }
                                })}
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Show Pending Dues</Label>
                            <Switch
                                checked={localSettings.visibleWidgets?.pendingDues}
                                onCheckedChange={checked => setLocalSettings({
                                    ...localSettings,
                                    visibleWidgets: { ...localSettings.visibleWidgets, pendingDues: checked }
                                })}
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Show Fast Moving Items</Label>
                            <Switch
                                checked={localSettings.visibleWidgets?.fastMoving}
                                onCheckedChange={checked => setLocalSettings({
                                    ...localSettings,
                                    visibleWidgets: { ...localSettings.visibleWidgets, fastMoving: checked }
                                })}
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <Label>Show Low Stock Alerts</Label>
                            <Switch
                                checked={localSettings.visibleWidgets?.lowStock}
                                onCheckedChange={checked => setLocalSettings({
                                    ...localSettings,
                                    visibleWidgets: { ...localSettings.visibleWidgets, lowStock: checked }
                                })}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Invoice Customization */}
                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Type className="h-5 w-5" /> Invoice Design
                        </CardTitle>
                        <CardDescription>Setup invoice headers, footers and disclaimers.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Header Font</Label>
                                <Select defaultValue="serif">
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="serif">Traditional Serif (Playfair)</SelectItem>
                                        <SelectItem value="sans">Modern Sans (Inter)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Footer Message</Label>
                                <Input
                                    value={localSettings.footerMessage || ''}
                                    onChange={e => setLocalSettings({ ...localSettings, footerMessage: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <Label>Terms & Conditions (appearing at bottom)</Label>
                                <Input
                                    value={localSettings.termsConditions || ''}
                                    onChange={e => setLocalSettings({ ...localSettings, termsConditions: e.target.value })}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Data Maintenance */}
                <Card className="md:col-span-2 border-orange-200 bg-orange-50/30">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-orange-700">
                            Data Maintenance & Cleanup
                        </CardTitle>
                        <CardDescription>
                            Run these scripts to fix corrupted data or perform system maintenance.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg bg-background">
                            <div>
                                <h4 className="font-semibold text-sm">Fix Corrupted Barcodes</h4>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Removes Excel formula formatting (="...") from barcodes in the database.
                                </p>
                                {cleanStatus && <p className="text-xs text-blue-600 mt-2 font-mono">{cleanStatus}</p>}
                            </div>
                            <Button 
                                variant="outline" 
                                className="border-orange-200 text-orange-700 hover:bg-orange-100 whitespace-nowrap"
                                onClick={handleCleanBarcodes}
                                disabled={isCleaning}
                            >
                                {isCleaning ? 'Cleaning...' : 'Clean Barcodes'}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="flex justify-end gap-4 mt-4">
                <Button variant="outline" onClick={() => setLocalSettings(settings)}>
                    <Undo className="mr-2 h-4 w-4" /> Reset Changes
                </Button>
                <Button className="w-40" onClick={handleSave}>
                    <Save className="mr-2 h-4 w-4" /> Save Changes
                </Button>
            </div>
        </div>
    );
};

export default AdminCustomization;
