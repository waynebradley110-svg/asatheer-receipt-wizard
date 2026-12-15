import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import "./PrintableSalesReport.css";

interface Transaction {
  id: string;
  member_id: string;
  amount: number;
  payment_method: string;
  zone: string;
  subscription_plan: string;
  created_at: string;
  cashier_name: string | null;
  member_name?: string;
  cash_amount?: number;
  card_amount?: number;
  notes?: string | null;
  member_notes?: string | null;
  service_notes?: string | null;
}

interface ZoneSummary {
  zone: string;
  revenue: number;
  cash: number;
  card: number;
  online: number;
  salesCount: number;
  transactions: Transaction[];
}

interface PrintableSalesReportProps {
  startDate: Date;
  endDate: Date;
  zoneSummaries: ZoneSummary[];
  totalRevenue: number;
  totalCash: number;
  totalCard: number;
  totalOnline: number;
  reportType: "daily" | "monthly";
  headerNotes?: string;
  footerNotes?: string;
  adjustment?: {
    amount: number;
    reason: string;
  };
}

export const PrintableSalesReport = ({
  startDate,
  endDate,
  zoneSummaries,
  totalRevenue,
  totalCash,
  totalCard,
  totalOnline,
  reportType,
  headerNotes,
  footerNotes,
  adjustment,
}: PrintableSalesReportProps) => {
  const { t: uiText } = useTranslation();
  const getReportTitle = () => {
    if (reportType === "daily") {
      return `Daily Sales Report - ${format(startDate, "MMMM dd, yyyy")}`;
    }
    return `Monthly Sales Report - ${format(startDate, "MMMM yyyy")}`;
  };

  // Calculate adjusted total if adjustment exists
  const adjustedTotal = adjustment ? totalRevenue + adjustment.amount : totalRevenue;

  return (
    <div className="print-report bg-white text-black p-8">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold mb-2">{uiText("ASATHEER SPORT ACADEMY")}</h1>
        <h2 className="text-xl font-semibold mb-1">{uiText(getReportTitle())}</h2>
        <p className="text-sm text-gray-600">
          {uiText(reportType === "daily" 
            ? format(startDate, "MMMM dd, yyyy")
            : `${format(startDate, "MMMM dd")} - ${format(endDate, "MMMM dd, yyyy")}`)
          }
        </p>
      </div>

      {/* Admin Header Notes */}
      {uiText(headerNotes && (
        <div className="mb-6 bg-blue-50 border border-blue-200 p-4 rounded">
          <h3 className="font-semibold text-sm text-blue-800 mb-1">{uiText("Notes:")}</h3>
          <p className="text-sm text-blue-900 whitespace-pre-wrap">{uiText(headerNotes)}</p>
        </div>
      ))}

      {/* Summary Section */}
      <div className="mb-6 bg-gray-50 p-4 rounded">
        <h3 className="font-bold text-lg mb-3">{uiText("Summary")}</h3>
        <div className="space-y-1 text-sm">
          <p><span className="font-semibold">{uiText("Total Revenue:")}</span> {uiText(totalRevenue.toFixed(2))}{uiText(" AED")}</p>
          <p><span className="font-semibold">{uiText("Cash:")}</span> {uiText(totalCash.toFixed(2))}{uiText(" AED")}</p>
          <p><span className="font-semibold">{uiText("Card:")}</span> {uiText(totalCard.toFixed(2))}{uiText(" AED")}</p>
          <p><span className="font-semibold">{uiText("Online:")}</span> {uiText(totalOnline.toFixed(2))}{uiText(" AED")}</p>
          {uiText(adjustment && (
            <>
              <p className="text-orange-700">
                <span className="font-semibold">{uiText("Adjustment:")}</span> {uiText(adjustment.amount >= 0 ? '+' : '')}{uiText(adjustment.amount.toFixed(2))}{uiText(" AED")}{uiText(adjustment.reason && ` (${adjustment.reason})`)}
              </p>
              <p className="font-bold border-t pt-1 mt-1">
                <span className="font-semibold">{uiText("Adjusted Total:")}</span> {uiText(adjustedTotal.toFixed(2))}{uiText(" AED")}</p>
            </>
          ))}
          <p><span className="font-semibold">{uiText("Generated:")}</span> {uiText(format(new Date(), "MMM dd, yyyy HH:mm"))}</p>
        </div>
      </div>

      {/* Zone Summary Table */}
      <div className="mb-6 break-inside-avoid">
        <h3 className="font-bold text-lg mb-3">{uiText("Zone Summary")}</h3>
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-100">
              <TableHead className="font-bold text-black">{uiText("Zone")}</TableHead>
              <TableHead className="font-bold text-black text-right">{uiText("Revenue (AED)")}</TableHead>
              <TableHead className="font-bold text-black text-right">{uiText("Cash (AED)")}</TableHead>
              <TableHead className="font-bold text-black text-right">{uiText("Card (AED)")}</TableHead>
              <TableHead className="font-bold text-black text-right">{uiText("Online (AED)")}</TableHead>
              <TableHead className="font-bold text-black text-right">{uiText("Sales")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {uiText(zoneSummaries.map((zone) => (
              <TableRow key={zone.zone} className={zone.salesCount === 0 ? "text-gray-400" : ""}>
                <TableCell className="font-medium">{uiText(zone.zone)}</TableCell>
                <TableCell className="text-right">{uiText(zone.revenue.toFixed(2))}</TableCell>
                <TableCell className="text-right">{uiText(zone.cash.toFixed(2))}</TableCell>
                <TableCell className="text-right">{uiText(zone.card.toFixed(2))}</TableCell>
                <TableCell className="text-right">{uiText(zone.online.toFixed(2))}</TableCell>
                <TableCell className="text-right">{uiText(zone.salesCount)}</TableCell>
              </TableRow>
            )))}
            <TableRow className="bg-gray-100 font-bold">
              <TableCell>{uiText("TOTAL")}</TableCell>
              <TableCell className="text-right">{uiText(totalRevenue.toFixed(2))}</TableCell>
              <TableCell className="text-right">{uiText(totalCash.toFixed(2))}</TableCell>
              <TableCell className="text-right">{uiText(totalCard.toFixed(2))}</TableCell>
              <TableCell className="text-right">{uiText(totalOnline.toFixed(2))}</TableCell>
              <TableCell className="text-right">
                {uiText(zoneSummaries.reduce((sum, z) => sum + z.salesCount, 0))}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      {/* Detailed Transactions by Zone */}
      <div className="space-y-6">
        <h3 className="font-bold text-lg mb-4">{uiText("Detailed Transactions by Zone")}</h3>
        {zoneSummaries.map((zone, index) => {
          // Show empty state for zones with no transactions
          if (zone.transactions.length === 0) {
            return (
              <div key={zone.zone} className="break-inside-avoid print-zone-section">
                <h4 className="font-semibold text-base mb-2 bg-gray-100 p-2 rounded">
                  {uiText(zone.zone)}{uiText(" - 0.00 AED")}</h4>
                <div className="text-sm text-gray-500 italic p-4 bg-gray-50 rounded border border-gray-200">{uiText("No ")}{uiText(zone.zone === "Football Court" ? "rentals" : "sales")}{uiText(" recorded for this period")}</div>
              </div>
            );
          }
          
          return (
            <div key={zone.zone} className="break-inside-avoid print-zone-section">
              <h4 className="font-semibold text-base mb-2 bg-gray-100 p-2 rounded">
                {uiText(zone.zone)}{uiText(" - ")}{uiText(zone.revenue.toFixed(2))}{uiText(" AED (")}{uiText(zone.transactions.length)}{uiText(" transactions)")}</h4>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="font-semibold text-black">{uiText("Item/Service")}</TableHead>
                    <TableHead className="font-semibold text-black text-right">{uiText("Amount")}</TableHead>
                    <TableHead className="font-semibold text-black text-right">{uiText("Cash")}</TableHead>
                    <TableHead className="font-semibold text-black text-right">{uiText("Card")}</TableHead>
                    <TableHead className="font-semibold text-black">{uiText("Payment")}</TableHead>
                    <TableHead className="font-semibold text-black">{uiText("Member")}</TableHead>
                    <TableHead className="font-semibold text-black">{uiText("Cashier")}</TableHead>
                    <TableHead className="font-semibold text-black">{uiText("Notes")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zone.transactions.map((transaction) => (
                    <TableRow key={transaction.id} className="text-sm">
                      <TableCell>{uiText(transaction.subscription_plan)}</TableCell>
                      <TableCell className="text-right font-medium">{uiText(Number(transaction.amount).toFixed(2))}</TableCell>
                      <TableCell className="text-right">
                        {uiText(transaction.payment_method === 'mixed' 
                          ? Number(transaction.cash_amount || 0).toFixed(2)
                          : transaction.payment_method === 'cash' 
                            ? Number(transaction.amount).toFixed(2) 
                            : '-')
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        {uiText(transaction.payment_method === 'mixed'
                          ? Number(transaction.card_amount || 0).toFixed(2)
                          : transaction.payment_method === 'card'
                            ? Number(transaction.amount).toFixed(2)
                            : '-')
                        }
                      </TableCell>
                      <TableCell className="capitalize">{uiText(transaction.payment_method)}</TableCell>
                      <TableCell>{uiText(transaction.member_name || '-')}</TableCell>
                      <TableCell>{transaction.cashier_name || '-'}</TableCell>
                      <TableCell className="text-xs">
                        {[
                          transaction.member_notes,
                          transaction.service_notes,
                          transaction.notes
                        ].filter(Boolean).join(' | ') || '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-gray-50 font-semibold">
                    <TableCell>{uiText("Subtotal")}</TableCell>
                    <TableCell className="text-right">{uiText(zone.revenue.toFixed(2))}</TableCell>
                    <TableCell className="text-right">{uiText(zone.cash.toFixed(2))}</TableCell>
                    <TableCell className="text-right">{uiText(zone.card.toFixed(2))}</TableCell>
                    <TableCell colSpan={4}></TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          );
        })}
      </div>

      {/* Admin Footer Notes */}
      {uiText(footerNotes && (
        <div className="mt-6 bg-gray-50 border border-gray-200 p-4 rounded">
          <h3 className="font-semibold text-sm text-gray-700 mb-1">{uiText("Additional Notes:")}</h3>
          <p className="text-sm text-gray-800 whitespace-pre-wrap">{uiText(footerNotes)}</p>
        </div>
      ))}
    </div>
  );
};
