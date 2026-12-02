import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SwRegister } from "@/components/shared/ClientBits";

export const metadata: Metadata = {
  title: "WorldPulse AI",
  description: "Autonomous multilingual news intelligence with attributed summaries and source links.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
