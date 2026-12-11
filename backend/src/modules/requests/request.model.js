import mongoose from "mongoose";

const requestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Please provide the title of the movie/series"],
      trim: true,
    },
    imdbLink: {
      type: String,
      trim: true,
    },
    type: {
      type: String,
      enum: ["Movie", "Series"],
      default: "Movie",
    },
    status: {
      type: String,
      enum: ["pending", "in-progress", "done", "rejected"],
      default: "pending",
    },
    adminResponse: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Populate user info
requestSchema.pre(/^find/, function (next) {
  this.populate({
    path: "user",
    select: "name email",
  });
  next();
});

const Request = mongoose.model("Request", requestSchema);

requestSchema.index({ user: 1, status: 1 });

export default Request;
