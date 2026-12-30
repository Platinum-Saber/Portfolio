/**
 * Types for the /visuomotor-drone-policy bundle (public/data/svnet/), as the
 * FYP repo's docs/portfolio/svnet_student/build_bundle.py writes it.
 */
export type Vec3 = [number, number, number];

export type CohortId = 'p4_smoke' | 'p4_wide' | 'p4_beta_wide';
export type PilotId = 'expert' | CohortId;

export type KV = { k: string; v: string };

export type Chapter = {
  id: string;
  title: string;
  kicker?: string;
  summary?: string;
  detail?: string[];
  steps?: KV[];
  equations?: { tex: string; explain: string }[];
  diagram?: { blocks: { id: string; label: string; sub: string }[]; edges: [string, string][] };
  numbers?: KV[];
  videos?: string[];
  papers?: string[];
  chart?: string;
  chart3d?: string;
  table?: string;
};

export type Content = {
  intro: {
    title: string;
    subtitle: string;
    headline_numbers: { k: string; v: string; was: string }[];
    honesty: string;
  };
  chapters: Chapter[];
  provenance: string;
  links: { previous_page: { title: string; path: string } };
};

export type Video = { src: string; poster: string; bytes: number; from: string };
export type Videos = Record<string, Video>;

export type OffBy = Record<'0.3' | '0.5' | '1.0' | '2.0', number | null>;

export type Flight = {
  time_aligned_mean_m: number;
  time_aligned_max_m: number;
  first_time_off_by_s: OffBy;
  end_distance_to_goal_m: number;
  end_speed_mps: number;
  max_speed_mps: number;
  mean_height_m: number;
  per_point_mean_m?: number;
  per_point_max_m?: number;
  per_point_within_0_3m?: number;
};

export type Cohort = {
  label: string;
  method: string;
  reps: number;
  rate: number;
  start_bounds: { pos_xy_m: number; pos_z_m: number; vel_xy_mps: number; vel_z_mps: number; quat: number };
  rollouts: number;
  samples: number;
  rollout_gb: number;
  wallclock: Record<'rollout' | 'observe' | 'histNet' | 'commNet' | 'deploy', string>;
  commNet_peak_vram_mib: number;
  commNet_final_loss: { train: number; test: number };
  histNet_final_loss: { train: number; test: number };
  flight: Flight & { 'per_point_within_0.3m': number; per_point_mean_m: number; per_point_max_m: number };
};

export type Metrics = {
  expert: Flight;
  cohorts: Record<CohortId, Cohort>;
  notes: string[];
};

export type Pilot = {
  label: string;
  video: string;
  three: Vec3[];
  err_m: number[];
  speed_mps: number[];
  metrics: Flight;
};

export type Flights = {
  course: string;
  scene: string;
  dt_s: number;
  t: number[];
  desired: { three: Vec3[]; speed_mps: number[] };
  waypoints: { id: string; t: number; course: Vec3; three: Vec3 }[];
  pilots: Record<PilotId, Pilot>;
};

export type Coverage = {
  rollouts: number;
  states: number;
  percentiles_m: { p50: number; p90: number; p99: number; max: number };
  frac_beyond: Record<string, number>;
  hist: { edges_m: number[]; fraction: number[] };
};

export type TrainingCohort = {
  label: string;
  commNet_loss: { train: number[]; test: number[] };
  histNet_loss: { train: number[]; test: number[] };
  coverage: Coverage;
  sample_rollouts: { t0: number; p: Vec3[] }[];
};

export type Training = { cohorts: Record<CohortId, TrainingCohort>; notes: string[] };

export type Paper = { id: string; title: string; authors: string; venue: string; url: string; role: string };

/* -- the 17 Dec update (update_17dec.json, robustness.json, frame.json, courses.json) -- */

/** The students by code name; the page only ever shows v1-v4 (Update.names). */
export type StudentId = 'Maverick' | 'Maverick_c' | 'Maverick_cn' | 'Maverick_cnd';
export type EvalPilot = 'expert' | StudentId;

export type UpdateChapter = Chapter & {
  after: string;
  video_caption?: string;
  chart_caption?: string;
  table_columns?: string[];
  image?: string;
  image_caption?: string;
};

export type Update = {
  date: string;
  intro: {
    subtitle: string;
    headline_numbers: { k: string; v: string; was?: string; vs?: string }[];
    honesty: string;
  };
  chapters: UpdateChapter[];
  replace: {
    honesty_bullets: string[];
    limits: string[];
    cost: {
      summary: string;
      rows: { course: string; rollouts_kept: number; rollout_gb: number; both_students_and_evals: string }[];
      note: string;
    };
    provenance: string;
    papers_role_update: Record<string, string>;
  };
  names: Record<'v1' | 'v2' | 'v3' | 'v4', string> & { note: string };
};

