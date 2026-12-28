import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

const readOwnerSession = vi.fn();

class RedirectSignal extends Error {}

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new RedirectSignal(path);
  },
  useRouter: () => ({}),
}));
vi.mock("@/features/auth/server/owner-session", () => ({
  readOwnerSession: () => readOwnerSession(),
}));

import { metadata as homeMetadata } from "@/app/(en)/(site)/page";
import { metadata as rootMetadata } from "@/app/(en)/layout";
import LoginPage, { metadata as loginMetadata } from "@/app/(en)/login/page";
import { adminAppMetadata } from "@/config/site";
import { homeContent } from "@/features/home";

const root = process.cwd();
const source = readFileSync(
  join(root, "public", adminAppMetadata.manifest),
  "utf8",
);
const manifest = JSON.parse(source);

describe("admin on the home screen (FR-ADMIN-15)", () => {
  beforeEach(() => readOwnerSession.mockReset());

  it("opens without browser controls on a page that works signed out", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/login");
    // Sign-in and the admin both stay inside the app.
    expect(manifest.scope).toBe("/");
  });

  it("does not identify the owner", () => {
    expect(manifest.name).toBe(adminAppMetadata.appleWebApp.title);
    expect(source.toLowerCase()).not.toContain(
      homeContent.identity?.name.toLowerCase(),
    );
  });

  it("uses the site icon files at their declared sizes", () => {
    for (const { src, sizes } of manifest.icons) {
      const png = readFileSync(join(root, "src", "app", src));

      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
    }
  });

  it("is offered by the admin and the sign-in page only", () => {
    const layout = readFileSync(
      join(root, "src", "app", "(en)", "(admin)", "admin", "layout.tsx"),
      "utf8",
    );

    expect(layout).toContain("...adminAppMetadata");
    expect(loginMetadata.manifest).toBe(adminAppMetadata.manifest);
    expect(rootMetadata.manifest).toBeUndefined();
    expect(homeMetadata.manifest).toBeUndefined();
  });

  it("sends a signed-in owner from the sign-in page to the admin", async () => {
    readOwnerSession.mockResolvedValue({ user: { role: "OWNER" } });

    await expect(LoginPage()).rejects.toThrow(new RedirectSignal("/admin"));
  });

  it("shows the sign-in form without a session", async () => {
    readOwnerSession.mockResolvedValue(null);

    await expect(LoginPage()).resolves.toBeTruthy();
  });
});
