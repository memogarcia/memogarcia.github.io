// Chat rooms: the live wowo API (see ../live.js). A few rooms open every
// hour (the lobby, night owls, show and tell) and anyone can start one; it
// stays open until the hour ends. Find people lives in ./rooms-directory.js.
//
// Push events from the server:
//   "room.message" { roomId, message }   someone else said something or came in
//   "room.typing"  { roomId, who, typing }
//   "room.members" { roomId, members, people }
//   "rooms.changed" {}                   a room opened or its count changed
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

/** @endpoint GET /api/me/photos → { id, css }[] */
export const listRoomPhotos = () => request("GET", "/api/me/photos");

/** @endpoint POST /api/rooms/{roomId}/photos { photoIds } → Message | 400 no_photos | 409 not_in_room */
export const shareRoomPhotos = (roomId, photoIds) =>
  request("POST", `/api/rooms/${enc(roomId)}/photos`, { photoIds });

/**
 * Sends each person an IM asking them in. Returns the line to show.
 * @endpoint POST /api/rooms/{roomId}/invites { screenNames } → { invited: string[], message: Message } | 400 nobody
 */
export const inviteToRoom = (roomId, screenNames) =>
  request("POST", `/api/rooms/${enc(roomId)}/invites`, { screenNames });

/** @endpoint POST /api/rooms/{roomId}/reports { reason } → { message: Message } */
export const reportRoom = (roomId, reason = "") =>
  request("POST", `/api/rooms/${enc(roomId)}/reports`, { reason });
