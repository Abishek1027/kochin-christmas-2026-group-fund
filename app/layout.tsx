import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Christmas Group Fund",
  description: "Shared Christmas trip fund and budget tracker"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
