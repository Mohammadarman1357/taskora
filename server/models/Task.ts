import mongoose, { Schema, type Document } from 'mongoose';
import type { TaskStatus } from '../config/constants.ts';

export interface ITask extends Document {
  task_title: string;
  task_detail: string;
  category: string;
  required_workers: number;
  original_workers: number;
  approved_count: number;
  payable_amount: number;
  completion_date: string;
  submission_info: string;
  task_image_url: string;
  buyer_email: string;
  buyer_name: string;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    task_title: { type: String, required: true, trim: true, minlength: 4, maxlength: 160 },
    task_detail: { type: String, required: true, trim: true, minlength: 10, maxlength: 4000 },
    category: { type: String, trim: true, default: 'General' },
    required_workers: { type: Number, required: true, min: 0 },
    original_workers: { type: Number, required: true, min: 1 },
    approved_count: { type: Number, required: true, default: 0, min: 0 },
    payable_amount: { type: Number, required: true, min: 1 },
    completion_date: { type: String, required: true, index: true },
    submission_info: { type: String, required: true, trim: true, maxlength: 2000 },
    task_image_url: { type: String, default: '', trim: true },
    buyer_email: { type: String, required: true, lowercase: true, trim: true, index: true },
    buyer_name: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

taskSchema.index({ status: 1, required_workers: 1, completion_date: 1 });
taskSchema.index({ createdAt: -1 });

export const TaskModel =
  (mongoose.models.Task as mongoose.Model<ITask>) || mongoose.model<ITask>('Task', taskSchema);
