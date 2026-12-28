// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/item/server/item.actions", () => ({
  createItemAction: vi.fn(),
  updateItemAction: vi.fn(),
}));

import { ItemForm } from "@/features/item/components/item-form";
import {
  createItemAction,
  updateItemAction,
} from "@/features/item/server/item.actions";

describe("item form (FR-ADMIN-12)", () => {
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

  type FormProps = Parameters<typeof ItemForm>[0];
  const render = (item?: FormProps["item"]) =>
    act(async () =>
      root.render(
        createElement(ItemForm, { item, tagLimit: 10, tagSuggestions: [] }),
      ),
    );
  const field = (name: string) =>
    container.querySelector<HTMLInputElement>(`[name="${name}"]`);
  const type = (name: string, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(field(name), value);
      field(name)!.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const press = (text: string) =>
    act(async () => {
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === text)!
        .click();
    });
  const submit = () =>
    act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });

  it("scores with one tap and clears with a second", async () => {
    await render();
    await press("8");
    expect(field("score")!.value).toBe("8");

    await press("8");
    expect(field("score")!.value).toBe("");
  });

  it("asks for the date of the status and never hides a typed one", async () => {
    await render();
    expect(field("finishedOn")).not.toBeNull();
    expect(field("startedOn")).toBeNull();

    await press("In progress");
    expect(field("finishedOn")).toBeNull();
    await type("startedOn", "2025");

    await press("Done");
    expect(field("startedOn")!.value).toBe("2025");
    expect(field("finishedOn")).not.toBeNull();

    // Emptied while editing, the field stays until the status changes.
    await type("startedOn", "");
    expect(field("startedOn")).not.toBeNull();
    await press("Wishlist");
    expect(field("startedOn")).toBeNull();
    expect(field("city")).toBeNull();
  });

  it("keeps the text when a stale edit is refused", async () => {
    vi.mocked(updateItemAction).mockResolvedValue({
      fieldErrors: {},
      formError: "Changed somewhere else.",
    });
    const values = {
      type: "FILM",
      title: "Old",
      originalTitle: "",
      originalLanguage: "",
      creator: "",
      year: "",
      status: "DONE",
      score: "",
      recommendation: "",
      tags: "",
      startedOn: "",
      finishedOn: "",
      city: "",
    };
    await render({ id: "abc123def456", version: "7", values });
    await type("title", "Typed");
    await submit();

    const [id, , data] = vi.mocked(updateItemAction).mock.calls[0];
    expect([id, data.get("version"), data.get("title")]).toEqual([
      "abc123def456",
      "7",
      "Typed",
    ]);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Changed somewhere else.",
    );
    expect(field("title")!.value).toBe("Typed");
  });

  it("keeps the text without a connection, and shows a field error", async () => {
    vi.mocked(createItemAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await render();
    await type("title", "Offline");
    await submit();
    expect(container.textContent).toContain("Not sent.");
    expect(field("title")!.value).toBe("Offline");

    vi.mocked(createItemAction).mockResolvedValueOnce({
      fieldErrors: { finishedOn: "No such date." },
    });
    await submit();
    expect(field("title")!.value).toBe("Offline");
    expect(document.activeElement).toBe(field("finishedOn"));
  });
});
