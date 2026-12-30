import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "BuildCost — House Estimator", description: "BOQ and construction quotation management for Pakistan." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
