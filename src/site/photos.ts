import { upload } from "@vercel/blob/client";

/** Photos larger than this on their long side are scaled down before upload. Smaller ones go up untouched. */
const MAX_SIDE = 4000;
const JPEG_QUALITY = 0.92;

/**
 * Scales a very large photo down to MAX_SIDE, as high-quality JPEG (PNG stays PNG, for drawings).
 * Returns the original if it's small enough, if the browser can't read it (HEIC in Chrome, say), or if shrinking doesn't help.
 */
export async function shrink(file: File): Promise<File> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file); // applies the photo's EXIF rotation
  } catch {
    return file;
  }
  const scale = MAX_SIDE / Math.max(bmp.width, bmp.height);
  if (scale >= 1) {
    bmp.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, JPEG_QUALITY));
  canvas.width = canvas.height = 0; // free the memory now; phones are tight on it
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]*$/, "") + (type === "image/png" ? ".png" : ".jpg");
  return new File([blob], name, { type, lastModified: file.lastModified });
}

/** A file name safe for a Blob path: letters, digits, dots and dashes. */
const safeName = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(-80) || "photo";

/**
 * Uploads photos to Vercel Blob, one at a time, and returns their addresses in the same order.
 * `onProgress` gets the share done so far, from 0 to 1.
 */
export async function uploadPhotos(files: File[], onProgress?: (done: number) => void): Promise<string[]> {
  const ready: File[] = [];
  for (const f of files) ready.push(await shrink(f));
  const total = ready.reduce((n, f) => n + f.size, 0) || 1;
  let before = 0;
  const urls: string[] = [];
  for (const f of ready) {
    const blob = await upload(`contact/${safeName(f.name)}`, f, {
      access: "public",
      handleUploadUrl: "/api/upload",
      contentType: f.type || undefined,
      multipart: f.size > 8 * 1024 * 1024,
      onUploadProgress: (p) => onProgress?.((before + p.loaded) / total),
    });
    before += f.size;
    onProgress?.(before / total);
    urls.push(blob.url);
  }
  return urls;
}
