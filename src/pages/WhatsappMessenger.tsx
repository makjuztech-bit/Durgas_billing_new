import React, { useState } from 'react';
import {
    Send,
    MessageSquare,
    Users,
    Gift
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { useData } from '@/contexts/DataContext';
import { sendViaWhatsApp } from '@/lib/whatsapp';

const WhatsappMessenger: React.FC = () => {
    const { customers, settings } = useData();
    const storeName = settings?.storeName || 'Durgas Gold Covering & Textiles';
    const [template, setTemplate] = useState('offer');
    const [recipientType, setRecipientType] = useState<'customer' | 'direct'>('direct');
    const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
    const [directMobile, setDirectMobile] = useState('');
    const [message, setMessage] = useState(`Hello! New Gold Covering & Silk collections have arrived at ${storeName}. Visit us today for exclusive discounts!`);

    const handleSend = () => {
        let mobile = '';
        let customerName = 'Customer';
        if (recipientType === 'customer') {
            const customer = customers.find(c => c.id === selectedCustomerId);
            if (!customer || !customer.mobile) {
                toast.error('Please select a customer with a valid mobile number');
                return;
            }
            mobile = customer.mobile;
            customerName = customer.name;
        } else {
            if (!directMobile || directMobile.replace(/\D/g, '').length < 10) {
                toast.error('Please enter a valid 10-digit mobile number');
                return;
            }
            mobile = directMobile;
        }

        const personalized = message.replace(/\{Name\}/gi, customerName);
        const sent = sendViaWhatsApp(mobile, personalized);
        if (sent) {
            toast.success(`WhatsApp message opened for ${mobile}`);
        } else {
            toast.error('Failed to open WhatsApp');
        }
    };

    return (
        <div className="flex flex-col gap-6 max-w-4xl mx-auto">
            <div>
                <h1 className="text-3xl font-bold tracking-tight font-display text-primary">WhatsApp Marketing</h1>
                <p className="text-muted-foreground">Send bulk offers, reminders and festive wishes.</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card className="h-full">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Send className="h-5 w-5" /> Compose Broadcast
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Send To</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={recipientType === 'direct' ? 'default' : 'outline'}
                                    onClick={() => setRecipientType('direct')}
                                    className="h-8 text-xs"
                                >
                                    Direct Phone No.
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={recipientType === 'customer' ? 'default' : 'outline'}
                                    onClick={() => setRecipientType('customer')}
                                    className="h-8 text-xs"
                                >
                                    Select Customer ({customers.length})
                                </Button>
                            </div>
                        </div>

                        {recipientType === 'direct' ? (
                            <div className="space-y-1.5">
                                <Label className="text-xs">Customer Mobile Number *</Label>
                                <Input
                                    placeholder="e.g. 98424 00000"
                                    value={directMobile}
                                    onChange={(e) => setDirectMobile(e.target.value)}
                                    className="h-8 text-xs font-mono"
                                />
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                <Label className="text-xs">Choose Customer *</Label>
                                <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                                    <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="Search / select registered customer" />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-56">
                                        {customers.map((c) => (
                                            <SelectItem key={c.id} value={c.id}>
                                                {c.name} ({c.mobile})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label>Message Template</Label>
                            <Select value={template} onValueChange={(v) => {
                                setTemplate(v);
                                if (v === 'offer') setMessage(`Hello {Name}! Exclusive new jewelry & saree collections have arrived at *${storeName}*. Visit us today for special discounts! ✨`);
                                if (v === 'due') setMessage(`Dear {Name}, this is a gentle reminder regarding your pending balance at *${storeName}*. Please arrange for payment at your earliest convenience. Thank you! 🙏`);
                                if (v === 'festival') setMessage(`Wishing you and your family a very Happy and Prosperous Festive Season! 🪔 - *${storeName}*`);
                            }}>
                                <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="offer">New Offer / Collection</SelectItem>
                                    <SelectItem value="due">Payment Reminder</SelectItem>
                                    <SelectItem value="festival">Festival Greeting</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Message Content</Label>
                            <Textarea
                                className="min-h-[120px] text-xs"
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                            />
                            <p className="text-[11px] text-muted-foreground">Variables like <code>{'{Name}'}</code> are automatically replaced with the customer's name.</p>
                        </div>

                        <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2" onClick={handleSend}>
                            <MessageSquare className="h-4 w-4" /> Open in WhatsApp
                        </Button>
                    </CardContent>
                </Card>

                <div className="space-y-6">
                    <Card className="bg-muted/30">
                        <CardHeader>
                            <CardTitle>Preview</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="bg-white p-4 rounded-lg shadow-sm border max-w-sm mx-auto relative">
                                <div className="bg-green-100 p-2 rounded-lg rounded-tl-none inline-block max-w-[90%] text-sm">
                                    <p>{message}</p>
                                    <span className="text-[10px] text-gray-500 block text-right mt-1">10:05 AM</span>
                                </div>
                            </div>
                            <div className="mt-6 text-center text-sm text-muted-foreground">
                                <p>Estimated Reach: <strong>1,240 Customers</strong></p>
                                <p>Cost Estimate: <strong>₹0.00</strong> (if using desktop automation)</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Quick Actions</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-3">
                            <Button variant="outline" className="justify-start">
                                <Users className="mr-2 h-4 w-4" /> Sync Contacts from Phone
                            </Button>
                            <Button variant="outline" className="justify-start">
                                <Gift className="mr-2 h-4 w-4" /> Configure Birthday Auto-Wishes
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default WhatsappMessenger;
