// Live updates over WebSocket. The app asks for a ticket, connects to the socket
// with it, and then swaps broadcasts: bidding on one device shows up on another.
// Rooms keep two offices apart; presence says who else has the page open.
import crypto from 'node:crypto';

const TICKET_MS = 60_000;
const READY_MS = 4 * 60_000; // the app renews its ticket well before this
const MAX_MESSAGE = 64 * 1024;

const tickets = new Map();
const rooms = new Map();
let nextConn = 0;

export function issueTicket(room) {
  const name = String(room || 'company').slice(0, 120);
  const ticket = crypto.randomBytes(18).toString('base64url');
  tickets.set(ticket, { room: name, exp: Date.now() + TICKET_MS });
  return { ticket, room: name };
}

export function takeTicket(ticket) {
  const found = tickets.get(String(ticket || ''));
  if (!found) return null;
  tickets.delete(ticket);
  if (found.exp < Date.now()) return null;
  return found;
}

function sendFrame(socket, text) {
  if (socket.destroyed) return;
  try {
    socket.write(encodeFrame(text));
  } catch {
    /* the close handler cleans up */
  }
}

function send(conn, message) {
  sendFrame(conn.socket, JSON.stringify(message));
}

function roomMembers(room) {
  return [...(rooms.get(room) || [])].map((c) => ({ connectionId: c.id, ...c.data }));
}

export function broadcast(room, message) {
  for (const conn of rooms.get(room) || []) send(conn, message);
}

// Every page in this office shares one workspace, so a save wakes up every socket.
export function broadcastAll(message) {
  for (const set of rooms.values()) for (const conn of set) send(conn, message);
}

export function connections() {
  let total = 0;
  for (const set of rooms.values()) total += set.size;
  return total;
}

/* ---------- WebSocket framing (text only, which is all this protocol uses) ---------- */

function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

export function attach(socket, room, handshake) {
  const conn = { id: `c${++nextConn}`, room, socket, data: {}, buffer: Buffer.alloc(0) };
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(conn);

  send(conn, { type: 'ready', room, expiresInMs: READY_MS });
  send(conn, { type: 'presence', members: roomMembers(room) });
  for (const other of rooms.get(room)) {
    if (other !== conn) send(other, { type: 'presence_update', member: { connectionId: conn.id } });
  }

  const handle = (message) => {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'broadcast') {
      const event = String(message.event || '').slice(0, 60);
      if (!event) return;
      const payload = { type: 'broadcast', event, data: message.data ?? null, from: conn.id };
      for (const other of rooms.get(room) || []) if (other !== conn) send(other, payload);
      return;
    }
    if (message.type === 'presence') {
      conn.data = message.data && typeof message.data === 'object' ? message.data : {};
      const member = { connectionId: conn.id, ...conn.data };
      for (const other of rooms.get(room) || []) {
        send(other, { type: 'presence_update', member });
      }
    }
  };

  const close = () => {
    const set = rooms.get(room);
    if (!set) return;
    set.delete(conn);
    if (!set.size) rooms.delete(room);
    for (const other of set) send(other, { type: 'presence_update', member: { connectionId: conn.id, left: true } });
    try {
      socket.end();
    } catch {
      /* already gone */
    }
  };

  socket.on('data', (chunk) => {
    conn.buffer = Buffer.concat([conn.buffer, chunk]);
    while (true) {
      if (conn.buffer.length < 2) return;
      const opcode = conn.buffer[0] & 0x0f;
      const masked = (conn.buffer[1] & 0x80) !== 0;
      let len = conn.buffer[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (conn.buffer.length < 4) return;
        len = conn.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (conn.buffer.length < 10) return;
        len = Number(conn.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      if (len > MAX_MESSAGE) {
        close();
        return;
      }
      const maskLen = masked ? 4 : 0;
      if (conn.buffer.length < offset + maskLen + len) return;
      const mask = masked ? conn.buffer.subarray(offset, offset + 4) : null;
      const data = Buffer.from(conn.buffer.subarray(offset + maskLen, offset + maskLen + len));
      if (mask) for (let i = 0; i < data.length; i += 1) data[i] ^= mask[i % 4];
      conn.buffer = conn.buffer.subarray(offset + maskLen + len);

      if (opcode === 0x8) {
        close();
        return;
      }
      if (opcode === 0x9) {
        socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data]));
        continue;
      }
      if (opcode !== 0x1) continue;
      try {
        handle(JSON.parse(data.toString('utf8')));
      } catch {
        /* ignore malformed frames instead of dropping the socket */
      }
    }
  });

  socket.on('close', close);
  socket.on('error', close);
  return conn;
}

export function acceptUpgrade(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    return null;
  }
  const accept = crypto
    .createHash('sha1')
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  return true;
}
