import type { Metadata } from "next";

export const metadata: Metadata = { title: "Saved games" };

export default function SavedLayout({ children }: { children: React.ReactNode }) {
  return children;
}
