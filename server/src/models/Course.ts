import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICourse extends Document {
  user: Types.ObjectId;
  semester: Types.ObjectId;
  name: string;
  code: string;
  faculty?: string;
  credits: number;
  classroom?: string;
  colorTag: string;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const courseSchema = new Schema<ICourse>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    semester: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, maxlength: 40 },
    faculty: { type: String, trim: true, maxlength: 120 },
    credits: { type: Number, default: 3, min: 0, max: 20 },
    classroom: { type: String, trim: true, maxlength: 80 },
    colorTag: { type: String, default: '#0f766e' },
    imageUrl: { type: String },
  },
  { timestamps: true }
);

export const Course = mongoose.model<ICourse>('Course', courseSchema);
