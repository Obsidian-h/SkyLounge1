import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sky Lounge - Menü",
  description: "Sky Lounge Dijital Menü",
};

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f0f1a] to-[#1a1a2e]">
      {children}
    </div>
  );
}
