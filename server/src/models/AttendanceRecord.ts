import mongoose, { Document, Schema, Types } from 'mongoose';

export type AttendanceRecordStatus =
  | 'pending'
  | 'present'
  | 'absent'
  | 'cancelled'
  | 'holiday'
  | 'extra';

export interface IAttendanceRecord extends Document {
  user: Types.ObjectId;
  course: Types.ObjectId;
  semester: Types.ObjectId;
  timetable?: Types.ObjectId;
  timetableEntryId?: Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
  status: AttendanceRecordStatus;
  isExtra: boolean;
  conducted: boolean;
  notifiedPending: boolean;
  note?: string;
  markedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    semester: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    timetable: { type: Schema.Types.ObjectId, ref: 'Timetable' },
    timetableEntryId: { type: Schema.Types.ObjectId },
    date: { type: Date, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'present', 'absent', 'cancelled', 'holiday', 'extra'],
      default: 'pending',
      index: true,
    },
    isExtra: { type: Boolean, default: false },
    conducted: { type: Boolean, default: false },
    notifiedPending: { type: Boolean, default: false },
    note: { type: String, maxlength: 1000 },
    markedAt: { type: Date },
  },
  { timestamps: true }
);

attendanceRecordSchema.index(
  { user: 1, course: 1, date: 1, startTime: 1, endTime: 1 },
  { unique: true }
);

export const AttendanceRecord = mongoose.model<IAttendanceRecord>(
  'AttendanceRecord',
  attendanceRecordSchema
);
