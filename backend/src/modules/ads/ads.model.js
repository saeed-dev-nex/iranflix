import mongoose from "mongoose";

const adsSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Please provide a title for the ad"],
      trim: true,
    },
    image: {
      type: String,
      required: [true, "Please provide an image for the ad"],
    },
    link: {
      type: String,
      required: [true, "Please provide a link for the ad"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    position: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Ad = mongoose.model("Ad", adsSchema);

export default Ad;
