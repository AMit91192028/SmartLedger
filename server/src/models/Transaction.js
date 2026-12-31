import mongoose from 'mongoose';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  TRANSACTION_STATUSES,
} from '../config/constants.js';

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipient: {
      type: String,
      required: [true, 'Recipient or business name is required'],
      trim: true,
      maxlength: 140,
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than zero'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be stored as integer paise',
      },
    },
    date: {
      type: Date,
      required: [true, 'Transaction date is required'],
      index: true,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: [true, 'Expense category is required'],
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'UPI',
    },
    transactionId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    screenshotUrl: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'completed',
      index: true,
    },
    origin: {
      type: String,
      enum: ['manual', 'ai_scanner'],
      default: 'manual',
    },
    upiApp: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1 });

export default mongoose.model('Transaction', transactionSchema);
