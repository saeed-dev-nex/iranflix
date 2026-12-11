import pageComposerService from './pageComposer.service.js';
import logger from '../../common/utils/logger.js';

export const getHomepageWidgets = async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const widgets = await pageComposerService.getComposedHomepage(userId);

    // Filter out nulls (widgets that failed to populate)
    const validWidgets = widgets.filter(Boolean);

    res.json({
      success: true,
      data: validWidgets,
    });
  } catch (error) {
    logger.error('Page Composer Error:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};
