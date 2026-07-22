import mongoose from 'mongoose';
import { env } from './env';

export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);

  let uri = env.mongodbUri;

  if (env.useMemoryDb || uri === 'memory') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const memory = await MongoMemoryServer.create();
    uri = memory.getUri('academic-tracker');
    console.log('Using in-memory MongoDB (dev only)');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
