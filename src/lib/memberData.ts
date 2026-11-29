import { supabase } from "@/integrations/supabase/client";

/** Each request stays below the Data API row cap; fail rather than return partial totals. */
export async function fetchAllPages<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < size) return rows;
  }
}

export async function fetchAllMembers() {
  const [members, services] = await Promise.all([
    fetchAllPages((from, to) => supabase.from("members").select("*").order("id").range(from, to)),
    fetchAllPages((from, to) => supabase.from("member_services").select("*").order("id").range(from, to)),
  ]);
  const byMember = new Map<string, typeof services>();
  services.forEach(s => {
    const list = byMember.get(s.member_id) ?? [];
    list.push(s);
    byMember.set(s.member_id, list);
  });
  return members.map(m => ({ ...m, member_services: byMember.get(m.id) ?? [] }))
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}