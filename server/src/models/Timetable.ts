import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITimetableEntry {
  _id?: Types.ObjectId;
  dayOfWeek: number; // 0=Sun .. 6=Sat
  startTime: string; // "HH:mm"
  endTime: string;
  course: Types.ObjectId;
  faculty?: string;
  room?: string;
}

export interface ITimetable extends Document {
  user: Types.ObjectId;
  semester: Types.ObjectId;
  name: string;
  version: number;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  isActive: boolean;
  sourceType: 'manual' | 'pdf' | 'image' | 'excel';
  sourceFile?: {
    originalName: string;
    filename: string;
    path: string;
    mimetype: string;
    size: number;
  };
  entries: ITimetableEntry[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const entrySchema = new Schema<ITimetableEntry>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    faculty: { type: String, maxlength: 120 },
    room: { type: String, maxlength: 80 },
  },
  { _id: true }
);

const timetableSchema = new Schema<ITimetable>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    semester: { type: Schema.Types.ObjectId, ref: 'Semester', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    version: { type: Number, required: true, default: 1 },
    effectiveFrom: { type: Date, required: true },
    effectiveTo: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    sourceType: {
      type: String,
      enum: ['manual', 'pdf', 'image', 'excel'],
      default: 'manual',
    },
    sourceFile: {
      originalName: String,
      filename: String,
      path: String,
      mimetype: String,
      size: Number,
    },
    entries: { type: [entrySchema], default: [] },
    notes: { type: String, maxlength: 2000 },
  },
  { timestamps: true }
);

timetableSchema.index({ user: 1, semester: 1, version: -1 });

export const Timetable = mongoose.model<ITimetable>('Timetable', timetableSchema);
