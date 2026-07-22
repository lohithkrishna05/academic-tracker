import mongoose, { Document, Schema, Types } from 'mongoose';

export type ExamType = 'mid' | 'end' | 'quiz' | 'viva' | 'practical' | 'surprise';

export interface IExam extends Document {
  user: Types.ObjectId;
  course: Types.ObjectId;
  title: string;
  type: ExamType;
  date: Date;
  syllabus?: string;
  notes?: string;
  status: 'upcoming' | 'completed' | 'missed';
  createdAt: Date;
  updatedAt: Date;
}

const examSchema = new Schema<IExam>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    type: {
      type: String,
      enum: ['mid', 'end', 'quiz', 'viva', 'practical', 'surprise'],
      default: 'mid',
    },
    date: { type: Date, required: true },
    syllabus: { type: String, maxlength: 5000 },
    notes: { type: String, maxlength: 5000 },
    status: {
      type: String,
      enum: ['upcoming', 'completed', 'missed'],
      default: 'upcoming',
    },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>('Exam', examSchema);
