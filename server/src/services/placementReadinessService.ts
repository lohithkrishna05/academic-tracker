import { Types } from 'mongoose';
import { CoreSubject } from '../models/CoreSubject';
import { Application, PipelineStatus } from '../models/Application';

const DSA_SUBJECT_NAMES = [
  'aptitude',
  'dsa',
  'data structures',
  'algorithms',
  'system design',
  'sql',
];

const PIPELINE_SCORE: Record<PipelineStatus, number> = {
  wishlist: 5,
  applied: 25,
  oa: 45,
  interview: 65,
  hr: 80,
  offer: 95,
  joined: 100,
  rejected: 15,
};

export interface PlacementReadinessBreakdown {
  coreSubjects: number;
  dsaProgress: number;
  resumeReadiness: number;
  applicationPipeline: number;
}

export interface PlacementReadinessResult {
  overallScore: number;
  breakdown: PlacementReadinessBreakdown;
  insights: string[];
  label: 'Not ready' | 'Getting started' | 'On track' | 'Placement ready';
}

function subjectProgress(topics: { status: string }[]) {
  if (!topics.length) return 0;
  const done = topics.filter((t) => t.status === 'completed').length;
  const inProgress = topics.filter((t) => t.status === 'in_progress').length;
  return Math.round(((done + inProgress * 0.5) / topics.length) * 100);
}

export async function computePlacementReadiness(
  userId: Types.ObjectId | string
): Promise<PlacementReadinessResult> {
  const [subjects, applications] = await Promise.all([
    CoreSubject.find({ user: userId }),
    Application.find({ user: userId }),
  ]);

  const corePercents = subjects.map((s) => subjectProgress(s.topics));
  const coreSubjects =
    corePercents.length === 0
      ? 0
      : Math.round(corePercents.reduce((a, b) => a + b, 0) / corePercents.length);

  const dsaSubjects = subjects.filter((s) =>
    DSA_SUBJECT_NAMES.some((n) => s.name.toLowerCase().includes(n))
  );
  const dsaPercents = dsaSubjects.map((s) => subjectProgress(s.topics));
  const dsaProgress =
    dsaPercents.length === 0
      ? coreSubjects
      : Math.round(dsaPercents.reduce((a, b) => a + b, 0) / dsaPercents.length);

  let resumeReadiness = 0;
  const withResume = applications.filter((a) => a.resumeNotes || a.atsScore != null);
  if (withResume.length) {
    const atsScores = withResume
      .map((a) => a.atsScore)
      .filter((s): s is number => s != null);
    const atsPart =
      atsScores.length > 0
        ? Math.round(atsScores.reduce((a, b) => a + b, 0) / atsScores.length)
        : 50;
    const notesPart = withResume.some((a) => a.resumeNotes && a.resumeNotes.length > 20)
      ? 30
      : 0;
    resumeReadiness = Math.min(100, atsPart * 0.7 + notesPart + (withResume.length > 0 ? 10 : 0));
  }

  let applicationPipeline = 0;
  if (applications.length) {
    const active = applications.filter((a) => !['rejected'].includes(a.status));
    if (active.length) {
      applicationPipeline = Math.round(
        active.reduce((sum, a) => sum + PIPELINE_SCORE[a.status], 0) / active.length
      );
    }
  }

  const overallScore = Math.round(
    coreSubjects * 0.35 + dsaProgress * 0.25 + resumeReadiness * 0.2 + applicationPipeline * 0.2
  );

  const insights: string[] = [];
  if (coreSubjects < 50) insights.push('Complete more core subject topics to strengthen fundamentals.');
  if (dsaProgress < 60) insights.push('Focus on DSA/Aptitude subjects — they weigh heavily in placements.');
  if (resumeReadiness < 40)
    insights.push('Add resume notes and ATS scores on your placement applications.');
  if (applicationPipeline < 30 && applications.length < 3)
    insights.push('Apply to more companies to build your pipeline.');
  if (overallScore >= 75) insights.push('Strong placement readiness — keep interviewing and revising.');
  if (!insights.length) insights.push('Balanced progress across prep areas. Stay consistent.');

  let label: PlacementReadinessResult['label'] = 'Not ready';
  if (overallScore >= 75) label = 'Placement ready';
  else if (overallScore >= 55) label = 'On track';
  else if (overallScore >= 30) label = 'Getting started';

  return {
    overallScore,
    breakdown: { coreSubjects, dsaProgress, resumeReadiness, applicationPipeline },
    insights,
    label,
  };
}
