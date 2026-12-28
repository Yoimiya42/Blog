const SAMPLE = 12;

/**
 * The colour a person would name a poster by: its pixels, weighted by how
 * colourful they are. Null while the image loads, or when it cannot be read.
 */
export function colourOf(image: HTMLImageElement): string | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE;
  canvas.height = SAMPLE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  try {
    context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
    const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE);
    const sum = [0, 0, 0];
    let weights = 0;
    for (let at = 0; at < data.length; at += 4) {
      const pixel = [data[at], data[at + 1], data[at + 2]];
      const weight = Math.max(...pixel) - Math.min(...pixel) + 8;
      pixel.forEach((value, channel) => (sum[channel] += value * weight));
      weights += weight;
    }
    return `rgb(${sum.map((value) => Math.round(value / weights)).join(" ")})`;
  } catch {
    return null;
  }
}
