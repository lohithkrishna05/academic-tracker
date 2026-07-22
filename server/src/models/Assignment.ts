import mongoose, { Document, Schema, Types } from 'mongoose';

export type AssignmentStatus = 'todo' | 'in_progress' | 'submitted' | 'graded' | 'missed';
export type AssignmentPriority = 'low' | 'medium' | 'high';
export type AssignmentType = 'assignment' | 'quiz' | 'lab' | 'project' | 'exam' | 'other';

export interface IAssignmentFile {
  originalName: string;
  filename: string;
  path: string;
  mimetype: string;
  size: number;
}

export interface IAssignment extends Document {
  user: Types.ObjectId;
  course: Types.ObjectId;
  title: string;
  description?: string;
  type: AssignmentType;
  dueDate: Date;
  priority: AssignmentPriority;
  status: AssignmentStatus;
  notes?: string;
  files: IAssignmentFile[];
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<IAssignment>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 5000 },
    type: {
      type: String,
      enum: ['assignment', 'quiz', 'lab', 'project', 'exam', 'other'],
      default: 'assignment',
    },
    dueDate: { type: Date, required: true },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'submitted', 'graded', 'missed'],
      default: 'todo',
    },
    notes: { type: String, maxlength: 5000 },
    files: [
      {
        originalName: String,
        filename: String,
        path: String,
        mimetype: String,
        size: Number,
      },
    ],
  },
  { timestamps: true }
);

export const Assignment = mongoose.model<IAssignment>('Assignment', assignmentSchema);
