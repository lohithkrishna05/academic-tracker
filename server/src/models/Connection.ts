import mongoose, { Document, Schema, Types } from 'mongoose';

export type ConnectionStatus = 'pending' | 'accepted';

export interface IConnection extends Document {
  requester: Types.ObjectId;
  recipient: Types.ObjectId;
  /** The two user ids sorted and joined, so one pair can only ever have one connection. */
  pairKey: string;
  status: ConnectionStatus;
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const connectionSchema = new Schema<IConnection>(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    pairKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['pending', 'accepted'], default: 'pending' },
    acceptedAt: { type: Date },
  },
  { timestamps: true }
);

export function pairKeyFor(a: Types.ObjectId | string, b: Types.ObjectId | string) {
  return [String(a), String(b)].sort().join(':');
}

export const Connection = mongoose.model<IConnection>('Connection', connectionSchema);
