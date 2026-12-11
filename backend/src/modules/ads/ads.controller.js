import Ad from "./ads.model.js";
import AppError from "../../common/utils/AppError.js";
import { pickSchemaFields } from "../../common/utils/security.js";

export const getAllAds = async (req, res, next) => {
  try {
    // If admin, return all. If client (public), return only active.
    // However, usually admin endpoints are separate or we check role.
    // For now, let's assume this is for admin list or public list.
    // Let's support a query param ?active=true for public.
    
    const filter = {};
    if (req.query.active === 'true') {
        filter.isActive = true;
    }

    const ads = await Ad.find(filter).sort({ position: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: ads.length,
      data: ads,
    });
  } catch (error) {
    next(error);
  }
};

export const createAd = async (req, res, next) => {
  try {
    const ad = await Ad.create(pickSchemaFields(Ad, req.body));

    res.status(201).json({
      success: true,
      data: ad,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAd = async (req, res, next) => {
  try {
    const ad = await Ad.findByIdAndUpdate(req.params.id, pickSchemaFields(Ad, req.body), {
      new: true,
      runValidators: true,
    });

    if (!ad) {
      return next(new AppError("Ad not found", 404));
    }

    res.status(200).json({
      success: true,
      data: ad,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAd = async (req, res, next) => {
  try {
    const ad = await Ad.findByIdAndDelete(req.params.id);

    if (!ad) {
      return next(new AppError("Ad not found", 404));
    }

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (error) {
    next(error);
  }
};
