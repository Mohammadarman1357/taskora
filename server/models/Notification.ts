import mongoose, { Schema, type Document } from 'mongoose';

export interface INotification extends Document {
  message: string;
  toEmail: string;
  actionRoute: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    message: { type: String, required: true, trim: true, maxlength: 500 },
    toEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    actionRoute: { type: String, required: true, trim: true, default: '/dashboard' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ toEmail: 1, createdAt: -1 });

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<INotification>) ||
  mongoose.model<INotification>('Notification', notificationSchema);
