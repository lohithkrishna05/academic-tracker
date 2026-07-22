import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAttendanceEntry {
  date: Date;
  status: 'present' | 'absent' | 'late' | 'excused';
  note?: string;
}

export interface IAttendance extends Document {
  user: Types.ObjectId;
  course: Types.ObjectId;
  classesAttended: number;
  totalClasses: number;
  targetPercent: number;
  history: IAttendanceEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, unique: true },
    classesAttended: { type: Number, default: 0, min: 0 },
    totalClasses: { type: Number, default: 0, min: 0 },
    targetPercent: { type: Number, default: 75, min: 0, max: 100 },
    history: [
      {
        date: { type: Date, required: true },
        status: {
          type: String,
          enum: ['present', 'absent', 'late', 'excused'],
          required: true,
        },
        note: String,
      },
    ],
  },
  { timestamps: true }
);

attendanceSchema.virtual('percent').get(function percent(this: IAttendance) {
  if (!this.totalClasses) return 0;
  return Math.round((this.classesAttended / this.totalClasses) * 1000) / 10;
});

attendanceSchema.set('toJSON', { virtuals: true });
attendanceSchema.set('toObject', { virtuals: true });

export const Attendance = mongoose.model<IAttendance>('Attendance', attendanceSchema);
