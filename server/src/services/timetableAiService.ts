import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { TIMETABLE_MIME_TYPES } from '../middleware/upload';

export interface DetectedSubject {
  /** Stable key linking slots to subjects in the review step. */
  key: string;
  code: string;
  name: string;
  faculty?: string;
  room?: string;
  type?: 'theory' | 'lab' | 'tutorial';
  credits?: number;
}

export interface DetectedSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectKey: string;
  faculty?: string;
  room?: string;
}

export interface TimetableAnalysis {
  subjects: DetectedSubject[];
  slots: DetectedSlot[];
  warnings: string[];
}

const PROMPT = `You read a college class timetable and return it as JSON.

Return exactly this shape:
{
  "subjects": [{"code": "", "name": "", "faculty": "", "room": "", "type": "theory|lab|tutorial", "credits": 0}],
  "slots": [{"day": "", "start": "", "end": "", "subject_code": "", "subject_name": "", "faculty": "", "room": ""}],
  "notes": ""
}

Rules:
- "credits" is the number in a credits column if the timetable has one; otherwise 0.
- One entry in "subjects" per distinct course. Use the course code printed on the timetable; if there is none, leave code empty.
- If the timetable has a legend mapping abbreviations to full names, use the full name and keep the abbreviation as the code.
- One entry in "slots" per class meeting. "day" is the English weekday name. "start" and "end" are 24-hour HH:MM.
- When columns are period numbers, take the times from the header row. A class spanning several periods is one slot from the first start to the last end.
- Afternoon times written without AM/PM (e.g. 1:00, 2:30) are PM.
- Skip breaks, lunch, library, free periods and blank cells.
- If a cell lists different batches or sections, include each subject once and add a slot for each.
- Do not invent anything. Leave a field empty if it is not on the timetable.
- If the file is not a timetable, return empty arrays and explain in "notes".`;

const DAY_INDEX: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

export function parseDay(value: unknown): number | null {
  const key = clean(value, 20).toLowerCase().replace(/[^a-z]/g, '');
  return key in DAY_INDEX ? DAY_INDEX[key] : null;
}

/** Accepts 9:00, 09.00, 9:00 AM, 13:30, 9 → "HH:MM". Bare 1–7 o'clock is read as afternoon. */
export function parseTime(value: unknown): string | null {
  const text = clean(value, 20).toLowerCase();
  const match = text.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3]?.replace(/\./g, '');
  if (minute > 59 || hour > 23) return null;
  if (meridiem === 'pm' && hour < 12) hour += 12;
  else if (meridiem === 'am' && hour === 12) hour = 0;
  else if (!meridiem && hour >= 1 && hour <= 7) hour += 12;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function normalizeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Turns the model's raw JSON into checked subjects and slots. Exported for tests. */
