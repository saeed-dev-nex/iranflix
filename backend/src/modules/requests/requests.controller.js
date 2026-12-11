import Request from "./request.model.js";
import AppError from "../../common/utils/AppError.js";

// Helper for async errors
const catchAsync = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/**
 * @desc    Get All Requests
 * @route   GET /api/requests
 * @access  Admin
 */
export const getRequests = catchAsync(async (req, res, next) => {
  const requests = await Request.find().sort("-createdAt");

  res.status(200).json({
    success: true,
    count: requests.length,
    data: requests,
  });
});

/**
 * @desc    Create a Request (User)
 * @route   POST /api/requests
 * @access  Private
 */
export const createRequest = catchAsync(async (req, res, next) => {
  const { title, type, imdbLink } = req.body;

  const newRequest = await Request.create({
    user: req.user._id,
    title,
    type,
    imdbLink,
  });

  res.status(201).json({
    success: true,
    data: newRequest,
  });
});

/**
 * @desc    Update Request Status (Admin)
 * @route   PATCH /api/requests/:id
 * @access  Admin
 */
export const updateRequestStatus = catchAsync(async (req, res, next) => {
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
});

/**
 * @desc    Delete Request
 * @route   DELETE /api/requests/:id
 * @access  Admin
 */
export const deleteRequest = catchAsync(async (req, res, next) => {
  const request = await Request.findByIdAndDelete(req.params.id);

  if (!request) {
    return next(new AppError("Request not found", 404));
  }

  res.status(204).json({
    success: true,
    data: null,
  });
});