export type EvalFlight = { c: number; ok: boolean; per_point_max_m: number; time_aligned_max_m: number; end_m: number; max_height_m: number };
export type EvalResult = {
  ok: number;
  n: number;
  per_point_median_m: number;
  per_point_worst_m: number;
  time_aligned_worst_m: number;
  end_median_m: number;
  end_worst_m: number;
  flights?: EvalFlight[];
};
export type EvalRun = { method: string; seed: number; pilots: Partial<Record<EvalPilot, EvalResult>> };

export type Robustness = {
  courses: Record<string, { label: string; evals: EvalRun[]; totals: Partial<Record<EvalPilot, { ok: number; n: number }>> }>;
  off_course: Record<string, Partial<Record<EvalPilot, EvalResult>>>;
  methods: Record<string, string>;
  success_rule: string;
  pilots: Record<EvalPilot, string>;
  notes: string[];
};

export type FrameData = {
  course: string;
  method: string;
  seed: number;
  desired_height_m: number[];
  t: number[];
  frames: { c: number; mass_kg: number; thrust_coeff: number }[];
  pilots: Partial<Record<StudentId, { label: string; summary: EvalResult; height_m: number[][]; ok: boolean[] }>>;
  histnet_r2: Record<string, unknown>;
  c_hat_over_c: Record<string, unknown>;
  why: string;
  videos: Partial<Record<StudentId, string>> & { note?: string };
};

export type CourseFlight = { three: Vec3[]; err_m: number[]; height_m: number[]; speed_mps: number[]; summary?: unknown };
export type Course = {
  course: string;
  cohort: string;
  label: string;
  expert: string;
  query: string | null;
  object: { three: Vec3; extent_three: { lo: Vec3; hi: Vec3 }; approach_three: Vec3 } | null;
  duration_s: number;
  path_length_m: number;
  mean_speed_mps: number;
  max_speed_mps: number;
  t: number[];
  desired_three: Vec3[];
  waypoints: { id: string; t: number; three: Vec3 }[];
  flights: Record<'expert' | 'Maverick_cn' | 'Maverick_cnd', CourseFlight>;
  videos: Record<'expert' | 'Maverick_cn' | 'Maverick_cnd', string>;
};
export type Courses = { frames: Record<string, string>; dt_s: number; courses: Course[] };

/* -- the 30 Dec update (update_30dec.json, loop.json, gain.json, hover.json, offset.json) -- */

export type NewChapter = Omit<UpdateChapter, 'steps'> & { steps?: { title: string; text: string }[]; table_caption?: string };

export type Update30 = {
  date: string;
  intro: Update['intro'];
  chapters: NewChapter[];
  replace: {
    honesty_bullets: string[];
    limits: string[];
    courses_chapter: { last_detail_append: string; replace_detail: { starts_with: string; with: string } };
    dagger_chapter: { last_detail_append: string };
    cost: { rows: { course: string; rollouts_kept: number; wall_clock: string }[]; note: string };
    provenance: string;
  };
};

export type LoopObject = { phrase: string; stop: boolean; three: Vec3; extent_three: { lo: Vec3; hi: Vec3 }; approach_three: Vec3 };
export type LoopTrack = { t: number[]; three: Vec3[]; speed_mps: number[]; dist_to_stop_m: number[] };
export type LoopFlight = LoopTrack & { video: string; handover_t: number[] };
export type LoopEval = { ok: number; n: number; flights: { method: string; seed: number; ok: boolean; end_m: number }[] };
/** The three-goal route: both flights of it, the plan, and every test flight. Same frame as courses.json. */
export type Loop = {
  instruction: string;
  waypoints: { id: string; t: number; three: Vec3 }[];
  objects: LoopObject[];
  flights: { one_student: LoopFlight; per_leg: LoopFlight };
  planned: LoopTrack;
  evals: Record<'one_student' | 'per_leg' | 'per_leg_histnet_gain', LoopEval>;
};

export type Gain = {
  students: { course: string; n: number; ok_histnet: number; ok_measured: number; end_median_histnet_m: number; end_median_measured_m: number }[];
  total: { n: number; ok_histnet: number; ok_measured: number; gained: number; lost: number };
};

export type HoverRun = { course_s: number; v_max_mps: number; t_after_end_s: number[]; dist_to_goal_m: number[][]; median_m: number[]; video: string };
export type Hover = { old: HoverRun; new: HoverRun };

export type Offset = { rows: { start_offset_m: number | string; student: number; expert: number; n: number; by_course: Record<string, number> }[] };
