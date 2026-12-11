import React, { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAppSelector } from "../store/hooks";
import { Snackbar, Alert } from "@mui/material";

interface SocketContextType {
  socket: Socket | null;
  onlineUsers: string[];
  unreadCount: number;
  unreadCounts: Record<string, number>;
  resetUnreadCount: () => void;
  resetUnreadCountForUser: (userId: string) => void;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  onlineUsers: [],
  unreadCount: 0,
  unreadCounts: {},
  resetUnreadCount: () => {},
  resetUnreadCountForUser: () => {},
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const { user, token } = useAppSelector((state) => state.auth);
  const [notification, setNotification] = useState<{
    open: boolean;
    message: string;
  }>({ open: false, message: "" });

  const unreadCount = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  const resetUnreadCount = () => setUnreadCounts({});

  const resetUnreadCountForUser = (userId: string) => {
    setUnreadCounts((prev) => {
      const newCounts = { ...prev };
      delete newCounts[userId];
      return newCounts;
    });
  };

  useEffect(() => {
    if (user && token) {
      const newSocket = io("http://localhost:5000", {
        // Replace with env var in production
        query: { userId: user._id },
      });

      setSocket(newSocket);

      newSocket.on("connect", () => {
        console.log("Socket connected");
        newSocket.emit("join", user._id);
      });

      newSocket.on("online_users", (users: string[]) => {
        setOnlineUsers(users);
      });

      newSocket.on("new_message", (message: any) => {
        // Show notification if message is from someone else
        if (message.sender._id !== user._id) {
          setUnreadCounts((prev) => ({
            ...prev,
            [message.sender._id]: (prev[message.sender._id] || 0) + 1,
          }));
          setNotification({
            open: true,
            message: `پیام جدید از ${message.sender.username}: ${message.message}`,
          });
          // Play sound (optional)
          const audio = new Audio("/notification.mp3"); // Ensure file exists or remove
          audio.play().catch(() => {});
        }
      });

      return () => {
        newSocket.close();
      };
    } else {
      if (socket) {
        socket.close();
        setSocket(null);
      }
    }
  }, [user, token]);

  const handleCloseNotification = () => {
    setNotification({ ...notification, open: false });
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineUsers,
        unreadCount,
        unreadCounts,
        resetUnreadCount,
        resetUnreadCountForUser,
      }}
    >
      {children}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseNotification}
          severity="info"
          sx={{ width: "100%" }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </SocketContext.Provider>
  );
};
