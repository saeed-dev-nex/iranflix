import Chat from "./chat.model.js";
import AppError from "../../common/utils/AppError.js";

import User from "../auth/user.model.js";

import { getIO } from "../../common/services/socket.service.js";
import logger from '../../common/utils/logger.js';

// @desc    Send a message (Admin/SuperAdmin)
// @route   POST /api/chat
// @access  Admin, SuperAdmin
export const sendMessage = async (req, res, next) => {
  try {
    const { message, receiver } = req.body;
    if (typeof message !== 'string' || !message.trim()) {
      return next(new AppError('متن پیام الزامی است', 400));
    }
    if (message.length > 2000) {
      return next(new AppError('متن پیام بیش از حد طولانی است', 400));
    }
    let receiverId = receiver;

    // If sender is admin, receiver defaults to SuperAdmin
    if (req.user.role === "admin") {
      const superAdmin = await User.findOne({ role: "superadmin" });
      if (superAdmin) {
        receiverId = superAdmin._id;
      }
    }

    if (!receiverId) {
      return next(new AppError("Receiver not found", 404));
    }

    // Receiver must exist and be an admin-side account (chat is
    // admin-only); superadmin cannot message arbitrary user IDs.
    const receiverUser = await User.findById(receiverId).select('role');
    if (!receiverUser || receiverUser.role === 'user') {
      return next(new AppError("Receiver not found", 404));
    }
    receiverId = receiverUser._id;

    const chat = await Chat.create({
      sender: req.user.id,
      receiver: receiverId,
      message,
      seenBy: [req.user.id],
    });

    await chat.populate("sender", "username avatar");

    // Emit socket event
    try {
      const io = getIO();
      io.to(receiverId.toString()).emit("new_message", chat);
      // Optional: Emit to sender too if needed for multi-tab sync
    } catch (err) {
      logger.error("Socket emit failed:", err);
    }

    res.status(201).json({
      success: true,
      data: chat,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get messages (Admin/SuperAdmin)
// @route   GET /api/chat
// @access  Admin, SuperAdmin
export const getMessages = async (req, res, next) => {
  try {
    const { userId } = req.query;
    let query = {};

    if (req.user.role === "superadmin") {
      if (userId) {
        // Chat between SuperAdmin and specific user
        query = {
          $or: [
            { sender: req.user.id, receiver: userId },
            { sender: userId, receiver: req.user.id },
          ],
        };
      } else {
        // Return nothing or all? Let's return empty if no user selected for now
        // Or maybe fetch all to show history?
        // For simplicity, let's return all messages involving SuperAdmin if no userId,
        // but that mixes conversations.
        // Better: require userId for SuperAdmin to see chat.
        // But initial load might want something.
        // Let's return empty array if no userId for SuperAdmin.
        return res.status(200).json({
          success: true,
          count: 0,
          data: [],
        });
      }
    } else {
      // Admin: Fetch their own messages
      query = {
        $or: [{ sender: req.user.id }, { receiver: req.user.id }],
      };
    }

    const messages = await Chat.find(query)
      .sort("createdAt")
      .populate("sender", "username avatar");

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark messages as seen
// @route   PUT /api/chat/seen
// @access  Admin, SuperAdmin
export const markAsSeen = async (req, res, next) => {
  try {
    // Only messages addressed to the caller, optionally scoped to one
    // conversation partner (?userId=). Never marks other people's mail.
    const filter = { receiver: req.user.id, seenBy: { $ne: req.user.id } };
    if (req.query.userId) filter.sender = req.query.userId;
    await Chat.updateMany(filter, { $addToSet: { seenBy: req.user.id } });

    res.status(200).json({
      success: true,
      message: "Messages marked as seen",
    });
  } catch (error) {
    next(error);
  }
};
