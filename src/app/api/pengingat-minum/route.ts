import { getCurrentUser } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";

/**
 * File kalender (.ics) berisi pengingat minum harian berulang.
 * Dibuka di iPhone/Android → "Tambahkan semua" ke Kalender → notifikasi muncul walau Gym Buddy tertutup.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Belum login." }, { status: 401 });

  const sp = new URL(req.url).searchParams;
  const clamp = (v: string | null, def: number, lo: number, hi: number) => {
    const n = Math.round(Number(v ?? def));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
  };
  const from = clamp(sp.get("mulai"), 8, 4, 12);
  const to = clamp(sp.get("sampai"), 20, from, 23);
  const every = clamp(sp.get("tiap"), 2, 1, 4);

  const date = todayJakarta().replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gym Buddy//Pengingat Minum//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Jakarta",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:WIB",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (let h = from; h <= to; h += every) {
    const hh = String(h).padStart(2, "0");
    lines.push(
      "BEGIN:VEVENT",
      `UID:gymbuddy-minum-${user.username}-${hh}@gymbuddy`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Jakarta:${date}T${hh}0000`,
      "DURATION:PT5M",
      "RRULE:FREQ=DAILY",
      "SUMMARY:💧 Minum air (Gym Buddy)",
      "DESCRIPTION:Minum 1 gelas lalu catat di Gym Buddy.",
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Waktunya minum air 💧",
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="pengingat-minum-gym-buddy.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
