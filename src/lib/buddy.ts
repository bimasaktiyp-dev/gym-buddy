import "server-only";
import { cache } from "react";
import { q } from "./db";

/** Maksimal gym buddy (yang sudah menerima + undangan keluar yang menunggu). */
export const MAX_BUDDIES = 5;

export type Person = { username: string; display_name: string };
export type Invite = Person & { id: number; created_at: string };

type Row = { id: number; from_user: string; to_user: string; status: string; created_at: string | Date; from_name: string; to_name: string };

export async function getBuddyState(me: string) {
  const rows = await q<Row>(
    `SELECT b.id, b.from_user, b.to_user, b.status, b.created_at, f.display_name AS from_name, t.display_name AS to_name
       FROM buddy_link b
       JOIN users f ON f.username = b.from_user
       JOIN users t ON t.username = b.to_user
      WHERE (b.from_user = $1 OR b.to_user = $1) AND b.status IN ('pending', 'accepted')
      ORDER BY b.created_at`,
    [me],
  );
  const iso = (d: string | Date) => new Date(d).toISOString();
  const incoming: Invite[] = rows
    .filter((r) => r.status === "pending" && r.to_user === me)
    .map((r) => ({ id: r.id, username: r.from_user, display_name: r.from_name, created_at: iso(r.created_at) }));
  const outgoing: Invite[] = rows
    .filter((r) => r.status === "pending" && r.from_user === me)
    .map((r) => ({ id: r.id, username: r.to_user, display_name: r.to_name, created_at: iso(r.created_at) }));
  const buddies: Invite[] = rows
    .filter((r) => r.status === "accepted")
    .map((r) =>
      r.from_user === me
        ? { id: r.id, username: r.to_user, display_name: r.to_name, created_at: iso(r.created_at) }
        : { id: r.id, username: r.from_user, display_name: r.from_name, created_at: iso(r.created_at) },
    );

  const linked = new Set(rows.map((r) => (r.from_user === me ? r.to_user : r.from_user)));
  const others = await q<Person>(`SELECT username, display_name FROM users WHERE username <> $1 ORDER BY display_name`, [me]);
  const candidates = others.filter((u) => !linked.has(u.username));

  return { incoming, outgoing, buddies, candidates, used: buddies.length + outgoing.length };
}

/** Undangan yang menunggu jawaban saya (ringan; dipakai layout & dashboard, sekali per request). */
export const getIncomingInvites = cache(async (me: string): Promise<Invite[]> => {
  const rows = await q<{ id: number; username: string; display_name: string; created_at: string | Date }>(
    `SELECT b.id, b.from_user AS username, u.display_name, b.created_at
       FROM buddy_link b JOIN users u ON u.username = b.from_user
      WHERE b.to_user = $1 AND b.status = 'pending' ORDER BY b.created_at`,
    [me],
  );
  return rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() }));
});

export async function countIncomingInvites(me: string) {
  return (await getIncomingInvites(me)).length;
}

/** Jumlah buddy aktif + undangan keluar yang menunggu. */
export async function slotsUsed(username: string) {
  const [r] = await q<{ n: number }>(
    `SELECT count(*)::int AS n FROM buddy_link
      WHERE (status = 'accepted' AND (from_user = $1 OR to_user = $1)) OR (status = 'pending' AND from_user = $1)`,
    [username],
  );
  return Number(r?.n ?? 0);
}

/** Ringkasan pemakaian AI (untuk master). */
export async function getAiUsage() {
  return q<{ month: string; username: string; model: string; photos: number; input: number; output: number }>(
    `SELECT to_char(at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS month, username, model,
            count(*)::int AS photos, sum(input_tokens)::int AS input, sum(output_tokens)::int AS output
       FROM ai_usage
      GROUP BY 1, 2, 3
      ORDER BY 1 DESC, 2`,
  );
}

/** Jatah foto AI hari ini (WIB). limit null = tanpa batas. */
export async function aiQuota(user: { username: string; role: string; ai_daily_limit: number | null }) {
  const [r] = await q<{ n: number }>(
    `SELECT count(*)::int AS n FROM ai_usage
      WHERE username = $1 AND at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta')`,
    [user.username],
  );
  const used = Number(r?.n ?? 0);
  const limit = user.role === "master" ? null : user.ai_daily_limit;
  return { used, limit, left: limit == null ? null : Math.max(0, limit - used) };
}
