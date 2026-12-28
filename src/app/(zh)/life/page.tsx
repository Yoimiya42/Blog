import type { Metadata } from "next";

import {
  getPublicItemService,
  KeepBehindCard,
  LifeHome,
} from "@/features/item";

export const metadata: Metadata = { title: "生活" };

/** The home of the life list (FR-LIFE-18). */
export default async function LifeHomePage() {
  const home = await (await getPublicItemService()).getHome();

  return (
    <KeepBehindCard path="/life" query={{}}>
      <LifeHome home={home} />
    </KeepBehindCard>
  );
}
