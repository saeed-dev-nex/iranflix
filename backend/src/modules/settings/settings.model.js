import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    fontFamily: { type: String, default: "Vazirmatn" },
    primaryColor: { type: String, default: "#3b82f6" },
    siteTitle: { type: String, default: "IRFLIX" },
    siteDescription: { type: String, default: "مرجع دانلود فیلم و سریال" },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Settings = mongoose.model("Settings", settingsSchema);
export default Settings;
