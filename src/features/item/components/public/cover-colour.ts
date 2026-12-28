const SAMPLE = 12;

export interface CoverColour {
  colour: string;
  /** Black or white, whichever reads better on it: 4.58:1 at least. */
  ink: string;
}

/** Relative luminance (WCAG 2) of an sRGB colour. */
function luminance(rgb: readonly number[]): number {
  const [red, green, blue] = rgb.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Above this luminance black has more contrast than white. */
const INK_TURNS = 0.179;

export function inkOn(rgb: readonly number[]): "black" | "white" {
  return luminance(rgb) > INK_TURNS ? "black" : "white";
}

/** Hues that a person would call by one name, and one group for the greys. */
const HUES = 12;
const GREY = 24;

/** The group of a pixel. Red lies on both sides of 0, so the first is centred. */
function groupOf([red, green, blue]: readonly number[]): number {
  const top = Math.max(red, green, blue);
  const chroma = top - Math.min(red, green, blue);
  if (chroma < GREY) return HUES;
  const sector =
    top === red
      ? (green - blue) / chroma
      : top === green
        ? 2 + (blue - red) / chroma
        : 4 + (red - green) / chroma;
  return Math.round(((sector + 6) / 6) * HUES) % HUES;
}

/**
 * The colour a person would name a picture by: the mean of its strongest hue,
 * not of all, which would be brown. Colourful pixels weigh more than dull ones.
 * `data` is RGBA, as a canvas gives it.
 */
export function strongestColour(data: ArrayLike<number>): number[] {
  const groups = Array.from({ length: HUES + 1 }, () => [0, 0, 0, 0]);
  for (let at = 0; at < data.length; at += 4) {
    const pixel = [data[at], data[at + 1], data[at + 2]];
    const weight = Math.max(...pixel) - Math.min(...pixel) + 8;
    const group = groups[groupOf(pixel)];
    pixel.forEach((value, channel) => (group[channel] += value * weight));
    group[3] += weight;
  }
  const [red, green, blue, weight] = groups.reduce((best, group) =>
    group[3] > best[3] ? group : best,
  );
  return [red, green, blue].map((sum) => Math.round(sum / weight));
}

/** Null while the image loads, or when it cannot be read. */
export function colourOf(image: HTMLImageElement): CoverColour | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE;
  canvas.height = SAMPLE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  try {
    context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
    const rgb = strongestColour(
      context.getImageData(0, 0, SAMPLE, SAMPLE).data,
    );
    return { colour: `rgb(${rgb.join(" ")})`, ink: inkOn(rgb) };
  } catch {
    return null;
  }
}
