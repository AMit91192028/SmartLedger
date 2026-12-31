import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../config/constants.js';

const fundSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    source: {
      type: String,
      required: [true, 'Source of money is required'],
      trim: true,
      maxlength: 100,
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      index: true,
    },
    receivedFrom: {
      type: String,
      required: [true, 'Received from is required'],
      trim: true,
      maxlength: 120,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'UPI',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    transactionId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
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

fundSchema.index({ userId: 1, date: -1 });

export default mongoose.model('Fund', fundSchema);
