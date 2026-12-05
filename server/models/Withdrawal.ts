import mongoose, { Schema, type Document } from 'mongoose';
import { PAYMENT_METHODS, type PaymentMethod, type WithdrawalStatus } from '../config/constants.ts';

export interface IWithdrawal extends Document {
  worker_email: string;
  worker_name: string;
  withdrawal_coin: number;
  withdrawal_amount: number;
  payment_system: PaymentMethod;
  account_number: string;
  withdraw_date: Date;
  status: WithdrawalStatus;
  createdAt: Date;
  updatedAt: Date;
}

const withdrawalSchema = new Schema<IWithdrawal>(
  {
    worker_email: { type: String, required: true, lowercase: true, trim: true, index: true },
    worker_name: { type: String, required: true, trim: true },
    withdrawal_coin: { type: Number, required: true, min: 200 },
    withdrawal_amount: { type: Number, required: true, min: 10 },
    payment_system: { type: String, enum: PAYMENT_METHODS, required: true },
    account_number: { type: String, required: true, trim: true, minlength: 4, maxlength: 120 },
    withdraw_date: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'approved'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

export const WithdrawalModel =
  (mongoose.models.Withdrawal as mongoose.Model<IWithdrawal>) ||
  mongoose.model<IWithdrawal>('Withdrawal', withdrawalSchema);
