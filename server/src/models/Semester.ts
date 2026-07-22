import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISemester extends Document {
  user: Types.ObjectId;
  name: string;
  startDate?: Date;
  endDate?: Date;
  isArchived: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const semesterSchema = new Schema<ISemester>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    startDate: { type: Date },
    endDate: { type: Date },
    isArchived: { type: Boolean, default: false },
    notes: { type: String, maxlength: 2000 },
  },
  { timestamps: true }
);

export const Semester = mongoose.model<ISemester>('Semester', semesterSchema);
