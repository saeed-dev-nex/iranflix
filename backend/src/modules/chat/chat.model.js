import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: true,
    },
    receiver: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
    },
    message: {
      type: String,
      required: [true, "Message cannot be empty"],
      trim: true,
    },
    seenBy: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Populate sender info
chatSchema.pre(/^find/, function (next) {
  this.populate({
    path: "sender",
    select: "name avatar",
  });
  next();
});

const Chat = mongoose.model("Chat", chatSchema);

chatSchema.index({ sender: 1, receiver: 1, createdAt: 1 });

chatSchema.index({ receiver: 1, seenBy: 1 });

export default Chat;
