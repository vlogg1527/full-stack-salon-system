import type { Metadata, Viewport } from "next";
import { Kanit } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import AppShell from "@/components/AppShell";

const kanit = Kanit({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-kanit",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Mane Studio เมน สตูดิโอ — จองคิวร้านทำผมออนไลน์",
    template: "%s | Mane Studio",
  },
  description:
    "จองคิวทำผมออนไลน์ เลือกบริการ เลือกช่าง เลือกวันเวลาได้ทันที เข้าสู่ระบบด้วย Google, LINE, Facebook, Apple หรือ OTP ได้ทันที",
  applicationName: "Mane Studio",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Mane Studio",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  },
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

// ตั้งค่าโหมดมืด/สว่างก่อน paint เพื่อกันแฟลชสีขาวตอนเปิดหน้า (ค่าที่ผู้ใช้เลือกไว้ก่อนหน้า)
const themeScript = `(function(){try{var s=localStorage.getItem('mane-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={kanit.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