export function normalizeAnalysis(raw: unknown): TimetableAnalysis {
  const data = (raw && typeof raw === 'object' ? raw : {}) as {
    subjects?: unknown[];
    slots?: unknown[];
    notes?: unknown;
  };
  const warnings: string[] = [];
  const subjects: DetectedSubject[] = [];
  const byCode = new Map<string, DetectedSubject>();
  const byName = new Map<string, DetectedSubject>();

  const addSubject = (input: {
    code?: string;
    name?: string;
    faculty?: string;
    room?: string;
    type?: string;
    credits?: unknown;
  }) => {
    const code = clean(input.code, 40).toUpperCase();
    const name = clean(input.name, 120) || code;
    if (!name) return null;
    const found = (code && byCode.get(code)) || byName.get(normalizeName(name));
    if (found) {
      if (!found.faculty && input.faculty) found.faculty = clean(input.faculty, 120);
      if (!found.room && input.room) found.room = clean(input.room, 80);
      const credits = Number(input.credits);
      if (!found.credits && Number.isFinite(credits) && credits > 0 && credits <= 20) found.credits = credits;
      if (!found.code && code) {
        found.code = code;
        byCode.set(code, found);
      }
      return found;
    }
    const type = ['theory', 'lab', 'tutorial'].includes(String(input.type))
      ? (input.type as DetectedSubject['type'])
      : undefined;
    const credits = Number(input.credits);
    const subject: DetectedSubject = {
      credits: Number.isFinite(credits) && credits > 0 && credits <= 20 ? credits : undefined,
      key: `s${subjects.length + 1}`,
      code,
      name,
      faculty: clean(input.faculty, 120) || undefined,
      room: clean(input.room, 80) || undefined,
      type,
    };
    subjects.push(subject);
    if (code) byCode.set(code, subject);
    byName.set(normalizeName(name), subject);
    return subject;
  };

  for (const item of Array.isArray(data.subjects) ? data.subjects : []) {
    if (item && typeof item === 'object') addSubject(item as Record<string, string>);
  }

  const slots: DetectedSlot[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const item of Array.isArray(data.slots) ? data.slots : []) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, string>;
    const dayOfWeek = parseDay(s.day);
    const startTime = parseTime(s.start);
    const endTime = parseTime(s.end);
    const subject = addSubject({
      code: s.subject_code,
      name: s.subject_name,
      faculty: s.faculty,
      room: s.room,
    });
    if (dayOfWeek === null || !startTime || !endTime || !subject || toMinutes(endTime) <= toMinutes(startTime)) {
      skipped += 1;
      continue;
    }
    const key = `${dayOfWeek}|${startTime}|${endTime}|${subject.key}`;
    if (seen.has(key)) continue;
    seen.add(key);
    slots.push({
      dayOfWeek,
      startTime,
      endTime,
      subjectKey: subject.key,
      faculty: clean(s.faculty, 120) || undefined,
      room: clean(s.room, 80) || undefined,
    });
  }

  slots.sort((a, b) => a.dayOfWeek - b.dayOfWeek || toMinutes(a.startTime) - toMinutes(b.startTime));
  if (skipped) warnings.push(`${skipped} class slot(s) had an unreadable day or time and were skipped.`);
  const notes = clean(data.notes, 500);
  if (notes) warnings.push(notes);
  const unscheduled = subjects.filter((sub) => !slots.some((slot) => slot.subjectKey === sub.key));
  if (unscheduled.length && slots.length) {
    warnings.push(
      `No class times found for: ${unscheduled.map((u) => u.name).join(', ')}. They can still be added as subjects.`
    );
  }
  return { subjects, slots, warnings };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error('not json');
  }
}

export function isTimetableAiConfigured() {
  return Boolean(env.gemini.apiKey);
}

export async function analyzeTimetableFile(file: {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}): Promise<TimetableAnalysis> {
  if (!isTimetableAiConfigured()) {
    throw new AppError(
      'The timetable assistant is not set up yet. Add GEMINI_API_KEY to the server environment.',
      503
    );
  }

  let mimetype = file.mimetype;
  if (/\.csv$/i.test(file.originalname)) mimetype = 'text/csv';
  if (/\.xlsx?$/i.test(file.originalname) || mimetype.includes('spreadsheet') || mimetype.includes('excel')) {
    throw new AppError('Excel files are not supported yet. Save the sheet as PDF or CSV and upload that.', 415);
  }
  if (!TIMETABLE_MIME_TYPES.includes(mimetype)) {
    throw new AppError('Upload an image (PNG, JPG, WEBP), a PDF or a CSV file.', 415);
  }

  const filePart = mimetype.startsWith('text/')
    ? { text: `Timetable file contents:\n${file.buffer.toString('utf8').slice(0, 100_000)}` }
    : { inline_data: { mime_type: mimetype, data: file.buffer.toString('base64') } };

  let response: globalThis.Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.gemini.model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.gemini.apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [filePart, { text: PROMPT }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(90_000),
      }
    );
  } catch (error) {
    console.error('Timetable AI request failed:', (error as Error).message);
    throw new AppError('Could not reach the timetable assistant. Please try again.', 502);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`Timetable AI error ${response.status}:`, detail.slice(0, 500));
    if (response.status === 429) {
      throw new AppError('The timetable assistant is busy or out of quota. Try again in a minute.', 429);
    }
    if (response.status === 400 || response.status === 403) {
      throw new AppError('The timetable assistant rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL.', 502);
    }
    throw new AppError('The timetable assistant failed. Please try again.', 502);
  }

  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  const text = (body.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  if (!text) {
    throw new AppError('The timetable assistant could not read this file. Try a clearer image.', 422);
  }

  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    throw new AppError('The timetable assistant gave an unreadable answer. Please try again.', 502);
  }
  const analysis = normalizeAnalysis(raw);
  if (!analysis.subjects.length) {
    throw new AppError(
      analysis.warnings[analysis.warnings.length - 1] || 'No subjects were found in this file.',
      422
    );
  }
  return analysis;
}
