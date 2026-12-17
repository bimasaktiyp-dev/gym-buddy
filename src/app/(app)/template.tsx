/** Dipasang ulang tiap pindah halaman: konten masuk dengan animasi pendek. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
