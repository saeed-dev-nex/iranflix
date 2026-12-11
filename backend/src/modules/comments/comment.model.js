import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: [true, "Comment must belong to a user"],
    },
    content: {
      type: String,
      required: [true, "Comment cannot be empty"],
      trim: true,
      maxlength: [1000, "Comment cannot be more than 1000 characters"],
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    // Polymorphic reference
    targetModel: {
      type: String,
      required: true,
      enum: ["Movie", "TVSeries", "Episode", "Blog"],
    },
    targetId: {
      type: mongoose.Schema.ObjectId,
      required: true,
      refPath: "targetModel",
    },
    replyTo: {
      type: mongoose.Schema.ObjectId,
      ref: "Comment",
      default: null,
    },
    adminReply: {
      type: String,
      default: null,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    isSpoiler: {
      type: Boolean,
      default: false,
    },
    likes: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
    dislikes: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Populate user info automatically - REMOVED to prevent potential recursion/errors
// commentSchema.pre(/^find/, function (next) {
//   this.populate({
//     path: "user",
//     select: "username avatar",
//   }).populate({
//     path: "replyTo",
//     select: "user content",
//   });
//   next();
// });

const Comment = mongoose.model("Comment", commentSchema);

commentSchema.index({ targetId: 1, status: 1 });

export default Comment;
