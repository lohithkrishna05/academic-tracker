import app from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { startReminderJobs } from './jobs/reminders';

async function bootstrap() {
  try {
    await connectDb();
    app.listen(env.port, () => {
      console.log(`Server running on http://localhost:${env.port}`);
      startReminderJobs();
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
