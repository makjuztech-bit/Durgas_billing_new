import { useState } from 'react';
import { toast } from 'sonner';
import { Customer } from '@/types';
import { useData } from '@/contexts/DataContext';

export function useCustomerService() {
  const { customers, addCustomer, updateCustomer } = useData();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    mobile: '',
    place: '',
    type: 'Retail',
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSaveCustomer = async () => {
    if (!newCustomer.name || !newCustomer.mobile) {
      toast.error('Name and Mobile are required');
      return;
    }

    try {
      if (editingId) {
        await updateCustomer(editingId, newCustomer);
        toast.success('Customer updated successfully');
      } else {
        await addCustomer(newCustomer as Omit<Customer, 'id' | 'totalPurchases' | 'visitCount' | 'createdDate'>);
        toast.success('Customer added successfully');
      }
    } catch (error: any) {
      toast.error(`Error saving customer: ${error.message}`);
    }

    setIsAddOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setNewCustomer({ name: '', mobile: '', place: '', type: 'Retail' });
    setEditingId(null);
  };

  const handleEdit = (customer: Customer) => {
    setNewCustomer({
      name: customer.name,
      mobile: customer.mobile,
      place: customer.place || '',
      type: customer.type || 'Retail',
    });
    setEditingId(customer.id);
    setIsAddOpen(true);
  };

  return {
    customers,
    newCustomer,
    setNewCustomer,
    editingId,
    isAddOpen,
    setIsAddOpen,
    handleSaveCustomer,
    resetForm,
    handleEdit,
  };
}
