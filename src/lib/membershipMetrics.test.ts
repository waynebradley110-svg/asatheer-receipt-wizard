import { describe, expect, test } from "bun:test";
import { academyDate, activeDuringPeriod, belongsToZone, isServiceActive, membershipCounts, normalizePhone, phoneMatches, zoneMembershipCounts, type MembershipRecord, type MembershipService } from "./membershipMetrics";
import { fetchAllPages } from "./memberData";

const today = "2026-11-29";
const service = (overrides: Partial<MembershipService> = {}): MembershipService => ({ zone: "gym", start_date: "2026-11-01", expiry_date: "2026-12-01", is_active: true, ...overrides });
const member = (id: string, services: MembershipService[]): MembershipRecord => ({ id, member_services: services });

describe("membership rules", () => {
  test("members expiring in one day remain active", () => expect(isServiceActive(service({ expiry_date: "2026-11-30" }), today)).toBe(true));
  test("one-day passes and same-day expiry remain active through UAE midnight", () => {
    expect(isServiceActive(service({ start_date: today, expiry_date: today }), academyDate(new Date("2026-11-29T19:59:59Z")))).toBe(true);
    expect(isServiceActive(service({ expiry_date: today }), academyDate(new Date("2026-11-29T20:00:00Z")))).toBe(false);
  });
  test("gym includes PT without double-counting people", () => {
    expect(zoneMembershipCounts([member("1", [service(), service({ zone: "pt", coach_name: "Karim" })]), member("2", [service({ zone: "pt", coach_name: "Sari" })])], "gym", today).active).toBe(2);
  });
  test("Hanna ladies PT is excluded from gym and included in ladies", () => {
    for (const name of ["Hanna", "Hana", "hana", "coach Hanna", " coach Hanna "]) {
      expect(belongsToZone(service({ zone: "pt", coach_name: name }), "gym")).toBe(false);
      expect(belongsToZone(service({ zone: "pt", coach_name: name }), "ladies_gym")).toBe(true);
    }
    expect(belongsToZone(service({ coach_name: "Hanna" }), "gym")).toBe(true);
  });
  test("expired last 7 days excludes old history of renewed members", () => {
    const data = [member("a", [service({ expiry_date: "2026-11-22" })]), member("b", [service({ expiry_date: "2026-11-28" })]), member("c", [service({ expiry_date: "2026-11-21" })]), member("d", [service({ expiry_date: "2026-11-24", is_active: false }), service()])];
    expect(membershipCounts(data, today).expiredLast7).toBe(2);
  });
  test("next 3 days is Nov 30 through Dec 2, with today counted separately", () => {
    const data = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map((expiry, i) => member(String(i), [service({ expiry_date: expiry })]));
    expect(membershipCounts(data, today).expiringNext3).toBe(3);
    expect(membershipCounts(data, today).expiringToday).toBe(1);
  });
  test("frozen, suspended and future memberships are not active", () => {
    expect(isServiceActive(service({ freeze_status: "frozen" }), today)).toBe(false);
    expect(isServiceActive(service({ freeze_status: "suspended" }), today)).toBe(false);
    expect(isServiceActive(service({ start_date: "2026-12-01" }), today)).toBe(false);
  });
  test("weekly active counts are unique people, including PT", () => {
    const data = [member("a", [service(), service({ zone: "pt" })]), member("b", [service({ expiry_date: "2026-11-24" })]), member("c", [service({ start_date: "2026-12-01" })])];
    expect(activeDuringPeriod(data, "2026-11-23", "2026-11-29", undefined, today)).toBe(2);
  });
  test("monthly active counts include superseded history only before replacement", () => {
    const data = [member("a", [service({ start_date: "2026-10-01", expiry_date: "2026-12-01", created_at: "2026-10-01", is_active: false }), service({ start_date: "2026-11-10", created_at: "2026-11-10" })])];
    expect(activeDuringPeriod(data, "2026-10-01", "2026-10-31", undefined, today)).toBe(1);
    expect(activeDuringPeriod(data, "2026-11-01", "2026-11-30", undefined, today)).toBe(1);
    expect(activeDuringPeriod(data, "2026-12-02", "2026-12-31", undefined, "2026-12-31")).toBe(0);
  });
  test("Rashed's local and international phone numbers match", () => {
    expect(normalizePhone("0506000559")).toBe(normalizePhone("+971506000559"));
    expect(phoneMatches("+971506000559", "0506000559")).toBe(true);
    expect(phoneMatches("0506000559", "+971506000559")).toBe(true);
    expect(phoneMatches("0506000559", "6000559")).toBe(true);
    expect(phoneMatches("0506000559", "Rashed")).toBe(false);
  });
  test("pagination returns all 1078 members, not only 1000", async () => {
    const rows = Array.from({ length: 1078 }, (_, id) => ({ id }));
    const result = await fetchAllPages(async (from, to) => ({ data: rows.slice(from, to + 1), error: null }));
    expect(result.length).toBe(1078);
    expect(result.at(-1)?.id).toBe(1077);
  });
  test("pagination fails rather than returning misleading partial counts", async () => {
    await expect(fetchAllPages(async from => from === 0 ? { data: Array(500).fill({ id: 1 }), error: null } : { data: null, error: new Error("unavailable") })).rejects.toThrow("unavailable");
  });
});