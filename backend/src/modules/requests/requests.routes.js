import express from "express";
import * as requestController from "./requests.controller.js";
import { protect, restrictTo } from "../auth/auth.controller.js";

const router = express.Router();

// Protect all routes
router.use(protect);

router
  .route("/")
  .get(restrictTo("admin", "superadmin"), requestController.getRequests)
  .post(requestController.createRequest);

router
  .route("/:id")
  .patch(
    restrictTo("admin", "superadmin"),
    requestController.updateRequestStatus
  )
  .delete(restrictTo("admin", "superadmin"), requestController.deleteRequest);

export default router;
