import { Server } from "socket.io";

let io;
const onlineUsers = new Map(); // userId -> socketId

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: [process.env.CLIENT_URL, process.env.ADMIN_URL],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    socket.on("join", (userId) => {
      if (userId) {
        onlineUsers.set(userId, socket.id);
        socket.join(userId); // Join a room with their userId for private messages
        console.log(`User ${userId} joined with socket ${socket.id}`);
        broadcastOnlineUsers();
      }
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
      // Remove user from onlineUsers
      for (const [userId, socketId] of onlineUsers.entries()) {
        if (socketId === socket.id) {
          onlineUsers.delete(userId);
          break;
        }
      }
      broadcastOnlineUsers();
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};

export const getOnlineUsers = () => {
  return Array.from(onlineUsers.keys());
};

const broadcastOnlineUsers = () => {
  if (io) {
    const users = Array.from(onlineUsers.keys());
    io.emit("online_users", users);
  }
};
