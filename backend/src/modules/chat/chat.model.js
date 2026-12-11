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

export default Chat;
