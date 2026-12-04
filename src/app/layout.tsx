import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { AgentPanel } from "@/components/agent/AgentPanel";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SkyMate · AI-assisted flight booking", template: "%s · SkyMate" },
  description: "Search, book and track flights with an AI travel agent. Pay from your SkyMate wallet.",
};

export const viewport: Viewport = {
  themeColor: "#05203C",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${plexMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-mono">
        <SessionProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <AgentPanel />
          <Toaster
            position="top-center"
            richColors
            toastOptions={{ style: { fontFamily: "var(--font-plex-mono)", borderRadius: 14 } }}
          />
        </SessionProvider>
      </body>
    </html>
  );
}
