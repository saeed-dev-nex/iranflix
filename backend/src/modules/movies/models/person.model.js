import mongoose from "mongoose";

const personSchema = new mongoose.Schema(
  {
    tmdb_id: { type: Number, unique: true, sparse: true },
    name: { type: String, required: true, index: true },
    original_name: String,
    profile_path: String, // Cloudinary URL
    biography: String,
    place_of_birth: String,
    birthday: Date,
    deathday: Date,
    known_for_department: String,
    gender: Number, // 1: Female, 2: Male
    popularity: Number,
  },
  { timestamps: true }
);

const Person = mongoose.model("Person", personSchema);
export default Person;
