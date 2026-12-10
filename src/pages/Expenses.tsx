import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { collection, doc, addDoc, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { ExpenseFormCard } from '@/components/expenses/ExpenseFormCard';
import { ExpenseTable, ExpenseItem } from '@/components/expenses/ExpenseTable';

const Expenses: React.FC = () => {
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [type, setType] = useState('Tea/Coffee');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const q = query(collection(db, 'Expenses'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const exps: ExpenseItem[] = [];
      snapshot.forEach((doc) => {
        exps.push({ _id: doc.id, id: doc.id, ...doc.data() } as ExpenseItem);
      });
      setExpenses(exps);
    }, (error) => {
      console.error('Error fetching expenses:', error);
      toast.error('Failed to load expenses');
    });

    return () => unsubscribe();
  }, []);

  const handleAdd = async () => {
    if (!amount) return;

    try {
      const newExp = {
        type,
        amount: Number(amount),
        date,
        note,
      };
      await addDoc(collection(db, 'Expenses'), newExp);
      setAmount('');
      setNote('');
      toast.success('Expense recorded successfully');
    } catch (error: any) {
      console.error('Error adding expense:', error);
      toast.error(`Error saving expense: ${error.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'Expenses', id));
      toast.success('Expense deleted');
    } catch (error: any) {
      console.error('Error deleting expense:', error);
      toast.error(`Error deleting expense: ${error.message}`);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todayExpenses = expenses.reduce((s, e) => {
    const expenseDate = new Date(e.date).toISOString().split('T')[0];
    return s + (expenseDate === todayStr ? e.amount : 0);
  }, 0);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight font-display text-primary">Expense Tracker</h1>
        <p className="text-muted-foreground">Log and monitor shop operational and miscellaneous expenditures.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[350px_1fr]">
        {/* Entry Form Card */}
        <ExpenseFormCard
          type={type}
          setType={setType}
          amount={amount}
          setAmount={setAmount}
          date={date}
          setDate={setDate}
          note={note}
          setNote={setNote}
          onAdd={handleAdd}
        />

        {/* List & Metrics Column */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-primary/5 border-primary/20 shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs uppercase font-semibold text-muted-foreground">Today's Expenses</p>
                <p className="text-2xl font-bold font-mono text-primary mt-1">
                  ₹{todayExpenses.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>
            <Card className="border border-border/70 shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs uppercase font-semibold text-muted-foreground">Lifetime Total</p>
                <p className="text-2xl font-bold font-mono text-foreground mt-1">
                  ₹{totalExpenses.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Table */}
          <ExpenseTable expenses={expenses} onDelete={handleDelete} />
        </div>
      </div>
    </div>
  );
};

export default Expenses;
