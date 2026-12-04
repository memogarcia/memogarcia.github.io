// Local audio files for the Music app. Files stay in the browser: each one
// becomes a blob: URL, and we read its first bytes for the tags Winamp shows
// (ID3 artist/title, sample rate, mono/stereo) and a probe <audio> for length.

const AUDIO_EXT = /\.(mp3|ogg|oga|opus|wav|wave|flac|m4a|mp4|aac|webm|weba)$/i;

/** True for files the player should accept. */
export const isAudio = (file) => file.type.startsWith("audio/") || AUDIO_EXT.test(file.name);

/** "Artist - Title.mp3" → { artist, title }. */
function fromName(name) {
  const base = name.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim();
  const m = base.match(/^(?:\d{1,3}[\s.\-]+)?(.+?)\s+-\s+(.+)$/);
  return m ? { artist: m[1].trim(), title: m[2].trim() } : { artist: "", title: base };
}

function text(bytes, encoding) {
  try {
    if (encoding === 1 || encoding === 2) {
      const be = encoding === 2 || (bytes[0] === 0xfe && bytes[1] === 0xff);
      const body = bytes[0] === 0xff || bytes[0] === 0xfe ? bytes.subarray(2) : bytes;
      return new TextDecoder(be ? "utf-16be" : "utf-16le").decode(body);
    }
    return new TextDecoder(encoding === 3 ? "utf-8" : "latin1").decode(bytes);
  } catch {
    return "";
  }
}

const synchsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];

/** Reads TIT2/TPE1 from an ID3v2.3/2.4 tag. Returns the tag size too. */
function id3(b) {
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return { size: 0 };
  const version = b[3];
  const size = synchsafe(b, 6) + 10;
  const tags = {};
  if (version < 3) return { size, tags };
  let o = 10;
  if (b[5] & 0x40) o += version === 4 ? synchsafe(b, 10) : ((b[10] << 24) | (b[11] << 16) | (b[12] << 8) | b[13]) + 4;
  while (o + 10 < Math.min(size, b.length)) {
    const id = String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const len = version === 4 ? synchsafe(b, o + 4) : (b[o + 4] << 24) | (b[o + 5] << 16) | (b[o + 6] << 8) | b[o + 7];
    if (len <= 0 || o + 10 + len > b.length) break;
    if (id === "TIT2" || id === "TPE1") {
      const body = b.subarray(o + 11, o + 10 + len);
      tags[id] = text(body, b[o + 10]).replace(/\0.*$/s, "").trim();
    }
    o += 10 + len;
  }
  return { size, tags };
}

const MP3_RATES = [
  [11025, 12000, 8000], // MPEG 2.5
  null,
  [22050, 24000, 16000], // MPEG 2
  [44100, 48000, 32000] // MPEG 1
];

/** Sample rate and channel count from the first MP3 frame or a WAV header. */
function format(b, start) {
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { channels: v.getUint16(22, true), rate: v.getUint32(24, true) };
  }
  for (let i = start; i < Math.min(b.length - 4, start + 65536); i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const ver = (b[i + 1] >> 3) & 3;
    const layer = (b[i + 1] >> 1) & 3;
    const rateIdx = (b[i + 2] >> 2) & 3;
    if (ver === 1 || layer === 0 || rateIdx === 3 || (b[i + 2] >> 4) === 15) continue;
    return { rate: MP3_RATES[ver][rateIdx], channels: (b[i + 3] >> 6) === 3 ? 1 : 2 };
  }
  return null;
}

function probeLength(url) {
  return new Promise((resolve) => {
    const a = new Audio();
    a.preload = "metadata";
    const done = (v) => {
      a.removeAttribute("src");
      resolve(v);
    };
    a.addEventListener("loadedmetadata", () => done(Number.isFinite(a.duration) ? a.duration : null), { once: true });
    a.addEventListener("error", () => done(null), { once: true });
    setTimeout(() => done(null), 8000);
    a.src = url;
  });
}

/** A playlist entry for a local file. Details fill in later via `probe`. */
export function fileTrack(file) {
  const { artist, title } = fromName(file.name);
  return {
    title,
    artist,
    url: URL.createObjectURL(file),
    duration: null,
    kbps: null,
    khz: null,
    mono: false,
    file
  };
}

/** Reads tags, format and length of a file track, in place. */
export async function probe(track) {
  const { file } = track;
  try {
    const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
    const tag = id3(head);
    if (tag.tags?.TIT2) track.title = tag.tags.TIT2;
    if (tag.tags?.TPE1) track.artist = tag.tags.TPE1;
    const f = format(head, tag.size);
    if (f) {
      track.khz = Math.round(f.rate / 1000);
      track.mono = f.channels === 1;
    }
  } catch {
    /* unreadable head: keep the file name */
  }
  track.duration = await probeLength(track.url);
  if (track.duration) track.kbps = Math.round((file.size * 8) / track.duration / 1000);
  return track;
}
