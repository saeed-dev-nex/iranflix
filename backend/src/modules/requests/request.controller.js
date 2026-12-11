import Request from "./request.model.js";
import AppError from "../../common/utils/AppError.js";

// @desc    Create a content request
// @route   POST /api/requests
// @access  Private
export const createRequest = async (req, res, next) => {
  try {
    req.body.user = req.user.id;

    // Allowlist: status/adminResponse are admin-only fields.
    const { title, imdbLink, type } = req.body;
    if (typeof title !== "string" || !title.trim()) {
      return next(new AppError("عنوان الزامی است", 400));
    }
    const request = await Request.create({
      user: req.user.id,
      title: title.slice(0, 300),
      imdbLink:
        typeof imdbLink === "string" ? imdbLink.slice(0, 500) : undefined,
      type: ["Movie", "Series"].includes(type) ? type : "Movie",
      status: "Pending",
    });

    res.status(201).json({
      success: true,
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get my requests
// @route   GET /api/requests/my
// @access  Private
export const getMyRequests = async (req, res, next) => {
  try {
    const requests = await Request.find({ user: req.user.id }).sort(
      "-createdAt"
    );

    res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all requests (Admin)
// @route   GET /api/requests
// @access  Admin
export const getAllRequests = async (req, res, next) => {
  try {
    const requests = await Request.find().sort("-createdAt");

    res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update request status (Admin)
// @route   PUT /api/requests/:id
// @access  Admin
export const updateRequestStatus = async (req, res, next) => {
  try {
    const { status, adminResponse } = req.body;

    const request = await Request.findByIdAndUpdate(
      req.params.id,
      { status, adminResponse },
      { new: true, runValidators: true }
    );

    if (!request) {
      return next(new AppError("Request not found", 404));
    }

    res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    next(error);
  }
};
