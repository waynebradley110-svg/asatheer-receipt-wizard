import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek, subMonths, subWeeks } from "date-fns";
import { CalendarDays, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchAllMembers } from "@/lib/memberData";
import { activeDuringPeriod, academyDate, membershipCounts, MembershipRecord, shiftDate } from "@/lib/membershipMetrics";

export function MembershipActivityReport({ members }: { members?: MembershipRecord[] }) {
  const { t: uiText } = useTranslation();
  const today = academyDate();
  const [mode, setMode] = useState<"weekly" | "monthly">("monthly");
  const [selectedDate, setSelectedDate] = useState(today);
  const query = useQuery({ queryKey: ["membership-activity"], queryFn: fetchAllMembers, enabled: !members, staleTime: 30000 });
  const data = members ?? query.data ?? [];
  const counts = membershipCounts(data, today);
  const periods = useMemo(() => {
    const anchor = parseISO(selectedDate || today);
    return Array.from({ length: 6 }, (_, i) => {
      const date = mode === "monthly" ? subMonths(anchor, i) : subWeeks(anchor, i);
      const start = mode === "monthly" ? startOfMonth(date) : startOfWeek(date, { weekStartsOn: 1 });
      const end = mode === "monthly" ? endOfMonth(date) : endOfWeek(date, { weekStartsOn: 1 });
      const from = format(start, "yyyy-MM-dd");
      const to = format(end, "yyyy-MM-dd");
      return { from, to, label: mode === "monthly" ? format(start, "MMM yyyy") : `${format(start, "dd MMM")} – ${format(end, "dd MMM")}` };
    });
  }, [mode, selectedDate, today]);
  return (
    <section className="space-y-4" aria-label={uiText("Membership activity report")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarDays className="h-5 w-5 text-primary" />{uiText("Active Memberships")}</h2>
        <span className="text-sm text-muted-foreground">{uiText("As of ")}{uiText(format(parseISO(today), "dd MMM yyyy"))}{uiText(" · UAE")}</span>
      </div>
      {uiText(query.isError && !members ? (
        <div className="flex items-center gap-3 text-destructive">{uiText("Membership totals could not be loaded.")}<Button variant="outline" onClick={() => query.refetch()}><RefreshCw className="mr-2 h-4 w-4" />{uiText("Retry")}</Button></div>
      ) : query.isLoading && !members ? <p className="text-muted-foreground">{uiText("Loading memberships…")}</p> : <>
        <dl className="grid grid-cols-2 gap-4 border-y border-border py-4 lg:grid-cols-4">
          {uiText([
            ["Active Now", counts.active, today],
            ["Expired Last 7 Days", counts.expiredLast7, `${shiftDate(today, -7)} – ${shiftDate(today, -1)}`],
            ["Expiring Next 3 Days", counts.expiringNext3, `${shiftDate(today, 1)} – ${shiftDate(today, 3)}`],
            ["Expiring Today", counts.expiringToday, today],
          ].map(([title, value, range]) => <div key={title} className="min-w-0"><dt className="text-sm text-muted-foreground">{uiText(title)}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{uiText(value)}</dd><dd className="mt-1 text-xs text-muted-foreground">{uiText(range)}</dd></div>))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-medium">{uiText("Unique Active Members During Period")}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={mode === "weekly" ? "default" : "outline"} onClick={() => setMode("weekly")}>{uiText("Weekly")}</Button>
            <Button size="sm" variant={mode === "monthly" ? "default" : "outline"} onClick={() => setMode("monthly")}>{uiText("Monthly")}</Button>
            <Label htmlFor="membership-period-date" className="sr-only">{uiText("Period ending")}</Label>
            <Input id="membership-period-date" aria-label={uiText("Membership report date")} className="w-40" type="date" max={today} value={selectedDate} onChange={e => { if (e.target.value) setSelectedDate(e.target.value); }} />
          </div>
        </div>
        <Table>
          <TableHeader><TableRow><TableHead>{uiText("Period")}</TableHead><TableHead className="text-right">{uiText("All Members")}</TableHead><TableHead className="text-right">{uiText("Gym + PT")}</TableHead><TableHead className="text-right">{uiText("Ladies + Hanna PT")}</TableHead><TableHead className="text-right">{uiText("CrossFit")}</TableHead><TableHead className="text-right">{uiText("Football Academy")}</TableHead></TableRow></TableHeader>
          <TableBody>{uiText(periods.map(p => <TableRow key={p.from}><TableCell className="whitespace-nowrap font-medium">{uiText(p.label)}{uiText(p.to >= today && <span className="ml-2 text-xs text-muted-foreground">{uiText("to date")}</span>)}</TableCell>{uiText([undefined, "gym", "ladies_gym", "crossfit", "football_student"].map((zone, i) => <TableCell key={zone ?? "all"} className="text-right tabular-nums">{uiText(activeDuringPeriod(data, p.from, p.to, zone, today))}</TableCell>))}</TableRow>))}</TableBody>
        </Table>
      </>)}
    </section>
  );
}