import { rgbaToThumbHash } from "thumbhash";

/** A ThumbHash in base64 from RGBA pixels (the size may be at most 100 x 100). */
export function thumbHashFromRgba(width, height, rgba) {
  return Buffer.from(rgbaToThumbHash(width, height, rgba)).toString("base64");
}
