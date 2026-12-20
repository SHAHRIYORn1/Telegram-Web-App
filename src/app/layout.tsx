import type { Metadata, Viewport } from "next";
import { Lora, Manrope } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-manrope",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-lora",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TaskinKitob | Kitoblar do'koni",
  description:
    "TaskinKitob — tanlangan kitoblar va tez yetkazib berish. Telegram Mini App orqali qulay buyurtma bering.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#F7F3EA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="uz"
      data-theme="light"
      data-font="md"
      suppressHydrationWarning
      className={`${manrope.variable} ${lora.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('taskinkitob_theme');if(['light','sand','sky','dark'].indexOf(t)<0)t='light';document.documentElement.setAttribute('data-theme',t);var f=localStorage.getItem('taskinkitob_fontsize');if(['sm','md','lg','xl'].indexOf(f)<0)f='md';document.documentElement.setAttribute('data-font',f);}catch(e){}})();`,
          }}
        />
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="font-sans antialiased text-cocoa-900 min-h-screen">
        {children}
      </body>
    </html>
  );
}
