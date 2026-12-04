// Reading photos from the user's device: the date a photo was taken (EXIF
// DateTimeOriginal, JPEG only) and a small JPEG thumbnail. Browser only.
// Also `useCss`, the stylesheet loader the Photos modules share.

/** Loads one of the app's stylesheets once (index.html is shared, so apps add their own). */
export function useCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.append(link);
}

const IMAGE_NAME = /\.(jpe?g|png|gif|webp|avif|bmp|heic|heif|tiff?)$/i;

/** True for files that look like pictures. */
export const isImage = (file) => Boolean(file) && (file.type?.startsWith("image/") || IMAGE_NAME.test(file.name ?? ""));

/**
 * When the photo was taken, from its EXIF data, as epoch ms. Null when the file
 * is not a JPEG or carries no date. Reads at most the first 128 KB.
 */
export async function exifDate(file) {
  try {
    if (!/jpe?g/i.test(file.type) && !/\.jpe?g$/i.test(file.name ?? "")) return null;
    const v = new DataView(await file.slice(0, 131072).arrayBuffer());
    if (v.getUint16(0) !== 0xffd8) return null;
    let at = 2;
    while (at + 10 <= v.byteLength) {
      const marker = v.getUint16(at);
      if ((marker & 0xff00) !== 0xff00) return null;
      if (marker === 0xffda) return null; // image data starts: no EXIF before it
      const len = v.getUint16(at + 2);
      if (marker === 0xffe1 && v.getUint32(at + 4) === 0x45786966) return readTiff(v, at + 10); // "Exif"
      at += 2 + len;
    }
  } catch {
    /* odd or cut-off file: fall back to the file date */
  }
  return null;
}

function readTiff(v, base) {
  const little = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(base + o, little);
  const u32 = (o) => v.getUint32(base + o, little);
  const entries = (ifd) => {
    const out = new Map();
    const n = u16(ifd);
    for (let i = 0; i < n; i++) out.set(u16(ifd + 2 + i * 12), ifd + 2 + i * 12);
    return out;
  };
  const ascii = (e) => {
    const count = u32(e + 4);
    const off = count > 4 ? u32(e + 8) : e + 8;
    let s = "";
    for (let i = 0; i < Math.min(count, 32); i++) {
      const c = v.getUint8(base + off + i);
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return s;
  };
  const ifd0 = entries(u32(4));
  let text = "";
  if (ifd0.has(0x8769)) {
    const exif = entries(u32(ifd0.get(0x8769) + 8));
    const e = exif.get(0x9003) ?? exif.get(0x9004); // DateTimeOriginal, else DateTimeDigitized
    if (e) text = ascii(e);
  }
  if (!text && ifd0.has(0x0132)) text = ascii(ifd0.get(0x0132)); // DateTime
  const m = text.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m || m[1] === "0000") return null;
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  return Number.isFinite(t) ? t : null;
}

async function decode(file) {
  if (globalThis.createImageBitmap) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close?.() };
    } catch {
      /* try an <img> instead */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/**
 * A JPEG thumbnail no larger than `max` on its long side, plus the original's
 * size. Throws when the browser cannot read the picture (HEIC on most browsers).
 * @returns {Promise<{ blob: Blob, w: number, h: number }>}
 */
export async function thumbnail(file, max = 400) {
  const pic = await decode(file);
  try {
    if (!pic.w || !pic.h) throw new Error("empty picture");
    const scale = Math.min(1, max / Math.max(pic.w, pic.h));
    const w = Math.max(1, Math.round(pic.w * scale));
    const h = Math.max(1, Math.round(pic.h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff"; // transparent PNGs get a white card, not black
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = "high";
    g.drawImage(pic.source, 0, 0, w, h);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no thumbnail"))), "image/jpeg", 0.82)
    );
    return { blob, w: pic.w, h: pic.h };
  } finally {
    pic.done();
  }
}
