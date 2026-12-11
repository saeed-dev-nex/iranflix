import express from "express";
import { sendMessage, getMessages, markAsSeen } from "./chat.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

router.use(protect, restrictTo("admin", "superadmin"));

router.route("/").get(getMessages).post(sendMessage);

router.put("/seen", markAsSeen);

export default router;
