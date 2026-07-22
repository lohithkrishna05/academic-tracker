import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IReminderOffsets {
  assignment: number[];
  exam: number[];
  attendance: number[];
  placement: number[];
}

export interface IDashboardWidgets {
  semester: boolean;
  assignments: boolean;
  attendance: boolean;
  placementPrep: boolean;
  attendancePredictor: boolean;
  placementReadiness: boolean;
}

export const defaultDashboardWidgets: IDashboardWidgets = {
  semester: true,
  assignments: true,
  attendance: true,
  placementPrep: true,
  attendancePredictor: false,
  placementReadiness: false,
};

export interface IUserSettings extends Document {
  user: Types.ObjectId;
  theme: 'light' | 'dark' | 'system';
  emailNotifications: boolean;
  pushNotifications: boolean;
  inAppNotifications: boolean;
  reminderOffsetsMinutes: IReminderOffsets;
  dashboardWidgets: IDashboardWidgets;
  createdAt: Date;
  updatedAt: Date;
}

const defaultOffsets = [7 * 24 * 60, 3 * 24 * 60, 24 * 60, 12 * 60, 60];

const userSettingsSchema = new Schema<IUserSettings>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    emailNotifications: { type: Boolean, default: true },
    pushNotifications: { type: Boolean, default: false },
    inAppNotifications: { type: Boolean, default: true },
    reminderOffsetsMinutes: {
      assignment: { type: [Number], default: defaultOffsets },
      exam: { type: [Number], default: defaultOffsets },
      attendance: { type: [Number], default: [24 * 60] },
      placement: { type: [Number], default: defaultOffsets },
    },
    dashboardWidgets: {
      semester: { type: Boolean, default: true },
      assignments: { type: Boolean, default: true },
      attendance: { type: Boolean, default: true },
      placementPrep: { type: Boolean, default: true },
      attendancePredictor: { type: Boolean, default: false },
      placementReadiness: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const UserSettings = mongoose.model<IUserSettings>('UserSettings', userSettingsSchema);
