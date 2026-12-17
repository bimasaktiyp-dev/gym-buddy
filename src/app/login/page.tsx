import Image from "next/image";
import ActionForm from "@/components/ActionForm";
import { login } from "@/app/actions/auth";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 px-5 py-10">
      <div className="relative w-full max-w-sm">
        <div className="mb-8 text-center text-white">
          <Image src="/logo-mark.png" alt="" width={578} height={424} priority className="mx-auto h-24 w-auto drop-shadow-[0_10px_30px_rgba(47,128,237,0.35)]" />
          <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight">
            GYM <span className="text-[#5aa2ff]">BUDDY</span>
          </h1>
          <p className="mt-1 text-[11px] font-semibold tracking-[0.25em] text-white/55">TRACKING YOUR PROGRESS</p>
        </div>
        <div className="card p-5">
          <ActionForm action={login} submitLabel="Masuk" pendingLabel="Masuk...">
            <div>
              <label className="label" htmlFor="username">Username</label>
              <input id="username" name="username" className="input" autoComplete="username" autoCapitalize="none" required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
            </div>
          </ActionForm>
        </div>
        <p className="mt-6 text-center text-xs text-white/40">Khusus Bima & Winda</p>
      </div>
    </main>
  );
}
