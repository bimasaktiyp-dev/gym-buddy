import { redirect } from "next/navigation";
import { Logo } from "@/components/Brand";
import ActionForm from "@/components/ActionForm";
import { gantiPassword, logout } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Ganti password" };

export default async function GantiPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-6">
        <Logo size={32} />
      </div>
      <h1 className="text-xl font-bold">Ganti password</h1>
      <p className="muted mb-4 text-sm">
        {user.must_change_password
          ? `Hai ${user.display_name}, ini login pertama. Ganti password awal dulu ya (minimal 8 karakter).`
          : "Minimal 8 karakter."}
      </p>
      <div className="card">
        <ActionForm action={gantiPassword} submitLabel="Simpan password baru">
          <div>
            <label className="label" htmlFor="lama">Password sekarang</label>
            <input id="lama" name="lama" type="password" className="input" autoComplete="current-password" required />
          </div>
          <div>
            <label className="label" htmlFor="baru">Password baru</label>
            <input id="baru" name="baru" type="password" className="input" autoComplete="new-password" minLength={8} required />
          </div>
          <div>
            <label className="label" htmlFor="ulang">Ulangi password baru</label>
            <input id="ulang" name="ulang" type="password" className="input" autoComplete="new-password" minLength={8} required />
          </div>
        </ActionForm>
      </div>
      <form action={logout} className="mt-4 text-center">
        <button className="muted text-sm underline">Keluar</button>
      </form>
    </main>
  );
}
