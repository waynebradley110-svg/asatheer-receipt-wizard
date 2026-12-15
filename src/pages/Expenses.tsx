import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { getGenericError } from "@/lib/errorUtils";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Download, DollarSign, Pencil, Trash2, Receipt, TrendingDown, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import * as XLSX from 'xlsx';
import { cn } from "@/lib/utils";

const Expenses = () => {
  const { t: uiText } = useTranslation();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<any>(null);
  const [stats, setStats] = useState({
    totalBusiness: 0,
    totalOwner: 0,
  });
  const [formData, setFormData] = useState({
    category: "",
    description: "",
    amount: "",
    expense_date: new Date().toISOString().split('T')[0],
    notes: "",
  });

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("expense_date", { ascending: false });

    if (error) {
      toast.error(uiText("Error fetching expenses"));
    } else {
      setExpenses(data || []);
      calculateStats(data || []);
    }
  };

  const calculateStats = (expenseData: any[]) => {
    const totalBusiness = expenseData
      .filter(e => e.category === 'business')
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const totalOwner = expenseData
      .filter(e => e.category === 'owner')
      .reduce((sum, e) => sum + Number(e.amount), 0);

    setStats({ totalBusiness, totalOwner });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingExpense) {
        // Update existing expense
        const { error } = await supabase
          .from("expenses")
          .update({
            category: formData.category as 'business' | 'owner',
            description: formData.description,
            amount: parseFloat(formData.amount),
            expense_date: formData.expense_date,
            notes: formData.notes || null,
          })
          .eq("id", editingExpense.id);

        if (error) throw error;
        toast.success(uiText("Expense updated successfully!"));
      } else {
        // Insert new expense
        const { error } = await supabase
          .from("expenses")
          .insert([{
            category: formData.category as 'business' | 'owner',
            description: formData.description,
            amount: parseFloat(formData.amount),
            expense_date: formData.expense_date,
            notes: formData.notes || null,
          }]);

        if (error) throw error;
        toast.success(uiText("Expense added successfully!"));
      }

      setDialogOpen(false);
      resetForm();
      fetchExpenses();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, editingExpense ? "Error updating expense" : "Error adding expense")));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (expense: any) => {
    setFormData({
      category: expense.category,
      description: expense.description,
      amount: expense.amount.toString(),
      expense_date: expense.expense_date,
      notes: expense.notes || "",
    });
    setEditingExpense(expense);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!expenseToDelete) return;

    try {
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseToDelete.id);

      if (error) throw error;

      toast.success(uiText("Expense deleted successfully!"));
      setDeleteDialogOpen(false);
      setExpenseToDelete(null);
      fetchExpenses();
    } catch (error: any) {
      toast.error(uiText(getGenericError(error, "Error deleting expense")));
    }
  };

  const resetForm = () => {
    setFormData({
      category: "",
      description: "",
      amount: "",
      expense_date: new Date().toISOString().split('T')[0],
      notes: "",
    });
    setEditingExpense(null);
  };

  const exportToExcel = () => {
    // Prepare data for Excel
    const excelData = expenses.map(expense => ({
      'Date': new Date(expense.expense_date).toLocaleDateString(),
      'Category': expense.category === 'business' ? 'Business Expense' : 'Owner Expense',
      'Description': expense.description,
      'Amount (AED)': Number(expense.amount).toFixed(2),
      'Notes': expense.notes || '',
      'Created At': new Date(expense.created_at).toLocaleString(),
    }));

    // Add summary rows
    excelData.push({} as any); // Empty row
    excelData.push({
      'Date': '',
      'Category': 'SUMMARY',
      'Description': 'Total Business Expenses',
      'Amount (AED)': stats.totalBusiness.toFixed(2),
      'Notes': '',
      'Created At': '',
    } as any);
    excelData.push({
      'Date': '',
      'Category': 'SUMMARY',
      'Description': 'Total Owner Expenses',
      'Amount (AED)': stats.totalOwner.toFixed(2),
      'Notes': '',
      'Created At': '',
    } as any);
    excelData.push({
      'Date': '',
      'Category': 'SUMMARY',
      'Description': 'TOTAL EXPENSES',
      'Amount (AED)': (stats.totalBusiness + stats.totalOwner).toFixed(2),
      'Notes': '',
      'Created At': '',
    } as any);

    // Create worksheet
    const ws = XLSX.utils.json_to_sheet(excelData);

    // Set column widths
    ws['!cols'] = [
      { wch: 12 }, // Date
      { wch: 18 }, // Category
      { wch: 30 }, // Description
      { wch: 15 }, // Amount
      { wch: 20 }, // Notes
      { wch: 20 }, // Created At
    ];

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');

    // Generate filename with current date
    const filename = `Asatheer_Expenses_${new Date().toISOString().split('T')[0]}.xlsx`;

    // Save file
    XLSX.writeFile(wb, filename);
    toast.success(uiText("Expenses exported to Excel!"));
  };

  return (
    <div className="space-y-6 dashboard-section">
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-destructive/10 via-[hsl(var(--power))]/5 to-transparent p-8 border border-border/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 border-2 border-destructive/20">
              <Receipt className="h-8 w-8 text-destructive" />
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">{uiText("Expenses Management")}</h1>
              <p className="text-muted-foreground text-lg mt-1">{uiText("Track business and owner expenses")}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportToExcel}>
              <Download className="h-4 w-4 mr-2" />{uiText("Export to Excel")}</Button>
            <Dialog open={dialogOpen} onOpenChange={(open) => {
              setDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button className="bg-accent hover:bg-accent/90">
                  <Plus className="h-4 w-4 mr-2" />{uiText("Add Expense")}</Button>
              </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{uiText(editingExpense ? "Edit Expense" : "Add New Expense")}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="category">{uiText("Category *")}</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={uiText("Select category")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="business">{uiText("Business Expense")}</SelectItem>
                      <SelectItem value="owner">{uiText("Owner Expense")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">{uiText("Description *")}</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder={uiText("E.g., Equipment purchase, Utilities, etc.")}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount">{uiText("Amount (AED) *")}</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expense_date">{uiText("Expense Date *")}</Label>
                    <Input
                      id="expense_date"
                      type="date"
                      value={formData.expense_date}
                      onChange={(e) => setFormData({ ...formData, expense_date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">{uiText("Notes")}</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    placeholder={uiText("Additional details...")}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {uiText(loading ? (editingExpense ? "Updating..." : "Adding...") : (editingExpense ? "Update Expense" : "Add Expense"))}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-l-4 border-l-destructive/30 stat-card-hover">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{uiText("Business Expenses")}</CardTitle>
            <div className="p-2 rounded-lg bg-destructive/10">
              <TrendingDown className="h-5 w-5 text-destructive" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive stat-number">{uiText("AED ")}{uiText(stats.totalBusiness.toFixed(2))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[hsl(var(--power))]/30 stat-card-hover">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">{uiText("Owner Expenses")}</CardTitle>
            <div className="p-2 rounded-lg bg-[hsl(var(--power))]/10">
              <Wallet className="h-5 w-5 text-[hsl(var(--power))]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[hsl(var(--power))] stat-number">{uiText("AED ")}{uiText(stats.totalOwner.toFixed(2))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-l-4 border-l-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Receipt className="h-5 w-5 text-primary" />
            </div>{uiText("Expenses List")}</CardTitle>
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>{uiText("No expenses recorded yet")}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{uiText("Date")}</TableHead>
                  <TableHead>{uiText("Category")}</TableHead>
                  <TableHead>{uiText("Description")}</TableHead>
                  <TableHead className="text-right">{uiText("Amount")}</TableHead>
                  <TableHead>{uiText("Notes")}</TableHead>
                  <TableHead className="text-right">{uiText("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell>{uiText(new Date(expense.expense_date).toLocaleDateString())}</TableCell>
                    <TableCell>
                      <Badge variant={expense.category === 'business' ? 'destructive' : 'secondary'}
                        className={cn(
                          expense.category === 'business' 
                            ? "bg-destructive/90 text-white" 
                            : "bg-[hsl(var(--power))]/90 text-white"
                        )}
                      >
                        {uiText(expense.category === 'business' ? 'Business' : 'Owner')}
                      </Badge>
                    </TableCell>
                    <TableCell>{expense.description}</TableCell>
                    <TableCell className="text-right font-medium">{uiText("AED ")}{uiText(Number(expense.amount).toFixed(2))}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {expense.notes || '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(expense)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setExpenseToDelete(expense);
                            setDeleteDialogOpen(true);
                          }}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{uiText("Delete Expense?")}</AlertDialogTitle>
            <AlertDialogDescription>{uiText("Are you sure you want to delete this expense: \"")}{expenseToDelete?.description}{uiText("\"? This action cannot be undone.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{uiText("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >{uiText("Delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Expenses;