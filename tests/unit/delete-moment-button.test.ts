// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/features/moment/server/moment.actions", () => ({
  deleteMomentAction: vi.fn(),
}));

import { toast } from "@/components/ui/toast";
import { DeleteMomentButton } from "@/features/moment/components/delete-moment-button";
import { deleteMomentAction } from "@/features/moment/server/moment.actions";

afterEach(() => vi.unstubAllGlobals());

it("keeps the page when a delete does not reach the server", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(deleteMomentAction).mockRejectedValue(
    new TypeError("Failed to fetch"),
  );
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(async () =>
    root.render(
      createElement(DeleteMomentButton, {
        momentId: "a",
        returnTo: "/admin/moments",
      }),
    ),
  );
  await act(async () => container.querySelector("button")!.click());
  await act(async () =>
    [...document.querySelectorAll("button")]
      .find((button) => button.textContent === "Delete")!
      .click(),
  );

  expect(toast).toHaveBeenCalledWith(
    expect.stringMatching(/^Not deleted\./),
    "error",
  );
  expect(push).not.toHaveBeenCalled();
  expect(container.querySelector("button")).not.toBeNull();
  await act(async () => root.unmount());
});
