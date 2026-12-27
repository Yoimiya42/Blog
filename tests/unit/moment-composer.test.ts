// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/moment/server/moment.actions", () => ({
  createMomentAction: vi.fn(),
  updateMomentAction: vi.fn(),
}));

import { MomentComposer } from "@/features/moment/components/moment-composer";

const upload = { path: "/api/media", altHeader: "x-alt", maxBytes: 1000 };

describe("moment composer on a phone (FR-MOMENT-05)", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = (focusOnOpen?: boolean) =>
    act(async () =>
      root.render(createElement(MomentComposer, { upload, focusOnOpen })),
    );
  const field = (label: string) =>
    container.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;

  it("opens the camera directly and keeps the library for several images", async () => {
    await render();

    expect(field("Photo from the camera").getAttribute("capture")).toBe(
      "environment",
    );
    expect(field("Images").multiple).toBe(true);
    expect(field("Images").hasAttribute("capture")).toBe(false);
  });

  it("uploads a photo from the camera and then allows posting", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "photo-1" }, { status: 201 })),
    );
    await render(false);
    const post = () => field("Post") as unknown as HTMLButtonElement;
    expect(post().disabled).toBe(true);

    const camera = field("Photo from the camera");
    Object.defineProperty(camera, "files", {
      value: [new File(["jpeg"], "image.jpg", { type: "image/jpeg" })],
    });
    await act(async () => {
      camera.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(
      container.querySelector<HTMLInputElement>('[name="mediaIds"]')!.value,
    ).toBe('["photo-1"]');
    expect(post().disabled).toBe(false);
  });

  it("does not take focus on the overview", async () => {
    await render(false);

    expect(document.activeElement).toBe(document.body);
  });
});
