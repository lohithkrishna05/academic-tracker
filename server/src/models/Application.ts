import mongoose, { Document, Schema, Types } from 'mongoose';

export type PipelineStatus =
  | 'wishlist'
  | 'applied'
  | 'oa'
  | 'interview'
  | 'hr'
  | 'offer'
  | 'joined'
  | 'rejected';

export interface IInterviewNote {
  date?: Date;
  questionsAsked?: string;
  mistakes?: string;
  learning?: string;
  resources?: string;
}

export interface IApplication extends Document {
  user: Types.ObjectId;
  company: string;
  role: string;
  packageLpa?: number;
  location?: string;
  eligibility?: string;
  applyLink?: string;
  deadline?: Date;
  status: PipelineStatus;
  notes?: string;
  resumeNotes?: string;
  atsScore?: number;
  interviewNotes: IInterviewNote[];
  createdAt: Date;
  updatedAt: Date;
}

const applicationSchema = new Schema<IApplication>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    packageLpa: { type: Number, min: 0 },
    location: { type: String, maxlength: 120 },
    eligibility: { type: String, maxlength: 1000 },
    applyLink: { type: String, maxlength: 500 },
    deadline: { type: Date },
    status: {
      type: String,
      enum: ['wishlist', 'applied', 'oa', 'interview', 'hr', 'offer', 'joined', 'rejected'],
      default: 'wishlist',
    },
    notes: { type: String, maxlength: 5000 },
    resumeNotes: { type: String, maxlength: 5000 },
    atsScore: { type: Number, min: 0, max: 100 },
    interviewNotes: [
      {
        date: Date,
        questionsAsked: String,
        mistakes: String,
        learning: String,
        resources: String,
      },
    ],
  },
  { timestamps: true }
);

export const Application = mongoose.model<IApplication>('Application', applicationSchema);
