import mongoose, { Schema, type Document } from 'mongoose';
import type { SubmissionStatus } from '../config/constants.ts';

export interface ISubmission extends Document {
  task_id: string;
  task_title: string;
  payable_amount: number;
  worker_email: string;
  worker_name: string;
  buyer_email: string;
  buyer_name: string;
  submission_details: string;
  submission_date: Date;
  status: SubmissionStatus;
  createdAt: Date;
  updatedAt: Date;
}

const submissionSchema = new Schema<ISubmission>(
  {
    task_id: { type: String, required: true, index: true },
    task_title: { type: String, required: true, trim: true },
    payable_amount: { type: Number, required: true, min: 1 },
    worker_email: { type: String, required: true, lowercase: true, trim: true, index: true },
    worker_name: { type: String, required: true, trim: true },
    buyer_email: { type: String, required: true, lowercase: true, trim: true, index: true },
    buyer_name: { type: String, required: true, trim: true },
    submission_details: { type: String, required: true, trim: true, minlength: 5, maxlength: 5000 },
    submission_date: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate submissions for the same task by the same worker
submissionSchema.index({ task_id: 1, worker_email: 1 }, { unique: true });

export const SubmissionModel =
  (mongoose.models.Submission as mongoose.Model<ISubmission>) ||
  mongoose.model<ISubmission>('Submission', submissionSchema);
