import { runInNewContext } from "node:vm";

import { describe, expect, it, vi } from "vitest";

import {
  missingFilesScript,
  RELOAD_DELAYS_MS,
  RELOAD_WINDOW_MS,
} from "@/lib/missing-files";

const ORIGIN = "https://a.test";
const CHUNK = `${ORIGIN}/_next/static/chunks/a.js`;

/** One tab. `load` runs the script as a fresh page would. */
function openTab({ online = true, storage = true, failedBefore = "" } = {}) {
  const stored = new Map<string, string>();
  const reload = vi.fn();
  let now = 1_000_000;
  let timers: { at: number; run: () => void }[] = [];

  return {
    reload,
    goOffline() {
      online = false;
    },
    async wait(ms: number) {
      now += ms;
      const due = timers.filter(({ at }) => at <= now);
      timers = timers.filter(({ at }) => at > now);
      for (const { run } of due) run();
      // The probe that comes before a reload.
      await new Promise(setImmediate);
    },
    load() {
      const listeners: Record<string, (event: unknown) => void> = {};
      timers = [];
      runInNewContext(missingFilesScript, {
        Date: { now: () => now },
        location: { origin: ORIGIN, reload },
        addEventListener: (type: string, run: (event: unknown) => void) => {
          listeners[type] = run;
        },
        setTimeout: (run: () => void, ms: number) =>
          timers.push({ at: now + ms, run }),
        sessionStorage: {
          getItem: (key: string) => stored.get(key) ?? null,
          setItem: (key: string, value: string) => {
            if (!storage) throw new Error("blocked");
            stored.set(key, value);
          },
        },
        fetch: async () => {
          if (!online) throw new TypeError("offline");
          return { status: 404 };
        },
        performance: {
          getEntriesByType: () =>
            failedBefore ? [{ name: failedBefore, responseStatus: 404 }] : [],
        },
      });

      return {
        type: () => listeners.input({}),
        /** An element that failed. */
        fail(url = CHUNK, tagName = "SCRIPT") {
          listeners.error({
            target:
              tagName === "SCRIPT"
                ? { tagName, src: url }
                : { tagName, href: url },
          });
        },
      };
    },
  };
}

describe("missing script files (ADR-0050)", () => {
  it("reloads after a pause, once for all files of a page", async () => {
    const tab = openTab();
    const page = tab.load();
    page.fail();
    page.fail(`${ORIGIN}/_next/static/css/a.css`, "LINK");

    await tab.wait(RELOAD_DELAYS_MS[0] - 1);
    expect(tab.reload).not.toHaveBeenCalled();
    await tab.wait(1);
    expect(tab.reload).toHaveBeenCalledTimes(1);
  });

  it("sees a file that failed before it ran", async () => {
    const tab = openTab({ failedBefore: CHUNK });
    tab.load();
    await tab.wait(RELOAD_DELAYS_MS[0]);
    expect(tab.reload).toHaveBeenCalledTimes(1);
  });

  it("gives up on a file that stays missing, and starts afresh later", async () => {
    const tab = openTab();
    for (let load = 0; load < 10; load += 1) {
      tab.load().fail();
      await tab.wait(Math.max(...RELOAD_DELAYS_MS));
    }
    // Ten loads in the time of one deploy and a half: two rounds at most.
    expect(tab.reload.mock.calls.length).toBeLessThanOrEqual(
      RELOAD_DELAYS_MS.length * 2,
    );

    tab.reload.mockClear();
    await tab.wait(RELOAD_WINDOW_MS);
    tab.load().fail();
    await tab.wait(RELOAD_DELAYS_MS[0]);
    expect(tab.reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads over typed text, also when it is typed meanwhile", async () => {
    const tab = openTab();
    const before = tab.load();
    before.type();
    before.fail();
    await tab.wait(60_000);

    const meanwhile = tab.load();
    meanwhile.fail();
    meanwhile.type();
    await tab.wait(60_000);
    expect(tab.reload).not.toHaveBeenCalled();
  });

  it("stays put when the connection goes during the pause", async () => {
    const tab = openTab();
    tab.load().fail();
    await tab.wait(RELOAD_DELAYS_MS[0] - 1);
    tab.goOffline();
    await tab.wait(60_000);
    expect(tab.reload).not.toHaveBeenCalled();
  });

  it.each([
    ["without a connection", { online: false }, CHUNK, "SCRIPT"],
    ["without storage to count in", { storage: false }, CHUNK, "SCRIPT"],
    ["for a file of another site", {}, "https://b.test/a.js", "SCRIPT"],
    ["for a missing image", {}, CHUNK, "IMG"],
  ])("stays put %s", async (_name, options, url, tagName) => {
    const tab = openTab(options);
    tab.load().fail(url, tagName);
    await tab.wait(60_000);
    expect(tab.reload).not.toHaveBeenCalled();
  });
});
