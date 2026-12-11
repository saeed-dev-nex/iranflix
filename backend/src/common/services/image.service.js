import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

// 1. Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

class ImageService {
  /**
   * Uploads an image from a remote URL to Cloudinary
   * @param {string} imageUrl - The full URL from TMDB
   * @param {string} folder - Folder name in Cloudinary (e.g., 'movies', 'cast')
   * @returns {Promise<string>} - The secure Cloudinary URL
   */
  async uploadFromUrl(imageUrl, folder = 'movies') {
    if (!imageUrl) return null;

    try {
      // TMDB base URL for images is usually separate, check input
      const fullUrl = imageUrl.startsWith('http')
        ? imageUrl
        : `https://image.tmdb.org/t/p/original${imageUrl}`;

      const result = await cloudinary.uploader.upload(fullUrl, {
        folder: `irflix/${folder}`,
        use_filename: true,
        unique_filename: true,
      });

      return result.secure_url;
    } catch (error) {
      logger.error(`❌ Image Upload Failed for ${imageUrl}:`, error.message);
      // Fallback: If upload fails, keep the original TMDB URL to avoid breaking UI
      return imageUrl.startsWith('http')
        ? imageUrl
        : `https://image.tmdb.org/t/p/original${imageUrl}`;
    }
  }
}

export default new ImageService();
