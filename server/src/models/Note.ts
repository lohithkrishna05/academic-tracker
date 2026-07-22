import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INote extends Document {
  user: Types.ObjectId;
  course?: Types.ObjectId;
  title: string;
  content: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, default: '', maxlength: 50000 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Note = mongoose.model<INote>('Note', noteSchema);
