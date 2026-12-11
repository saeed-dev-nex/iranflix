import express from 'express';
import { proxyImage } from './media.controller.js';

const router = express.Router();

// Public: posters/backdrops are public content; host allowlist in the
// controller keeps this from being an open proxy.
router.get('/image', proxyImage);

export default router;
