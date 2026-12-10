import React, { useState } from 'react';
import {
    Building2,
    Printer,
    Database,
    Lock,
    Globe,
    Upload,
    RotateCcw
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useData } from '@/contexts/DataContext';
import { toast } from 'sonner';
import { DEFAULT_LOGO } from '@/assets/defaultLogo';

const Settings: React.FC = () => {
    const { settings, updateSettings } = useData();
    const [localSettings, setLocalSettings] = useState<any>(null);

    React.useEffect(() => {
        if (settings) {
            setLocalSettings(settings);
        }
    }, [settings]);

    const handleSave = async () => {
        if (localSettings) {
            await updateSettings(localSettings);
        }
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            toast.error('Image size must be less than 2MB');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            const base64 = event.target?.result as string;
            setLocalSettings((prev: any) => ({ ...prev, logoUrl: base64 }));
            toast.success('Logo selected (click Save Changes to apply)');
        };
        reader.readAsDataURL(file);
    };

    const handleResetLogo = () => {
        setLocalSettings((prev: any) => ({ ...prev, logoUrl: DEFAULT_LOGO }));
        toast.info('Logo reset to default (click Save Changes to apply)');
    };

    if (!localSettings) return <div className="p-8 text-center text-muted-foreground italic">Loading settings...</div>;

    return (
        <div className="flex flex-col gap-6 max-w-4xl mx-auto">
            <div>
                <h1 className="text-3xl font-bold tracking-tight font-display text-primary">Settings</h1>
                <p className="text-muted-foreground">Configure shop details, hardware and preferences.</p>
            </div>

            <Tabs defaultValue="general" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="general">Generic</TabsTrigger>
                    <TabsTrigger value="billing">Billing & Print</TabsTrigger>
                    <TabsTrigger value="data">Data & Backup</TabsTrigger>
                    <TabsTrigger value="advanced">Modules</TabsTrigger>
                </TabsList>

                {/* General Settings */}
                <TabsContent value="general" className="mt-6 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="h-5 w-5" /> Shop Details
                            </CardTitle>
                            <CardDescription>This information will appear on invoices.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Logo Configuration */}
                            <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-xl border bg-muted/20">
                                <div className="h-20 w-20 shrink-0 rounded-xl border bg-white p-1 shadow-sm flex items-center justify-center overflow-hidden">
                                    <img
                                        src={localSettings.logoUrl && !localSettings.logoUrl.startsWith('/') && !localSettings.logoUrl.startsWith('.') && localSettings.logoUrl !== DEFAULT_LOGO ? localSettings.logoUrl : DEFAULT_LOGO}
                                        alt="Shop Logo"
                                        className="h-full w-full object-contain"
                                    />
                                </div>
                                <div className="flex-1 space-y-1 text-center sm:text-left">
                                    <h4 className="font-semibold text-sm">Invoice Brand Logo</h4>
                                    <p className="text-xs text-muted-foreground">
                                        This logo will appear on all printed invoices (A4 & Thermal). PNG or JPEG under 2MB.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-2 justify-center sm:justify-start">
                                        <Label htmlFor="logo-upload" className="cursor-pointer">
                                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90">
                                                <Upload className="h-3.5 w-3.5" /> Change Logo
                                            </div>
                                            <input
                                                id="logo-upload"
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={handleLogoUpload}
                                            />
                                        </Label>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-8 text-xs gap-1.5"
                                            onClick={handleResetLogo}
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" /> Reset to Default
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Shop Name (English)</Label>
                                    <Input
                                        value={localSettings.shopName || ''}
                                        placeholder="DURGAS"
                                        onChange={e => setLocalSettings({ ...localSettings, shopName: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="font-tamil">Shop Name (தமிழ்)</Label>
                                    <Input
                                        value={localSettings.shopNameTamil || ''}
                                        placeholder="துர்காஸ்"
                                        className="font-tamil"
                                        onChange={e => setLocalSettings({ ...localSettings, shopNameTamil: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Tagline</Label>
                                    <Input
                                        value={localSettings.tagline || ''}
                                        placeholder="EXCLUSIVE GOLD & DIAMOND JEWELLERY"
                                        onChange={e => setLocalSettings({ ...localSettings, tagline: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Slogan</Label>
                                    <Input
                                        value={localSettings.slogan || ''}
                                        placeholder="மக்களின் வருகையே எங்களின் வளர்ச்சி | FOR ALL AGES"
                                        onChange={e => setLocalSettings({ ...localSettings, slogan: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Established Year</Label>
                                    <Input
                                        value={localSettings.since || ''}
                                        placeholder="SINCE 2026"
                                        onChange={e => setLocalSettings({ ...localSettings, since: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>GSTIN</Label>
                                    <Input
                                        value={localSettings.gstNo || localSettings.gstin || ''}
                                        placeholder="33BWZPN2210D1ZO"
                                        onChange={e => setLocalSettings({ ...localSettings, gstNo: e.target.value, gstin: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Contact Numbers (Landline & Mobiles)</Label>
                                    <Input
                                        value={localSettings.phone || ''}
                                        placeholder="044 46621728, 89251 55521, 89251 55526"
                                        onChange={e => setLocalSettings({ ...localSettings, phone: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Email Address</Label>
                                    <Input
                                        value={localSettings.email || ''}
                                        placeholder="durgaspos@gmail.com"
                                        onChange={e => setLocalSettings({ ...localSettings, email: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2 md:col-span-2">
                                    <Label className="font-tamil">Address (தமிழ்)</Label>
                                    <Input
                                        value={localSettings.addressTamil || ''}
                                        placeholder="69B, விளக்கடி கோவில் தெரு, 2-வது மாடி, ரங்கசாமி குளம் அருகில், காஞ்சிபுரம்."
                                        className="font-tamil"
                                        onChange={e => setLocalSettings({ ...localSettings, addressTamil: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Address (English Line 1)</Label>
                                    <Input
                                        value={localSettings.address1 || ''}
                                        placeholder="No. 1A, Thirukatchi Nambi Street, Near Anna Theatre - Opposite Street"
                                        onChange={e => setLocalSettings({ ...localSettings, address1: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Address (English Line 2)</Label>
                                    <Input
                                        value={localSettings.address2 || ''}
                                        placeholder="Kanchipuram - 631 501"
                                        onChange={e => setLocalSettings({ ...localSettings, address2: e.target.value })}
                                    />
                                </div>
                            </div>
                            <Button onClick={handleSave}>Save Changes</Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Billing Settings */}
                <TabsContent value="billing" className="mt-6 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Printer className="h-5 w-5" /> Invoicing
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                    <Label className="text-base">Enable GST Billing</Label>
                                    <p className="text-sm text-muted-foreground">Toggle tax calculation on bills.</p>
                                </div>
                                <Switch
                                    checked={localSettings.enableGst}
                                    onCheckedChange={checked => setLocalSettings({ ...localSettings, enableGst: checked })}
                                />
                            </div>
                            <div className="flex items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                    <Label className="text-base">Tamil Description</Label>
                                    <p className="text-sm text-muted-foreground">Print item names in Tamil on invoice.</p>
                                </div>
                                <Switch
                                    checked={localSettings.tamilDescription}
                                    onCheckedChange={checked => setLocalSettings({ ...localSettings, tamilDescription: checked })}
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Default Printer</Label>
                                    <Input
                                        value={localSettings.defaultPrinter || ''}
                                        onChange={e => setLocalSettings({ ...localSettings, defaultPrinter: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Bill Prefix</Label>
                                    <Input
                                        value={localSettings.billPrefix || ''}
                                        placeholder="DJ -"
                                        onChange={e => setLocalSettings({ ...localSettings, billPrefix: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t">
                                <Label className="text-sm font-semibold">Store Terms & Conditions (Exchange Policy)</Label>
                                <p className="text-xs text-muted-foreground">
                                    These terms will be printed at the bottom of all invoices (A4 & Thermal receipts). Enter one term per line.
                                </p>
                                <textarea
                                    rows={5}
                                    value={localSettings.termsConditions || localSettings.terms || ''}
                                    placeholder={`1. Gold purity & authenticity guaranteed with 916 Hallmark standards.\n2. Goods once sold can only be exchanged within 7 days with original receipt.\n3. No cash refunds will be provided under any circumstances.\n4. Altered, broken, or customized ornaments are not eligible for standard exchange.`}
                                    onChange={e => setLocalSettings({ ...localSettings, termsConditions: e.target.value, terms: e.target.value })}
                                    className="w-full rounded-md border border-input bg-background p-3 text-xs font-mono leading-relaxed focus:outline-hidden focus:ring-1 focus:ring-ring"
                                />
                            </div>

                            <Button onClick={handleSave}>Save Preferences</Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Data Backup */}
                <TabsContent value="data" className="mt-6 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Database className="h-5 w-5" /> Backup & Restore
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                    <Label className="text-base">Auto Daily Backup</Label>
                                    <p className="text-sm text-muted-foreground">Backup data to local drive at 10 PM.</p>
                                </div>
                                <Switch defaultChecked={true} />
                            </div>
                            <div className="flex gap-4">
                                <Button variant="outline">Backup To Cloud (Google Drive)</Button>
                                <Button>Create Local Backup Now</Button>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Advanced */}
                <TabsContent value="advanced" className="mt-6 space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Lock className="h-5 w-5" /> Module Management (Admin Only)
                            </CardTitle>
                            <CardDescription>Enable or disable features based on license.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between p-2">
                                <Label>Alteration Service Module</Label>
                                <Switch defaultChecked={true} />
                            </div>
                            <div className="flex items-center justify-between p-2">
                                <Label>Wholesale Billing Mode</Label>
                                <Switch defaultChecked={true} />
                            </div>
                            <div className="flex items-center justify-between p-2">
                                <Label>Supplier Management</Label>
                                <Switch defaultChecked={true} />
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
};

export default Settings;
