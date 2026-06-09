import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "./theme-provider";

export const metadata: Metadata = {
  title: "FINSCOUT — AI Research Platform for Indian Annual Reports",
  description: "Search 52,000+ annual reports from BSE and NSE listed companies. AI-powered answers with citations from actual filings.",
  keywords: "annual reports, BSE, NSE, India, financial research, Ind AS, accounting policies, corporate governance",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
