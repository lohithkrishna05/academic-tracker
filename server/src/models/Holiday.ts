import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IHoliday extends Document {
  user: Types.ObjectId;
  semester?: Types.ObjectId;
  date: Date;
  endDate?: Date;
  name: string;
  appliesToAllCourses: boolean;
  courseIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const holidaySchema = new Schema<IHoliday>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    semester: { type: Schema.Types.ObjectId, ref: 'Semester' },
    date: { type: Date, required: true, index: true },
    endDate: { type: Date },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    appliesToAllCourses: { type: Boolean, default: true },
    courseIds: [{ type: Schema.Types.ObjectId, ref: 'Course' }],
  },
  { timestamps: true }
);

export const Holiday = mongoose.model<IHoliday>('Holiday', holidaySchema);
