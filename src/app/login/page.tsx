import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { adminAppMetadata } from "@/config/site";
import { LoginPanel, readOwnerSession } from "@/features/auth";

export const metadata: Metadata = {
  title: "Owner sign in",
  ...adminAppMetadata,
};

/** Also the entry of the home-screen app, so a signed-in owner passes through. */
export default async function LoginPage() {
  if (await readOwnerSession(await headers())) redirect("/admin");

  return (
    <main className="grid min-h-dvh place-items-center bg-muted px-5 py-10">
      <LoginPanel />
    </main>
  );
}
