import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../../modules/auth/user.model.js';
import { getCorsOrigins } from '../utils/corsOrigins.js';

// Socket.io authentication (audit H6): the handshake must carry a valid
// JWT in `auth: { token }` (Authorization header also accepted). The user
// id and role are derived from the token — any client-supplied userId is
// ignored, so nobody can join another user's private room. Unauthenticated
// sockets are rejected outright.
let io;
const onlineUsers = new Map(); // userId -> Set<socketId>

const ADMIN_ROLES = [
  'admin',
  'superadmin',
  'movie_admin',
  'series_admin',
  'blog_admin',
  'comment_admin',
];

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: getCorsOrigins(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.split(' ')[1]
          : null);
      if (!token) return next(new Error('unauthorized'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
      const user = await User.findById(decoded.id).select('+tokenVersion');
      if (
        !user ||
        user.status !== 'active' ||
        (decoded.tv ?? 0) !== (user.tokenVersion ?? 0)
      ) {
        return next(new Error('unauthorized'));
      }
      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    // Private room is always the authenticated user's own id.
    socket.join(userId);
    if (ADMIN_ROLES.includes(socket.data.role)) socket.join('admins');

    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);
    broadcastOnlineUsers();

    // Legacy clients emit join(userId): acknowledge only for own id,
    // never join a foreign room.
    socket.on('join', () => {
      socket.join(userId);
    });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) onlineUsers.delete(userId);
      }
      broadcastOnlineUsers();
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

export const getOnlineUsers = () => Array.from(onlineUsers.keys());

// Online list goes to admins only — never broadcast to every client.
const broadcastOnlineUsers = () => {
  if (io) io.to('admins').emit('online_users', Array.from(onlineUsers.keys()));
};
