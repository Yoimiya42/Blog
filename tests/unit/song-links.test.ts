import { describe, expect, it } from "vitest";

import { readSongLinks } from "@/features/item/song-links";

describe("song links (FR-LIFE-12)", () => {
  it("reads every shape of a shared song, in order and once", () => {
    const text = `分享 Automatic https://music.apple.com/cn/album/automatic/1444899395?i=1444899623
      https://music.apple.com/cn/song/%E5%AF%8C%E5%A3%AB%E5%B1%B1%E4%B8%8B/1490822088
      https://geo.music.apple.com/gb/album/yesterday/1441164524?i=1441164805&app=music，
      https://music.apple.com/hk/album/x/1444899395?i=1444899623&l=en`;
    expect(readSongLinks(text)).toEqual({
      ids: ["1444899623", "1490822088", "1441164805"],
      refused: [],
    });
  });

  it.each([
    "https://music.apple.com/cn/playlist/x/pl.u-abc",
    "https://music.apple.com/cn/album/first-love/1445054986",
    "https://evil.example/song/x/1444899623",
    "https://music.apple.com.evil.example/song/x/1444899623",
    "https://music.apple.com/cn/song/x/12;DROP",
  ])("refuses %s", (link) => {
    expect(readSongLinks(link)).toEqual({ ids: [], refused: [link] });
  });

  it("finds nothing in plain text", () => {
    expect(readSongLinks("Automatic 1444899623")).toEqual({
      ids: [],
      refused: [],
    });
  });
});
