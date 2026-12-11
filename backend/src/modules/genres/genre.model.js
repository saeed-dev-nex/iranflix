import mongoose from "mongoose";

const genreSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please provide a genre name"],
      unique: true,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      index: true,
    },
    image: {
      type: String, // Cloudinary URL
    },
    tmdb_id: {
      type: Number,
      unique: true,
      sparse: true, // Allow null/undefined to be non-unique
    },
  },
  {
    timestamps: true,
  }
);

const Genre = mongoose.models.Genre || mongoose.model("Genre", genreSchema);

export default Genre;
