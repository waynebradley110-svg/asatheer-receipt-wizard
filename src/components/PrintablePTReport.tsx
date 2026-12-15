import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { format } from "date-fns";
import "./PrintablePTReport.css";

interface PTSession {
  id: string;
  member_name: string;
  phone_number: string;
  subscription_plan: string;
  amount: number;
  payment_method: string;
  created_at: string;
  member_notes?: string | null;
  service_notes?: string | null;
}

interface CoachSummary {
  coachName: string;
  totalAmount: number;
  sessionCount: number;
  sessions: PTSession[];
}

interface PrintablePTReportProps {
  startDate: Date;
  endDate: Date;
  coachSummaries: CoachSummary[];
  totalRevenue: number;
  totalCoaches: number;
  totalSessions: number;
  reportType: "daily" | "monthly";
}

export const PrintablePTReport = ({
  startDate,
  endDate,
  coachSummaries,
  totalRevenue,
  totalCoaches,
  totalSessions,
  reportType,
}: PrintablePTReportProps) => {
  const { t: uiText } = useTranslation();
  const dateRangeText = reportType === "daily"
    ? format(startDate, "MMMM dd, yyyy")
    : `${format(startDate, "MMMM dd")} - ${format(endDate, "dd, yyyy")}`;

  return (
    <div className="printable-pt-report">
      {/* Header */}
      <div className="report-header">
        <h1>{uiText("ASATHEER SPORT ACADEMY")}</h1>
        <h2>{uiText("PT COACH COMMISSION REPORT")}</h2>
        <p className="date-range">{uiText(dateRangeText)}</p>
      </div>

      {/* Summary Section */}
      <div className="summary-section">
        <table className="summary-table">
          <tbody>
            <tr>
              <td className="summary-label">{uiText("Total PT Revenue:")}</td>
              <td className="summary-value">{uiText("AED ")}{uiText(totalRevenue.toFixed(2))}</td>
            </tr>
            <tr>
              <td className="summary-label">{uiText("Number of Coaches:")}</td>
              <td className="summary-value">{uiText(totalCoaches)}</td>
            </tr>
            <tr>
              <td className="summary-label">{uiText("Total Sessions:")}</td>
              <td className="summary-value">{uiText(totalSessions)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Coach Details */}
      {coachSummaries.length > 0 ? (
        <div className="coaches-section">
          {coachSummaries.map((coach, index) => (
            <div key={coach.coachName} className="coach-section">
              <div className="coach-header">
                <h3>{uiText("COACH: ")}{uiText(coach.coachName.toUpperCase())}</h3>
                <div className="coach-summary">
                  <span>{uiText(coach.sessionCount)}{uiText(" sessions")}</span>
                  <span className="coach-total">{uiText("Total: AED ")}{uiText(coach.totalAmount.toFixed(2))}</span>
                </div>
              </div>

              <table className="sessions-table">
                <thead>
                  <tr>
                    <th>{uiText("Member")}</th>
                    <th>{uiText("Plan")}</th>
                    <th className="amount-col">{uiText("Amount")}</th>
                    <th>{uiText("Date")}</th>
                    <th>{uiText("Notes")}</th>
                  </tr>
                </thead>
                <tbody>
                  {coach.sessions.map((session) => (
                    <tr key={session.id}>
                      <td>{uiText(session.member_name)}</td>
                      <td>{uiText(session.subscription_plan.replace(/_/g, ' '))}</td>
                      <td className="amount-col">{uiText(session.amount.toFixed(2))}</td>
                      <td>{uiText(format(new Date(session.created_at), "MMM dd, yyyy"))}</td>
                      <td className="notes-col">
                        {uiText([session.member_notes, session.service_notes]
                          .filter(Boolean)
                          .join(' | ') || '-')}
                      </td>
                    </tr>
                  ))}
                  <tr className="subtotal-row">
                    <td colSpan={2} className="subtotal-label">{uiText("Coach Subtotal:")}</td>
                    <td className="amount-col subtotal-amount">
                      {uiText(coach.totalAmount.toFixed(2))}
                    </td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ) : (
        <div className="no-data">
          <p>{uiText("No PT sessions found for the selected date range")}</p>
        </div>
      )}

      {/* Grand Total */}
      <div className="grand-total">
        <span className="grand-total-label">{uiText("GRAND TOTAL:")}</span>
        <span className="grand-total-amount">{uiText("AED ")}{uiText(totalRevenue.toFixed(2))}</span>
      </div>

      {/* Footer */}
      <div className="report-footer">
        <p>{uiText("Generated on ")}{uiText(format(new Date(), "MMMM dd, yyyy 'at' hh:mm a"))}</p>
      </div>
    </div>
  );
};