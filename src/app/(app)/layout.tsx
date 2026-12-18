import Link from "next/link";
import { GlassWater, PersonStanding } from "lucide-react";
import { ThemeButton } from "@/components/Theme";
import { Logo } from "@/components/Brand";
import Navigation from "@/components/BottomNav";
import { isMaster, requireUser } from "@/lib/auth";
import { countIncomingInvites } from "@/lib/buddy";
import { q } from "@/lib/db";
import { isPremium } from "@/lib/premium";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const master = isMaster(user);
  const [invites, req] = await Promise.all([
    countIncomingInvites(user.username),
    master ? q<{ n: number }>(`SELECT count(*)::int AS n FROM premium_request WHERE status = 'pending'`) : Promise.resolve([{ n: 0 }]),
  ]);
  const requests = Number(req[0]?.n ?? 0);
  return (
    <>
      <Navigation name={user.display_name} invites={invites} premium={isPremium(user)} master={master} requests={requests} />
      <div className="md:pl-64">
        {/* Header HP */}
        <header className="sticky top-0 z-20 border-b border-slate-200/60 bg-[#f2f5fa]/95 pt-[env(safe-area-inset-top)] md:hidden dark:border-white/5 dark:bg-navy-950/95">
          <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2.5">
            <Link href="/">
              <Logo size={28} />
            </Link>
            <div className="flex items-center gap-2">
              <ThemeButton className="border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-navy-850 dark:text-slate-300" />
              <Link
                href="/minum"
                aria-label="Minum air"
                className="flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-sky-500 dark:border-white/10 dark:bg-navy-850 dark:text-sky-400"
              >
                <GlassWater className="size-[18px]" />
              </Link>
              <Link
                href="/komposisi"
                aria-label="Komposisi tubuh"
                className="flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-navy-850 dark:text-slate-300"
              >
                <PersonStanding className="size-[18px]" />
              </Link>
              <Link
                href="/profil"
                aria-label="Profil"
                className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-brand to-mint text-sm font-bold text-white"
              >
                {user.display_name[0]}
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-lg px-4 pb-32 pt-4 md:max-w-5xl md:px-8 md:pb-12 md:pt-8">
          {children}
        </main>
      </div>
    </>
  );
}
