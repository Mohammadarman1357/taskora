import mongoose, { Schema, type Document } from 'mongoose';
import type { AuthProvider, UserRole } from '../config/constants.ts';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  photoURL: string;
  role: UserRole;
  coins: number;
  reserved_coins: number;
  authProvider: AuthProvider;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      default: '',
    },
    photoURL: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
      type: String,
      enum: ['worker', 'buyer', 'admin'],
      required: true,
      default: 'worker',
      index: true,
    },
    coins: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    reserved_coins: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    authProvider: {
      type: String,
      enum: ['password', 'google'],
      default: 'password',
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, coins: -1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
