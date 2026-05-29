import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "Micro Mood • 30 seconds a day",
    template: "%s • Micro Mood",
  },
  description: "Discover your personal mood code. Beautiful, private mood tracking that lives entirely in your browser. No accounts. No cloud. Just you.",
  icons: {
    icon: "/favicon.ico",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Micro Mood",
  },
  openGraph: {
    title: "Micro Mood",
    description: "30 seconds a day. Discover your personal mood code. Fully private mood tracking that lives in your browser.",
    images: [{ url: "/og-image.png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Micro Mood",
    description: "30 seconds a day. Discover your personal mood code.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#121410" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <TooltipProvider>
          {children}
          <Toaster 
            position="top-center" 
            richColors 
            closeButton 
            className="pointer-events-auto"
            toastOptions={{
              classNames: {
                toast: "bg-card border-border text-foreground shadow-lg rounded-2xl",
              }
            }}
          />
        </TooltipProvider>
      </body>
    </html>
  );
}
