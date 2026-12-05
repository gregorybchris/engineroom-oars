/** Image sizes offered for download, by width in pixels. Height follows the blade's shape. */
export const SIZES = [
  { key: "large", label: "Large", width: 1000, use: "For print and slides" },
  { key: "medium", label: "Medium", width: 200, use: "For pages with many oars" },
  { key: "small", label: "Small", width: 50, use: "For icons and lists" },
] as const;
export type Size = (typeof SIZES)[number];

/** Every EngineRoom SVG uses this frame. */
export const ASPECT = 39.7 / 75.4;
export const heightFor = (width: number) => Math.round(width * ASPECT);

export const fileName = (slug: string, size?: Size) => (size ? `${slug}-engineroom-${size.width}px.png` : `${slug}-engineroom.svg`);

/** Saves a blob under a file name. */
export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function fetchSvg(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load the design (${res.status})`);
  return res.text();
}

export async function downloadSvg(url: string, slug: string) {
  save(new Blob([await fetchSvg(url)], { type: "image/svg+xml" }), fileName(slug));
}

/** Draws the SVG at `width` pixels wide, with a see-through background, and saves it as a PNG. */
export async function renderPng(url: string, width: number): Promise<Blob> {
  const text = await fetchSvg(url);
  const src = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = heightFor(width);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser can't make images");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Could not make the image"))), "image/png"));
  } finally {
    URL.revokeObjectURL(src);
  }
}

export async function downloadPng(url: string, slug: string, size: Size) {
  save(await renderPng(url, size.width), fileName(slug, size));
}
