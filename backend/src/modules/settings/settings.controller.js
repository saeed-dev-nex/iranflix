import Settings from "./settings.model.js";
import AppError from "../../common/utils/AppError.js";
import { pickSchemaFields } from "../../common/utils/security.js";

// --- Get Settings ---
export const getSettings = async (req, res, next) => {
  try {
    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({});
    }

    res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

// --- Update Settings ---
export const updateSettings = async (req, res, next) => {
  try {
    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create(pickSchemaFields(Settings, req.body));
    } else {
      settings = await Settings.findByIdAndUpdate(settings._id, pickSchemaFields(Settings, req.body), {
        new: true,
        runValidators: true,
      });
    }

    res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};
