import { v2 as cloudinary } from 'cloudinary';
import AppError from '../../common/utils/AppError.js';
import { assertPublicUrl } from '../../common/utils/ssrf.js';
import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('Please upload a file', 400));
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'irflix/uploads',
      resource_type: 'image',
      use_filename: false,
      unique_filename: true,
      public_id: crypto.randomBytes(16).toString('hex'),
    });

    // Remove file from local storage
    fs.unlinkSync(req.file.path);

    res.status(200).json({
      success: true,
      url: result.secure_url,
    });
  } catch (error) {
    // Remove file if upload fails
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};

export const getImages = async (req, res, next) => {
  try {
    const { next_cursor } = req.query;
    const result = await cloudinary.api.resources({
      type: 'upload',
      prefix: 'irflix', // Adjust folder prefix if needed, e.g., "irflix/"
      max_results: 20,
      next_cursor: next_cursor,
    });

    res.status(200).json({
      success: true,
      images: result.resources,
      next_cursor: result.next_cursor,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadImageUrl = async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return next(new AppError('Please provide an image URL', 400));
    }
    // SSRF guard (audit H10): only public http/https image URLs.
    await assertPublicUrl(url);

    const result = await cloudinary.uploader.upload(url, {
      folder: 'irflix/uploads',
      resource_type: 'image',
      use_filename: false,
      unique_filename: true,
      public_id: crypto.randomBytes(16).toString('hex'),
    });

    res.status(200).json({
      success: true,
      url: result.secure_url,
    });
  } catch (error) {
    next(error);
  }
};
