import Transaction from './transaction.model.js';
import { catchAsync } from '../../common/utils/catchAsync.js';
import AppError from '../../common/utils/AppError.js';
import { pagination } from '../../common/utils/security.js';

// @desc    Get All Transactions
// @route   GET /api/transactions
// @access  Admin
export const getAllTransactions = catchAsync(async (req, res, next) => {
  const { page, limit, skip } = pagination(req.query);
    const total = await Transaction.countDocuments();
    const transactions = await Transaction.find()
    .populate('user', 'username email')
    .sort('-createdAt')
      .skip(skip)
      .limit(limit);
  res.status(200).json({ success: true, data: transactions });
});

// @desc    Get My Transactions
// @route   GET /api/transactions/my
// @access  Private
export const getMyTransactions = catchAsync(async (req, res, next) => {
  const transactions = await Transaction.find({ user: req.user.id }).sort(
    '-createdAt'
  );
  res.status(200).json({ success: true, data: transactions });
});

// Helper for internal use
export const createTransactionRecord = async ({
  user,
  plan,
  amount,
  duration,
  status,
  refId,
  transactionId,
  metaData,
}) => {
  return await Transaction.create({
    user,
    plan,
    amount,
    duration,
    status,
    refId,
    transactionId,
    metaData,
  });
};
