// Small blurred previews (https://evanw.github.io/thumbhash/), shared by the hub's modules.
import { rgbaToThumbHash, thumbHashToDataURL } from "thumbhash";

const HASH_MAX_SIDE = 100;

function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

/** The ThumbHash of an image file, in base64. */
export async function thumbHashOf(image: Blob): Promise<string> {
  const bitmap = await createImageBitmap(image);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, HASH_MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the image");
    ctx.drawImage(bitmap, 0, 0, width, height);
    return toBase64(rgbaToThumbHash(width, height, ctx.getImageData(0, 0, width, height).data));
  } finally {
    bitmap.close();
  }
}

const decoded = new Map<string, string | null>();

/** The preview image (a small PNG data URL) for a ThumbHash, or null if it is invalid. */
export function thumbHashUrl(hash: string | null | undefined): string | null {
  if (!hash) return null;
  if (!decoded.has(hash)) {
    let url: string | null = null;
    try {
      url = thumbHashToDataURL(fromBase64(hash));
    } catch {
      // A damaged hash: no preview, the image still loads.
    }
    decoded.set(hash, url);
  }
  return decoded.get(hash)!;
}
