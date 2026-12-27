// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/moment/server/moment.actions", () => ({
  createMomentAction: vi.fn(),
  updateMomentAction: vi.fn(),
}));

import { MomentComposer } from "@/features/moment/components/moment-composer";
import {
  createMomentAction,
  updateMomentAction,
} from "@/features/moment/server/moment.actions";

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
      vi.fn(async () =>
        Response.json({ id: "photo-1", url: "/media/1.jpg" }, { status: 201 }),
      ),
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

describe("unsent moment text (FR-ADMIN-10)", () => {
  const moment = { id: "m1", version: "200", body: "Server", images: [] };
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = (edited?: typeof moment) =>
    act(async () =>
      root.render(createElement(MomentComposer, { upload, moment: edited })),
    );
  const text = () => container.querySelector("textarea")!;
  const store = (key: string, version: string, body: string) =>
    localStorage.setItem(
      `unsaved:moment:${key}`,
      JSON.stringify({ version, at: 1, data: { body, images: [] } }),
    );
  const type = (value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(text(), value);
      text().dispatchEvent(new Event("input", { bubbles: true }));
    });
  const submit = () =>
    act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
  const press = (label: string) =>
    act(async () => {
      [...document.querySelectorAll("button")]
        .find((button) => button.textContent === label)!
        .click();
    });

  it("survives a closed tab and is gone once the field is empty", async () => {
    await render();
    await type("On the train");
    await act(async () => window.dispatchEvent(new Event("pagehide")));
    await act(async () => root.unmount());

    root = createRoot(container);
    await render();
    expect(text().value).toBe("On the train");

    await type("");
    expect(localStorage.getItem("unsaved:moment:new")).toBeNull();
  });

  it("keeps the text on the page when posting without a connection", async () => {
    vi.mocked(createMomentAction).mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    await render();
    await type("Offline");
    await act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });

    expect(createMomentAction).toHaveBeenCalled();
    expect(text().value).toBe("Offline");
  });

  it("asks when the server is newer, and either answer settles it", async () => {
    store("m1", "100", "Device");
    await render(moment);
    expect(text().value).toBe("Server");
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      "Device",
    );

    await press("Keep the server’s");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(localStorage.getItem("unsaved:moment:m1")).toBeNull();

    await act(async () => root.unmount());
    store("m1", "100", "Device");
    root = createRoot(container);
    await render(moment);
    await press("Use this device’s");
    expect(text().value).toBe("Device");
  });

  it("is gone after an edit is saved, and kept when it is not", async () => {
    vi.mocked(updateMomentAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await render(moment);
    await type("Edited ");
    await act(async () => window.dispatchEvent(new Event("pagehide")));
    await submit();
    expect(localStorage.getItem("unsaved:moment:m1")).not.toBeNull();

    vi.mocked(updateMomentAction).mockResolvedValueOnce(
      undefined as unknown as Awaited<ReturnType<typeof updateMomentAction>>,
    );
    await submit();
    expect(localStorage.getItem("unsaved:moment:m1")).toBeNull();
  });

  it("takes no changes between sending and the answer", async () => {
    let answer!: (state: { fieldErrors: object; posted: number }) => void;
    vi.mocked(createMomentAction).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await render();
    await type("Sent text");
    await submit();
    expect(text().readOnly).toBe(true);

    await act(async () => answer({ fieldErrors: {}, posted: 1 }));
    expect(text().readOnly).toBe(false);
    expect(text().value).toBe("");
  });

  it("drops a copy the server already has", async () => {
    store("m1", "100", "Server");
    await render(moment);

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(localStorage.getItem("unsaved:moment:m1")).toBeNull();
  });
});
