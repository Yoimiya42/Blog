/** Hosts that Apple shares songs from. */
const HOSTS = ["music.apple.com", "geo.music.apple.com", "itunes.apple.com"];
const SONG_ID = /^[1-9]\d{4,14}$/;

/** The id in one link; null for an album, a playlist, or another site. */
function readSongId(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (!HOSTS.includes(url.hostname)) return null;

  // An album address names its song in `i`; a song address ends in it.
  const id =
    url.searchParams.get("i") ??
    (/\/song\//.test(url.pathname) ? url.pathname.split("/").at(-1) : null);
  return id && SONG_ID.test(id) ? id : null;
}

/**
 * Reads pasted Apple Music links (FR-LIFE-12). The page behind a link is never
 * opened (ADR-0046). Shared text may stand before a link; only a part that
 * looks like an address can be wrong.
 */
export function readSongLinks(text: string): {
  /** In the order pasted, each once. */
  ids: string[];
  /** Links that name no song. */
  refused: string[];
} {
  const links = text.match(/https?:\/\/[^\s"'<>，。]+/giu) ?? [];
  const ids = new Set<string>();
  const refused: string[] = [];
  for (const link of links) {
    const id = readSongId(link);
    if (id) ids.add(id);
    else refused.push(link);
  }

  return { ids: [...ids], refused };
}
