import mongoose, { Document, Schema, Types } from 'mongoose';

export type TopicStatus = 'not_started' | 'in_progress' | 'completed';

export interface ITopic {
  _id?: Types.ObjectId;
  title: string;
  status: TopicStatus;
  notes?: string;
  importantPoints?: string;
  revisionCount: number;
  resourceLinks: string[];
  confidence: number;
}

export interface ICoreSubject extends Document {
  user: Types.ObjectId;
  name: string;
  isCustom: boolean;
  topics: ITopic[];
  createdAt: Date;
  updatedAt: Date;
}

const topicSchema = new Schema<ITopic>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
    notes: { type: String, maxlength: 10000 },
    importantPoints: { type: String, maxlength: 5000 },
    revisionCount: { type: Number, default: 0, min: 0 },
    resourceLinks: { type: [String], default: [] },
    confidence: { type: Number, default: 1, min: 1, max: 5 },
  },
  { _id: true }
);

const coreSubjectSchema = new Schema<ICoreSubject>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    isCustom: { type: Boolean, default: true },
    topics: { type: [topicSchema], default: [] },
  },
  { timestamps: true }
);

coreSubjectSchema.virtual('progressPercent').get(function progress(this: ICoreSubject) {
  if (!this.topics.length) return 0;
  const done = this.topics.filter((t) => t.status === 'completed').length;
  return Math.round((done / this.topics.length) * 100);
});

coreSubjectSchema.set('toJSON', { virtuals: true });
coreSubjectSchema.set('toObject', { virtuals: true });

export const CoreSubject = mongoose.model<ICoreSubject>('CoreSubject', coreSubjectSchema);

export const DEFAULT_CORE_SUBJECTS: { name: string; topics: string[] }[] = [
  {
    name: 'DBMS',
    topics: ['ER Model', 'SQL', 'Transactions', 'Indexing', 'Normalization'],
  },
  {
    name: 'Operating Systems',
    topics: ['Processes', 'Scheduling', 'Memory Management', 'Deadlocks', 'File Systems'],
  },
  {
    name: 'Computer Networks',
    topics: ['OSI Model', 'TCP/IP', 'Routing', 'HTTP/DNS', 'Security Basics'],
  },
  {
    name: 'OOP',
    topics: ['Classes & Objects', 'Inheritance', 'Polymorphism', 'Encapsulation', 'Design Patterns'],
  },
  {
    name: 'SQL',
    topics: ['Joins', 'Subqueries', 'Indexes', 'Window Functions', 'Query Optimization'],
  },
  {
    name: 'Computer Organization',
    topics: ['Number Systems', 'CPU Pipeline', 'Cache', 'Memory Hierarchy', 'I/O'],
  },
  {
    name: 'Aptitude',
    topics: ['Quantitative', 'Logical Reasoning', 'Verbal', 'Puzzles'],
  },
  {
    name: 'System Design',
    topics: ['Scalability', 'Caching', 'Databases', 'Load Balancing', 'CAP Theorem'],
  },
];
