// Chat rooms: the live wowo API (see ../live.js). A few rooms open every
// hour (the lobby, night owls, show and tell) and anyone can start one; it
// stays open until the hour ends. Find people lives in ./rooms-directory.js.
//
// Push events from the server:
//   "room.message" { roomId, message }   someone else said something or came in
//   "room.typing"  { roomId, who, typing }
//   "room.members" { roomId, members, people }
//   "rooms.changed" {}                   a room opened or its count changed
//   "photos.hidden" { ids }              uploaded pictures hidden after reports
import { request } from "./mock.js";
import { typingPinger } from "../live.js";

const enc = encodeURIComponent;

/**
 * Open rooms with how many people are in each.
 * @endpoint GET /api/rooms → Room[] ({ id, name, emoji, color, kind, invitedBy, sub, people, open, joined })
 */
export const listRooms = () => request("GET", "/api/rooms");

/**
 * One room with its topic and members. Does not join it. A bare name such as
 * "lobby" means this hour's room of that name.
 * @endpoint GET /api/rooms/{roomId} → Room & { topic, host, members } | 404 not_found
 */
export const getRoom = (roomId) => request("GET", `/api/rooms/${enc(roomId)}`);

/**
 * Joins a room. Returns the room and its last 60 lines.
 * @endpoint POST /api/rooms/{roomId}/join → { room, history: Message[] } | 404 not_found | 409 signed_off
 */
export const joinRoom = (roomId) => request("POST", `/api/rooms/${enc(roomId)}/join`);

/** @endpoint POST /api/rooms/{roomId}/leave → { ok: true } */
export const leaveRoom = (roomId) => request("POST", `/api/rooms/${enc(roomId)}/leave`);

/**
 * Starts a new room, open to everyone until the hour ends.
 * @endpoint POST /api/rooms { name } → Room | 400 bad_name | 409 name_taken
 */
export const createRoom = (name) => request("POST", "/api/rooms", { name });

/**
 * Says something in the room. Everyone else gets it as "room.message".
 * @endpoint POST /api/rooms/{roomId}/messages { text, fmt: { b, i, u } } → Message | 400 empty | 409 not_in_room
 */
export const sendMessage = (roomId, { text, fmt = {} } = {}) =>
  request("POST", `/api/rooms/${enc(roomId)}/messages`, { text, fmt });

const pingers = new Map();
/** Call on every keystroke in a room; tells the room you are typing. */
export function typingIn(roomId) {
  if (!pingers.has(roomId))
    pingers.set(
      roomId,
      typingPinger((typing) => request("POST", `/api/rooms/${enc(roomId)}/typing`, { typing }))
    );
  pingers.get(roomId)();
}

/** Pictures you uploaded this hour, then the built-in ones.
 * @endpoint GET /api/me/photos → { id, css, url? }[] */
export const listRoomPhotos = () => request("GET", "/api/me/photos");

/** @endpoint POST /api/rooms/{roomId}/photos { photoIds } → Message | 400 no_photos | 409 not_in_room */
export const shareRoomPhotos = (roomId, photoIds) =>
  request("POST", `/api/rooms/${enc(roomId)}/photos`, { photoIds });

const MAX_BYTES = 1024 * 1024;
const MAX_SIDE = 1600;
const canvasBlob = (canvas, type, quality) =>
  new Promise((done) => canvas.toBlob(done, type, quality));

/**
 * Redraws a picture at most 1600px wide or tall and under 1 MB, as WebP (JPEG
 * where the browser can't make WebP). Redrawing drops its metadata, such as
 * where it was taken. GIFs keep only their first frame.
 */
async function shrink(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("That file isn't a picture wowo can show.");
  try {
    let side = MAX_SIDE;
    let quality = 0.86;
    while (side >= 240) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob = await canvasBlob(canvas, "image/webp", quality);
      if (blob?.type !== "image/webp") blob = await canvasBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= MAX_BYTES) return blob;
      if (quality > 0.6) quality -= 0.12;
      else side = Math.round(side * 0.75);
    }
    throw new Error("That picture is too big to share.");
  } finally {
    bitmap.close();
  }
}

/**
 * Uploads a picture from this computer: shrinks it, asks for a signed URL,
 * PUTs it straight to storage, then has the server check it. The picture is
 * gone when the hour ends. Returns a photo you can share with shareRoomPhotos.
 * @endpoint POST /api/uploads { contentType, bytes } → { id, uploadUrl, headers } | 400 bad_type | 400 too_big | 429 upload_limit | 503 uploads_off | 507 full
 * @endpoint POST /api/uploads/{id}/done → { id, url, css } | 409 not_uploaded | 400 bad_image
 */
export async function uploadPhoto(file) {
  const blob = await shrink(file);
  const { id, uploadUrl, headers } = await request("POST", "/api/uploads", {
    contentType: blob.type,
    bytes: blob.size
  });
  const put = await fetch(uploadUrl, { method: "PUT", headers, body: blob }).catch(() => null);
  if (!put?.ok) throw new Error("The picture didn't upload. Try again.");
  return request("POST", `/api/uploads/${enc(id)}/done`);
}

/**
 * Reports an uploaded picture. Enough reports hide it for everyone.
 * @endpoint POST /api/uploads/{id}/reports { reason } → { message: Message, hidden }
 */
export const reportPhoto = (photoId, reason = "") =>
  request("POST", `/api/uploads/${enc(photoId)}/reports`, { reason });

/**
 * Sends each person an IM asking them in. Returns the line to show.
 * @endpoint POST /api/rooms/{roomId}/invites { screenNames } → { invited: string[], message: Message } | 400 nobody
 */
export const inviteToRoom = (roomId, screenNames) =>
  request("POST", `/api/rooms/${enc(roomId)}/invites`, { screenNames });

/** @endpoint POST /api/rooms/{roomId}/reports { reason } → { message: Message } */
export const reportRoom = (roomId, reason = "") =>
  request("POST", `/api/rooms/${enc(roomId)}/reports`, { reason });
