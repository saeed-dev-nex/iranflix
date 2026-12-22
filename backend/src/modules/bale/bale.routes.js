import express from 'express';
import crypto from 'crypto';
import { handleBaleUpdate } from '../../common/services/bale.service.js';
import logger from '../../common/utils/logger.js';

const router = express.Router();

// Bale webhook (alternative to getUpdates polling; set BALE_POLLING=false
// when using it). Public endpoint, optionally guarded by
// BALE_WEBHOOK_SECRET via the x-bale-webhook-secret header or ?secret=.
// Always answers 200 for well-formed calls so Bale does not retry-storm;
// handler errors are logged, not surfaced.
router.post('/webhook', async (req, res) => {
  const secret = process.env.BALE_WEBHOOK_SECRET;
  if (secret) {
    const provided =
      req.headers['x-bale-webhook-secret'] || req.query?.secret || '';
    const a = Buffer.from(String(provided));
    const b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res
        .status(401)
        .json({ success: false, message: 'Invalid webhook secret' });
    }
  }
  try {
    await handleBaleUpdate(req.body);
  } catch (err) {
    logger.error('Bale webhook handling failed', {
      channel: 'bale',
      status: err.status,
      error: err.message,
    });
  }
  return res.status(200).json({ success: true });
});

export default router;
