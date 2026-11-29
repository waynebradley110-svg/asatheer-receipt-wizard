import { addDays, format, parseISO } from "date-fns";

export interface MembershipService {
  id?: string;
  zone: string;
  start_date?: string;
  expiry_date: string;
  is_active: boolean | null;
  freeze_status?: string | null;
  coach_name?: string | null;
  created_at?: string | null;
}

export interface MembershipRecord {
  id: string;
  created_at?: string | null;
  member_services?: MembershipService[];
}

/** Academy business dates, independent of the browser's timezone. */
export function academyDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export const shiftDate = (day: string, days: number) => format(addDays(parseISO(day), days), "yyyy-MM-dd");
export const daysToExpiry = (expiry: string, today = academyDate()) =>
  Math.round((Date.parse(expiry) - Date.parse(today)) / 86400000);

export function isServiceCurrent(s: MembershipService, today = academyDate()) {
  return s.is_active === true && (!s.start_date || s.start_date <= today) && s.expiry_date >= today;
}

export function isServiceActive(s: MembershipService, today = academyDate()) {
  return isServiceCurrent(s, today) && s.freeze_status !== "frozen" && s.freeze_status !== "suspended";
}

export function membershipStatus(m: MembershipRecord, today = academyDate()) {
  if (m.member_services?.some(s => isServiceActive(s, today))) return "active";
  if (m.member_services?.some(s => isServiceCurrent(s, today))) return "frozen";
  return "expired";
}

export function belongsToZone(s: MembershipService, zone: string) {
  // Existing coach values include Hana, Hanna, and "coach Hanna".
  const hanna = /^(?:coach\s+)?han{1,2}a$/i.test((s.coach_name ?? "").trim());
  if (zone === "gym") return s.zone === "gym" || (s.zone === "pt" && !hanna);
  if (zone === "ladies_gym") return s.zone === "ladies_gym" || (s.zone === "pt" && hanna);
  return s.zone === zone;
}

export function zoneMembershipCounts(members: MembershipRecord[], zone: string, today = academyDate()) {
  const history = members.filter(m => m.member_services?.some(s => belongsToZone(s, zone)));
  const active = history.filter(m => m.member_services?.some(s => belongsToZone(s, zone) && isServiceActive(s, today))).length;
  const frozen = history.filter(m => !m.member_services?.some(s => belongsToZone(s, zone) && isServiceActive(s, today)) &&
    m.member_services?.some(s => belongsToZone(s, zone) && isServiceCurrent(s, today))).length;
  return { total: history.length, active, frozen, expired: history.length - active - frozen };
}

export function membershipCounts(members: MembershipRecord[], today = academyDate()) {
  const active = members.filter(m => membershipStatus(m, today) === "active").length;
  const frozen = members.filter(m => membershipStatus(m, today) === "frozen").length;
  const latest = (m: MembershipRecord) => (m.member_services ?? []).filter(s => s.is_active === true);
  const expiredLast7 = members.filter(m => membershipStatus(m, today) === "expired" &&
    latest(m).some(s => s.expiry_date >= shiftDate(today, -7) && s.expiry_date < today)).length;
  const expiring = (from: string, to: string) => members.filter(m =>
    latest(m).some(s => isServiceActive(s, today) && s.expiry_date >= from && s.expiry_date <= to)).length;
  return {
    total: members.length, active, frozen, expired: members.length - active - frozen,
    expiredLast7, expiringNext3: expiring(shiftDate(today, 1), shiftDate(today, 3)),
    expiringToday: expiring(today, today), expiringThisWeek: expiring(today, shiftDate(today, 7)),
  };
}

/** Unique people active at any point in the selected period, not sales or service rows. */
export function activeDuringPeriod(members: MembershipRecord[], from: string, to: string, zone?: string, today = academyDate()) {
  const end = to < today ? to : today;
  return members.filter(m => (m.member_services ?? []).some(s => {
    if (zone && !belongsToZone(s, zone)) return false;
    if (!s.start_date || s.start_date > end || s.expiry_date < from) return false;
    if (s.freeze_status === "frozen" || s.freeze_status === "suspended") return false;
    // A superseded service remains part of history up to its replacement's start date.
    const replacement = (m.member_services ?? []).filter(next => next.zone === s.zone &&
      next.created_at && s.created_at && next.created_at > s.created_at)
      .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""))[0];
    if (!s.is_active && !replacement) return false;
    return !replacement?.start_date || replacement.start_date > from;
  })).length;
}

export function normalizePhone(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00971")) digits = digits.slice(5);
  else if (digits.startsWith("971")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export function phoneMatches(phone: string, search: string) {
  if (!/^[+\d\s()-]+$/.test(search.trim())) return false;
  const query = normalizePhone(search);
  return query.length > 0 && normalizePhone(phone).includes(query);
}