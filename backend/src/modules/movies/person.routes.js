import express from "express";
import * as personController from "./person.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

// Public
router.get("/", personController.getAllPersons);
router.get("/:id", personController.getPerson);

// Protected (Admin)
router.post(
  "/",
  protect,
  restrictTo("admin", "superadmin"),
  personController.createPerson
);
router.put(
  "/:id",
  protect,
  restrictTo("admin", "superadmin"),
  personController.updatePerson
);
router.delete(
  "/:id",
  protect,
  restrictTo("admin", "superadmin"),
  personController.deletePerson
);

export default router;
