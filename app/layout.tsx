import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Trip Mate | Christmas 2026 – Kochi",
  description: "Trip Mate shared trip fund, budget tracker and UPI contribution register for Christmas 2026 in Kochi."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
