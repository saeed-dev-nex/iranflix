import mongoose from 'mongoose';
const CompanySchema = new mongoose.Schema(
  {
    tmdb_id: { type: Number, unique: true, required: true },
    name: { type: String, required: true },
    logo_path: { type: String }, // Cloudinary URL
    origin_country: { type: String },
  },
  { timestamps: true }
);
const Company = mongoose.model('Company', CompanySchema);
export default Company;
