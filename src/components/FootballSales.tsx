import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, Trash2, FileDown, Printer, Calendar, X, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { PrintableFootballReport } from "./PrintableFootballReport";
import html2canvas from "html2canvas";

interface FootballSale {
  id: string;
  sale_date: string;
  description: string;
  total_amount: number;
  cash_amount: number;
  card_amount: number;
  cashier_name: string | null;
  notes: string | null;
  created_at: string;
}

export function FootballSales() {
  const { t: uiText } = useTranslation();
  const [sales, setSales] = useState<FootballSale[]>([]);
  const [formData, setFormData] = useState({
    description: "",
    cash_amount: "",
    card_amount: "",
    cashier_name: "",
    notes: "",
    sale_date: format(new Date(), "yyyy-MM-dd"),
  });
  const [dailyTotals, setDailyTotals] = useState({ cash: 0, card: 0, total: 0 });
  const [deletingSale, setDeletingSale] = useState<string | null>(null);
  const [editingSale, setEditingSale] = useState<FootballSale | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    sale_date: "",
    description: "",
    cash_amount: "",
    card_amount: "",
    cashier_name: "",
    notes: "",
  });
  const { isAdmin } = useAuth();

  
  // Date filter state
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [showPrintView, setShowPrintView] = useState(false);
  const [showExportView, setShowExportView] = useState(false);

  useEffect(() => {
    fetchSales();
  }, []);

  const fetchSales = async () => {
    const { data, error } = await supabase
      .from("football_sales")
      .select("*")
      .order("sale_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(uiText("Failed to load football sales"));
      return;
    }

    setSales(data || []);
    calculateDailyTotals(data || []);
  };


  const calculateDailyTotals = (salesData: FootballSale[]) => {
    const today = format(new Date(), "yyyy-MM-dd");
    const todaySales = salesData.filter(s => s.sale_date === today);
    
    const cash = todaySales.reduce((sum, s) => sum + Number(s.cash_amount || 0), 0);
    const card = todaySales.reduce((sum, s) => sum + Number(s.card_amount || 0), 0);

    setDailyTotals({ cash, card, total: cash + card });
  };

  // Filtered sales based on date range
  const filteredSales = useMemo(() => {
    const fromStr = format(dateRange.from, "yyyy-MM-dd");
    const toStr = format(dateRange.to, "yyyy-MM-dd");
    return sales.filter(sale => sale.sale_date >= fromStr && sale.sale_date <= toStr);
  }, [sales, dateRange]);

  // Calculate totals for filtered sales
  const filteredTotals = useMemo(() => {
    const cash = filteredSales.reduce((sum, s) => sum + Number(s.cash_amount || 0), 0);
    const card = filteredSales.reduce((sum, s) => sum + Number(s.card_amount || 0), 0);
    return { cash, card, total: cash + card };
  }, [filteredSales]);

  const handleExportPDF = async () => {
    // Show the export element first
    setShowExportView(true);
    
    // Wait for render
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const element = document.getElementById('football-export-report');
    if (!element) {
      toast.error(uiText("Report not ready"));
      setShowExportView(false);
      return;
    }

    try {
      toast.loading("Generating PDF...");
      const canvas = await html2canvas(element, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
      });

      const link = document.createElement('a');
      link.download = `football-sales-${format(dateRange.from, 'yyyy-MM-dd')}-to-${format(dateRange.to, 'yyyy-MM-dd')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.dismiss();
      toast.success(uiText("Report exported successfully"));
    } catch (error) {
      console.error("Export error:", error);
      toast.dismiss();
      toast.error(uiText("Failed to export report"));
    } finally {
      setShowExportView(false);
    }
  };

  const handlePrint = () => {
    setShowPrintView(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cashAmount = parseFloat(formData.cash_amount || "0");
    const cardAmount = parseFloat(formData.card_amount || "0");

    if (!formData.description.trim()) {
      toast.error(uiText("Please enter description"));
      return;
    }

    if (cashAmount === 0 && cardAmount === 0) {
      toast.error(uiText("Please enter at least cash or card amount"));
      return;
    }

    try {
      console.log("[FOOTBALL SALES] Starting submission at", new Date().toISOString());
      console.log("[FOOTBALL SALES] Component: FootballSales.tsx");
      console.log("[FOOTBALL SALES] Target table: football_sales");
      
      // Check authentication first
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError || !user) {
        toast.error(uiText("Authentication required. Please log in."));
        console.error("[FOOTBALL SALES] Auth error:", authError);
        return;
      }

      console.log("[FOOTBALL SALES] User authenticated:", user.email);

      const totalAmount = cashAmount + cardAmount;

      const saleData = {
        description: formData.description.trim(),
        cash_amount: cashAmount,
        card_amount: cardAmount,
        cashier_name: formData.cashier_name?.trim() || null,
        notes: formData.notes?.trim() || null,
        sale_date: formData.sale_date,
        created_by: user.email || "system",
      };

      console.log("[FOOTBALL SALES] Inserting into football_sales table:", saleData);

      const { error } = await supabase.from("football_sales").insert(saleData as any);

      if (error) {
        console.error("[FOOTBALL SALES] ❌ Database error:", error);
        throw error;
      }

      console.log("[FOOTBALL SALES] ✅ Sale recorded successfully to football_sales table");
      toast.success(uiText("⚽ Football court sale recorded successfully!"));
      setFormData({
        description: "",
        cash_amount: "",
        card_amount: "",
        cashier_name: formData.cashier_name,
        notes: "",
        sale_date: format(new Date(), "yyyy-MM-dd"),
      });
      fetchSales();
    } catch (error) {
      console.error("Error recording sale:", error);
      toast.error(uiText("Failed to record sale. Please try again."));
    }
  };

  const handleDeleteSale = async (saleId: string) => {
    try {
      const { error } = await supabase
        .from('football_sales')
        .delete()
        .eq('id', saleId);
      
      if (error) throw error;
      
      toast.success(uiText("Sale deleted successfully"));
      fetchSales();
      setDeletingSale(null);
    } catch (error) {
      console.error('Error deleting sale:', error);
      toast.error(uiText("Failed to delete sale"));
    }
  };

  const openEditDialog = (sale: FootballSale) => {
    setEditingSale(sale);
    setEditForm({
      sale_date: sale.sale_date,
      description: sale.description,
      cash_amount: String(Number(sale.cash_amount || 0)),
      card_amount: String(Number(sale.card_amount || 0)),
      cashier_name: sale.cashier_name || "",
      notes: sale.notes || "",
    });
  };

  const handleUpdateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSale) return;

    const cashAmount = parseFloat(editForm.cash_amount || "0");
    const cardAmount = parseFloat(editForm.card_amount || "0");

    if (!editForm.description.trim()) {
      toast.error(uiText("Please enter description"));
      return;
    }
    if (cashAmount === 0 && cardAmount === 0) {
      toast.error(uiText("Please enter at least cash or card amount"));
      return;
    }

    setSavingEdit(true);
    try {
      const { error } = await supabase
        .from("football_sales")
        .update({
          sale_date: editForm.sale_date,
          description: editForm.description.trim(),
          cash_amount: cashAmount,
          card_amount: cardAmount,
          cashier_name: editForm.cashier_name?.trim() || null,
          notes: editForm.notes?.trim() || null,
        })
        .eq("id", editingSale.id);

      if (error) throw error;

      toast.success(uiText("Sale updated successfully"));
      setEditingSale(null);
      fetchSales();
    } catch (error) {
      console.error("Error updating sale:", error);
      toast.error(uiText("Failed to update sale"));
    } finally {
      setSavingEdit(false);
    }
  };


  return (
    <div className="space-y-6">
      <Card className="bg-[hsl(var(--football-light))] border-[hsl(var(--football))]">
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[hsl(var(--football))]">
                <Trophy className="h-6 w-6 text-[hsl(var(--football-foreground))]" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">{uiText("⚽ Football Court Sales")}</h2>
                <p className="text-muted-foreground">{uiText("Record football court rentals and tournament entries")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 no-print">
              <Button variant="outline" size="sm" onClick={handleExportPDF}>
                <FileDown className="h-4 w-4 mr-2" />{uiText("Export PDF")}</Button>
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-2" />{uiText("Print")}</Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Daily Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{uiText("Today's Cash")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {uiText(dailyTotals.cash.toFixed(2))}{uiText(" AED")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{uiText("Today's Card")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {uiText(dailyTotals.card.toFixed(2))}{uiText(" AED")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{uiText("Today's Total")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {uiText(dailyTotals.total.toFixed(2))}{uiText(" AED")}</div>
          </CardContent>
        </Card>
      </div>

      {/* Add Sale Form */}
      <Card className="border-[hsl(var(--football))]/30 bg-[hsl(var(--football-light))]/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[hsl(var(--football))]" />{uiText("Record New Football Court Sale")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sale_date">{uiText("Date *")}</Label>
                <Input
                  id="sale_date"
                  type="date"
                  value={formData.sale_date}
                  onChange={(e) => setFormData({ ...formData, sale_date: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">{uiText("Description *")}</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={uiText("e.g., Court Rental - 2 hours, Tournament Entry")}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cash_amount">{uiText("Cash Amount (AED)")}</Label>
                <Input
                  id="cash_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.cash_amount}
                  onChange={(e) => setFormData({ ...formData, cash_amount: e.target.value })}
                  placeholder={uiText("0.00")}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="card_amount">{uiText("Card Amount (AED)")}</Label>
                <Input
                  id="card_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.card_amount}
                  onChange={(e) => setFormData({ ...formData, card_amount: e.target.value })}
                  placeholder={uiText("0.00")}
                />
              </div>

              <div className="space-y-2">
                <Label>{uiText("Total Amount")}</Label>
                <div className="text-2xl font-bold text-primary">
                  {uiText((parseFloat(formData.cash_amount || "0") + parseFloat(formData.card_amount || "0")).toFixed(2))}{uiText(" AED")}</div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cashier_name">{uiText("Cashier Name")}</Label>
                <Input
                  id="cashier_name"
                  value={formData.cashier_name}
                  onChange={(e) => setFormData({ ...formData, cashier_name: e.target.value })}
                  placeholder={uiText("Optional")}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">{uiText("Notes")}</Label>
                <Input
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder={uiText("Optional")}
                />
              </div>
            </div>

            <Button type="submit" className="w-full bg-[hsl(var(--football))] hover:bg-[hsl(var(--football))]/90 text-[hsl(var(--football-foreground))]">
              <Trophy className="h-4 w-4 mr-2" />{uiText("Record Football Court Sale")}</Button>
          </form>
        </CardContent>
      </Card>

      {/* Sales History */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <CardTitle>{uiText("Sales History")}</CardTitle>
            <div className="flex items-center gap-2 no-print">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Calendar className="h-4 w-4" />
                    {uiText(format(dateRange.from, "MMM dd"))}{uiText(" - ")}{uiText(format(dateRange.to, "MMM dd, yyyy"))}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <CalendarComponent
                    mode="range"
                    selected={{ from: dateRange.from, to: dateRange.to }}
                    onSelect={(range) => {
                      if (range?.from && range?.to) {
                        setDateRange({ from: range.from, to: range.to });
                      } else if (range?.from) {
                        setDateRange({ from: range.from, to: range.from });
                      }
                    }}
                    numberOfMonths={2}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{uiText("Date")}</TableHead>
                <TableHead>{uiText("Description")}</TableHead>
                <TableHead>{uiText("Cash")}</TableHead>
                <TableHead>{uiText("Card")}</TableHead>
                <TableHead>{uiText("Total")}</TableHead>
                <TableHead>{uiText("Cashier")}</TableHead>
                <TableHead>{uiText("Notes")}</TableHead>
                {uiText(isAdmin && <TableHead>{uiText("Actions")}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell>{uiText(format(new Date(sale.sale_date), "dd/MM/yyyy"))}</TableCell>
                  <TableCell>{sale.description}</TableCell>
                  <TableCell className="font-semibold text-green-600">
                    {uiText(Number(sale.cash_amount || 0).toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell className="font-semibold text-blue-600">
                    {uiText(Number(sale.card_amount || 0).toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell className="font-semibold">
                    {uiText(Number(sale.total_amount).toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell>{sale.cashier_name || "-"}</TableCell>
                  <TableCell>{sale.notes || "-"}</TableCell>
                  {uiText(isAdmin && (
                    <TableCell>
                      <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEditDialog(sale)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>

                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" size="sm">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{uiText("Delete Sale")}</AlertDialogTitle>
                            <AlertDialogDescription>{uiText("Are you sure you want to delete this sale record? This action cannot be undone.")}</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{uiText("Cancel")}</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteSale(sale.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >{uiText("Delete")}</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      </div>
                    </TableCell>
                  ))}

                </TableRow>
              ))}
              {uiText(filteredSales.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">{uiText("No sales recorded for the selected period")}</TableCell>
                </TableRow>
              ))}
              {/* Totals Row */}
              {uiText(filteredSales.length > 0 && (
                <TableRow className="bg-muted/50 font-semibold">
                  <TableCell colSpan={2}>{uiText("Period Total (")}{uiText(filteredSales.length)}{uiText(" sales)")}</TableCell>
                  <TableCell className="text-green-600">{uiText(filteredTotals.cash.toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell className="text-blue-600">{uiText(filteredTotals.card.toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell>{uiText(filteredTotals.total.toFixed(2))}{uiText(" AED")}</TableCell>
                  <TableCell colSpan={isAdmin ? 3 : 2}></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Sale Dialog */}
      <Dialog open={!!editingSale} onOpenChange={(open) => !open && setEditingSale(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{uiText("Edit Football Sale")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateSale} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit_sale_date">{uiText("Date *")}</Label>
                <Input
                  id="edit_sale_date"
                  type="date"
                  value={editForm.sale_date}
                  onChange={(e) => setEditForm({ ...editForm, sale_date: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_description">{uiText("Description *")}</Label>
                <Input
                  id="edit_description"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_cash">{uiText("Cash Amount (AED)")}</Label>
                <Input
                  id="edit_cash"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editForm.cash_amount}
                  onChange={(e) => setEditForm({ ...editForm, cash_amount: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_card">{uiText("Card Amount (AED)")}</Label>
                <Input
                  id="edit_card"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editForm.card_amount}
                  onChange={(e) => setEditForm({ ...editForm, card_amount: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_cashier">{uiText("Cashier Name")}</Label>
                <Input
                  id="edit_cashier"
                  value={editForm.cashier_name}
                  onChange={(e) => setEditForm({ ...editForm, cashier_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_notes">{uiText("Notes")}</Label>
                <Input
                  id="edit_notes"
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="text-sm text-muted-foreground">{uiText("New Total:")}{uiText(" ")}
              <span className="font-bold text-primary">
                {uiText((parseFloat(editForm.cash_amount || "0") + parseFloat(editForm.card_amount || "0")).toFixed(2))}{uiText(" AED")}</span>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingSale(null)}>{uiText("Cancel")}</Button>
              <Button type="submit" disabled={savingEdit}>
                {uiText(savingEdit ? "Saving..." : "Save Changes")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>



      {/* Print View - shown during print using portal with print-root */}
      {uiText(showPrintView && createPortal(
        <div className="fixed inset-0 z-[99999] bg-white overflow-auto print-root">
          <div className="no-print sticky top-0 bg-white border-b p-4 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-lg">{uiText("⚽ Football Sales Report Preview")}</span>
            <div className="flex gap-2">
              <Button onClick={() => window.print()} className="bg-[hsl(var(--football))] hover:bg-[hsl(var(--football))]/90">
                <Printer className="h-4 w-4 mr-2" />{uiText("Print Now")}</Button>
              <Button variant="outline" onClick={() => setShowPrintView(false)}>
                <X className="h-4 w-4 mr-2" />{uiText("Close")}</Button>
            </div>
          </div>
          <PrintableFootballReport
            startDate={dateRange.from}
            endDate={dateRange.to}
            sales={filteredSales}
            totalCash={filteredTotals.cash}
            totalCard={filteredTotals.card}
            totalRevenue={filteredTotals.total}
          />
        </div>,
        document.body
      ))}

      {/* Export View - positioned off-screen but visible for html2canvas */}
      {uiText(showExportView && (
        <div 
          id="football-export-report" 
          className="fixed bg-white"
          style={{ left: '-9999px', top: 0, width: '1200px' }}
        >
          <PrintableFootballReport
            startDate={dateRange.from}
            endDate={dateRange.to}
            sales={filteredSales}
            totalCash={filteredTotals.cash}
            totalCard={filteredTotals.card}
            totalRevenue={filteredTotals.total}
          />
        </div>
      ))}
    </div>
  );
}
