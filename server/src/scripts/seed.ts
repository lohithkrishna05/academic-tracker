import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDb } from '../config/db';
import { User } from '../models/User';
import { UserSettings } from '../models/UserSettings';
import { Semester } from '../models/Semester';
import { Course } from '../models/Course';
import { Assignment } from '../models/Assignment';
import { Attendance } from '../models/Attendance';
import { Exam } from '../models/Exam';
import { Application } from '../models/Application';
import { CoreSubject } from '../models/CoreSubject';
import { prepSuggestionsFor } from '../constants/academics';

async function seed() {
  await connectDb();

  const email = 'demo@academictracker.app';
  await Promise.all([
    User.deleteMany({ email }),
    UserSettings.deleteMany({}),
  ]);

  const password = await bcrypt.hash('password123', 12);
  const user = await User.create({
    name: 'Demo Student',
    email,
    password,
    year: 3,
    branch: 'CSE',
    rollNumber: 'DEMO001',
    prepSeeded: true,
    isEmailVerified: true,
  });
  // password already hashed — bypass double hash by using update if pre-save hashes again
  await User.collection.updateOne({ _id: user._id }, { $set: { password } });

  await UserSettings.create({ user: user._id });

  const semester = await Semester.create({
    user: user._id,
    name: 'Semester 6',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-05-31'),
  });

  const course = await Course.create({
    user: user._id,
    semester: semester._id,
    name: 'Database Systems',
    code: 'CS301',
    faculty: 'Dr. Rao',
    credits: 4,
    classroom: 'B-204',
    colorTag: '#0f766e',
  });

  await Attendance.create({
    user: user._id,
    course: course._id,
    classesAttended: 28,
    totalClasses: 34,
    targetPercent: 75,
    history: [],
  });

  await Assignment.create([
    {
      user: user._id,
      course: course._id,
      title: 'ER Diagram Submission',
      type: 'assignment',
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      priority: 'high',
      status: 'todo',
    },
    {
      user: user._id,
      course: course._id,
      title: 'SQL Lab 4',
      type: 'lab',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      priority: 'medium',
      status: 'in_progress',
    },
  ]);

  await Exam.create({
    user: user._id,
    course: course._id,
    title: 'Mid Semester Exam',
    type: 'mid',
    date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    status: 'upcoming',
  });

  await Application.create({
    user: user._id,
    company: 'Infosys',
    role: 'Systems Engineer',
    packageLpa: 6.5,
    location: 'Bangalore',
    deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    status: 'applied',
    applyLink: 'https://example.com/apply',
  });

  await CoreSubject.insertMany(
    prepSuggestionsFor('CSE').map((s) => ({
      user: user._id,
      name: s.name,
      isCustom: false,
      topics: s.topics.map((title, idx) => ({
        title,
        status: idx === 0 ? 'completed' : idx === 1 ? 'in_progress' : 'not_started',
        revisionCount: idx === 0 ? 2 : 0,
        resourceLinks: [],
        confidence: idx === 0 ? 4 : 2,
      })),
    }))
  );

  console.log('Seed complete');
  console.log('Login: demo@academictracker.app / password123');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
