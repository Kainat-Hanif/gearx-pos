import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GearX POS - Bike Spare Parts System",
  description: "Point of Sale and Inventory Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* CHANGES APPLIED HERE: Zero-flash theme loader before React hydration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var savedTheme = localStorage.getItem('gearx_theme');
                  var theme = savedTheme || 'light'; // FIX: default light, dark only via the toggle
                  document.documentElement.setAttribute('data-theme', theme);
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#FFFBF5] text-neutral-800 min-h-screen flex`}
      >
        {/* Left Sidebar */}
        {/* FIX: Sidebar uses usePathname(); with cacheComponents on, Next.js needs it inside Suspense */}
        <Suspense fallback={null}>
          <Sidebar />
        </Suspense>

        {/* Main Content Area */}
        <main className="flex-1 min-h-screen p-8 overflow-y-auto">
          {children}
        </main>
      </body>
    </html>
  );
}