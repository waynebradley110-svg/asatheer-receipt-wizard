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
    <section className="space-y-4" aria-label="Membership activity report">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarDays className="h-5 w-5 text-primary" />Active Memberships</h2>
        <span className="text-sm text-muted-foreground">As of {format(parseISO(today), "dd MMM yyyy")} · UAE</span>
      </div>
      {query.isError && !members ? (
        <div className="flex items-center gap-3 text-destructive">Membership totals could not be loaded.<Button variant="outline" onClick={() => query.refetch()}><RefreshCw className="mr-2 h-4 w-4" />Retry</Button></div>
      ) : query.isLoading && !members ? <p className="text-muted-foreground">Loading memberships…</p> : <>
        <dl className="grid grid-cols-2 gap-4 border-y border-border py-4 lg:grid-cols-4">
          {[
            ["Active Now", counts.active, today],
            ["Expired Last 7 Days", counts.expiredLast7, `${shiftDate(today, -7)} – ${shiftDate(today, -1)}`],
            ["Expiring Next 3 Days", counts.expiringNext3, `${shiftDate(today, 1)} – ${shiftDate(today, 3)}`],
            ["Expiring Today", counts.expiringToday, today],
          ].map(([title, value, range]) => <div key={title} className="min-w-0"><dt className="text-sm text-muted-foreground">{title}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd><dd className="mt-1 text-xs text-muted-foreground">{range}</dd></div>)}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-medium">Unique Active Members During Period</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={mode === "weekly" ? "default" : "outline"} onClick={() => setMode("weekly")}>Weekly</Button>
            <Button size="sm" variant={mode === "monthly" ? "default" : "outline"} onClick={() => setMode("monthly")}>Monthly</Button>
            <Label htmlFor="membership-period-date" className="sr-only">Period ending</Label>
            <Input id="membership-period-date" aria-label="Membership report date" className="w-40" type="date" max={today} value={selectedDate} onChange={e => { if (e.target.value) setSelectedDate(e.target.value); }} />
          </div>
        </div>
        <Table>
          <TableHeader><TableRow><TableHead>Period</TableHead><TableHead className="text-right">All Members</TableHead><TableHead className="text-right">Gym + PT</TableHead><TableHead className="text-right">Ladies + Hanna PT</TableHead><TableHead className="text-right">CrossFit</TableHead><TableHead className="text-right">Football Academy</TableHead></TableRow></TableHeader>
          <TableBody>{periods.map(p => <TableRow key={p.from}><TableCell className="whitespace-nowrap font-medium">{p.label}{p.to >= today && <span className="ml-2 text-xs text-muted-foreground">to date</span>}</TableCell>{[undefined, "gym", "ladies_gym", "crossfit", "football_student"].map((zone, i) => <TableCell key={zone ?? "all"} className="text-right tabular-nums">{activeDuringPeriod(data, p.from, p.to, zone, today)}</TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </>}
    </section>
  );
}