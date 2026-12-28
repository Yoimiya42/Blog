import type { Metadata } from "next";

import { HomePrivacyPage, homeContent } from "@/features/home";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What the homepage collects, why, and for how long.",
  robots: { index: true, follow: true },
};

export default function Privacy() {
  return <HomePrivacyPage content={homeContent} />;
}
