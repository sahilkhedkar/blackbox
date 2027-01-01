import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Blackbox — Trade with a memory", description: "A virtual trading simulator that explains every decision." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
