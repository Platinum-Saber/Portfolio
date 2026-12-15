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
