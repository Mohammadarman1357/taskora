import mongoose, { Schema, type Document } from 'mongoose';
import type { PaymentStatus } from '../config/constants.ts';

export interface IPayment extends Document {
  buyer_email: string;
  package_label: string;
  amount: number;
  coins: number;
  transaction_id: string;
  payment_status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    buyer_email: { type: String, required: true, lowercase: true, trim: true, index: true },
    package_label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    coins: { type: Number, required: true, min: 1 },
    transaction_id: { type: String, required: true, unique: true, index: true },
    payment_status: {
      type: String,
      enum: ['paid', 'demo_paid', 'pending', 'failed'],
      default: 'paid',
    },
  },
  { timestamps: true }
);

export const PaymentModel =
  (mongoose.models.Payment as mongoose.Model<IPayment>) ||
  mongoose.model<IPayment>('Payment', paymentSchema);
