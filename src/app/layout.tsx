import type { Metadata, Viewport } from "next";
import { Montserrat, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/Theme";

const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body" });
const display = Montserrat({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display-face" });

export const metadata: Metadata = {
  title: { default: "Gym Buddy", template: "%s · Gym Buddy" },
  description: "Tracking your progress bareng gym buddy",
  applicationName: "Gym Buddy",
  // iPhone: "Tambahkan ke Layar Utama" dibuka layar penuh seperti app
  appleWebApp: { capable: true, title: "Gym Buddy", statusBarStyle: "black-translucent" },
  icons: { icon: "/favicon-64.png", apple: "/apple-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b1a30",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: kelas "dark" dipasang skrip tema sebelum React jalan
    <html lang="id" className={`${body.variable} ${display.variable} dark h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
