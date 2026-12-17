/**
 * The bundle for /visuomotor-drone-policy, read from public/data/svnet/ when
 * the page is built. Measured results from the FYP repo (Radiance-Environment-
 * Setup, docs/portfolio/svnet_student): render them as given.
 *
 * Server components only. flights.json goes to the client in slices (each
 * flight's error trace) and whole to the replay, which fetches it, with the
 * training rollouts, only when its chapter approaches.
 */
import contentJson from '../../../public/data/svnet/content.json';
import metricsJson from '../../../public/data/svnet/metrics.json';
import flightsJson from '../../../public/data/svnet/flights.json';
import trainingJson from '../../../public/data/svnet/training.json';
import papersJson from '../../../public/data/svnet/papers.json';
import videosJson from '../../../public/data/svnet/videos.json';
import updateJson from '../../../public/data/svnet/update_17dec.json';
import robustnessJson from '../../../public/data/svnet/robustness.json';
import frameJson from '../../../public/data/svnet/frame.json';
import coursesJson from '../../../public/data/svnet/courses.json';
import type { Chapter, CohortId, Content, Courses, Coverage, Flights, FrameData, Metrics, Paper, Robustness, StudentId, Training, Update, UpdateChapter, Videos } from './types';

export const content = contentJson as unknown as Content;
export const metrics = metricsJson as unknown as Metrics;
export const flights = flightsJson as unknown as Flights;
export const videos = videosJson as unknown as Videos;
export const update = updateJson as unknown as Update;
export const robustness = robustnessJson as unknown as Robustness;
export const frame = frameJson as unknown as FrameData;
export const courses = coursesJson as unknown as Courses;

/** Papers, with the roles the 17 Dec update rewrote. */
export const papers = (papersJson as unknown as { papers: Paper[] }).papers.map((p) => ({
  ...p,
  role: update.replace.papers_role_update[p.id] ?? p.role,
}));

/** The students by version (the page never shows their code names). */
export const VERSION: Record<StudentId, 'v1' | 'v2' | 'v3' | 'v4'> = {
  Maverick: 'v1',
  Maverick_c: 'v2',
  Maverick_cn: 'v3',
  Maverick_cnd: 'v4',
};

/** The 17 Dec chapters; the DAgger chapter leans on the DAgger paper (its 17 Dec role: "the idea behind v4"). */
const updateChapters: UpdateChapter[] = update.chapters.map((c) => (c.id === 'dagger' ? { ...c, papers: ['dagger'] } : c));

export const updateChapter = (id: string): UpdateChapter => {
  const c = updateChapters.find((ch) => ch.id === id);
  if (!c) throw new Error(`svnet: no 17 Dec chapter ${id}`);
  return c;
};

const training = trainingJson as unknown as Training;

export const COHORTS: CohortId[] = ['p4_smoke', 'p4_wide', 'p4_beta_wide'];

/** Only the small parts of training.json the server charts need (not the 330 KB of rollouts). */
export const coverage: Record<CohortId, Coverage & { label: string }> = Object.fromEntries(
  COHORTS.map((c) => [c, { ...training.cohorts[c].coverage, label: training.cohorts[c].label }]),
) as Record<CohortId, Coverage & { label: string }>;
export const betaLoss = training.cohorts.p4_beta_wide.commNet_loss;

export const DATA_BASE = '/data/svnet/';
export const VIDEO_BASE = '/video/svnet/';
export const IMG_BASE = '/images/svnet/';
/** The bundle names media `video/x.mp4`; the site serves them from /video/svnet/. */
export const mediaUrl = (src: string) => VIDEO_BASE + src.replace(/^video\//, '');

export const chapter = (id: string): Chapter => {
  const c = content.chapters.find((ch) => ch.id === id);
  if (!c) throw new Error(`svnet: no chapter ${id}`);
  return c;
};

/** Which chapters cite each paper, for the cards' "Used in" links. */
export const citedIn = (paperId: string) => [...content.chapters, ...updateChapters].filter((c) => c.papers?.includes(paperId));

/** "2m 58s" / "34.6s" / "136m 35s" → seconds. */
export function seconds(s: string): number {
  const m = /(?:(\d+)m)?\s*(?:([\d.]+)s)?/.exec(s.trim());
  return (m?.[1] ? Number(m[1]) * 60 : 0) + (m?.[2] ? Number(m[2]) : 0);
}
