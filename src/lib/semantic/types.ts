/**
 * Types for the /open-vocabulary-detection bundle (public/data/semantic/).
 *
 * Client-safe: no JSON imports here, so the story's client components can
 * share these without pulling the bundle into the browser.
 */

export type Lane = 'offline' | 'query';

export type Equation = { tex: string; explain: string };
export type Stat = { k: string; v: string };
export type Figure = { src: string; caption: string };
export type ChartRef = { data: string; kind: string };

export type Block = {
  id: string;
  lane: Lane;
  x: number;
  y: number;
  title: string;
  /** What the block holds, drawn as chips in the diagram; `used: false` is extracted but unread by the default query. */
  diagram_parts?: DiagramPart[];
  kicker: string;
  io: { in: string; out: string };
  summary: string;
  detail: string[];
  algorithm?: string[];
  equations?: Equation[];
  numbers?: Stat[];
  images?: Figure[];
  chart?: ChartRef;
  chart2?: ChartRef;
  papers: string[];
};

/** The part of a block the client diagram needs. */
export type DiagramPart = { label: string; used: boolean; note?: string };
export type DiagramBlock = Pick<Block, 'id' | 'lane' | 'x' | 'y' | 'title' | 'diagram_parts'>;

export type TestingSection = {
  id: string;
  title: string;
  summary?: string;
  points?: string[];
  equations?: Equation[];
  chart?: ChartRef;
  chart2?: ChartRef;
};

export type Content = {
  intro: {
    title: string;
    subtitle: string;
    context: string;
    headline_numbers: Stat[];
    lanes: Record<Lane, string>;
  };
  blocks: Block[];
  edges: [string, string][];
  testing: TestingSection[];
  provenance: string;
};

export type CurvePoint = { t: number | null; hits: number; wrong: number; fire: number };
export type Curve = { n_pos: number; n_neg: number; points: CurvePoint[] };

export type Score = {
  text: string;
  scene: string;
  absent: boolean;
  s: number;
  peak: number;
  owl: number;
  contrast: number | null;
  relevancy_rank: number;
  hit: boolean;
};

export type StripItem = {
  text: string;
  scene: string;
  absent: boolean;
  hit: boolean;
  contrast: number;
};

export type GateRun = {
  goals: number;
  hits_at_0_absent: number;
  hit_auc: number;
  threshold: number;
  at_threshold: { hits: number; wrong: number; fire: number };
  loso: { hits: number; wrong: number; fire: number };
};

export type MethodRow = GateRun & { method: string; n_pos: number };
export type LadderRow = GateRun & { step: string };
export type ProgressRow = {
  date: string;
  label: string;
  set: string;
  goal_rate: number;
  accepted_rate_at_0_absent: number;
};

export type Charts = {
  source: string;
  set: string;
  acceptance_curve: { old_1dec: Curve; proposed: Curve };
  scores: { old_1dec: Score[]; proposed: Score[] };
  contrast_strip: StripItem[];
  methods: MethodRow[];
  ladder: LadderRow[];
  progress: ProgressRow[];
  progress_note: string;
  heldout: { note: string; rows: HeldoutRow[] };
  absent_rates: { note: string; rows: AbsentRateRow[]; threshold_tradeoff: TradeoffRow[] };
  studies: StudyRow[];
  studies_note: string;
};

/** A phrase set scored once: right / wrong / not found. */
export type HeldoutRow = {
  set: string;
  split: string;
  frozen: string | null;
  n: number;
  right: number;
  wrong: number;
  not_found: number;
  source: string;
};
export type AbsentRateRow = { set: string; split: string; n: number; accepted: number; examples: string[]; source: string };
export type TradeoffRow = { threshold: number; dev_right: number; dev_absents: number; note: string };
export type StudyRow = { date: string; idea: string; result: string; adopted: boolean; source: string };

/** One pool4 phrase, scored with and without the judge; `accept_score` is null where the search found no candidate. */
export type JudgePoint = {
  text: string;
  scene: string;
  tier: string;
  kind: 'right' | 'wrong' | 'absent';
  accept_score: number | null;
  p_yes: number | null;
  asked: boolean;
  accepted_before: boolean;
  accepted: boolean;
};
export type JudgeExample = {
  phrase: string;
  scene: string;
  img: string;
  box_shows: string;
  role: 'caught' | 'recovered' | 'fooled';
  p_yes: number;
  accepted_before: boolean;
  accepted: boolean;
  in_room: boolean;
};
type JudgeCounts = { right: number; wrong: number; absent: number };
export type Judge = {
  present: number;
  absent: number;
  n: number;
  thresholds: { without_judge: number; with_judge: number };
  counts: { accepted_before: JudgeCounts; accepted: JudgeCounts };
  points: JudgePoint[];
  examples: JudgeExample[];
};

export type VocabLogit = { label: string; logit: number; synonym_ignored: boolean };
export type ContrastExample = {
  scene: string;
  query: string;
  frame: string;
  query_logit: number;
  query_owl: number;
  top_vocab: VocabLogit[];
  candidate_contrast: number;
  accept_score: number;
  accepted: boolean;
  threshold: number;
};

export type Verify = {
  available: boolean;
  model: string;
  vocabulary: number;
  chosen_relevancy_rank: number;
  accept_score: number;
  threshold: number;
  accepted: boolean;
  ms: number;
};

export type Examples = {
  rerank_hosereel: {
    query: string;
    scene: string;
    beta: number;
    candidates: {
      relevancy_rank: number;
      cluster_score: number;
      owl: number;
      contrast: number;
      prod: number;
    }[];
    verify: Verify;
  };
  contrast: ContrastExample[];
};

export type Paper = {
  id: string;
  title: string;
  authors: string;
  venue: string;
  url: string;
  role: string;
  blocks: string[];
};

export type Papers = { verified: string; papers: Paper[] };

/* -- The point cloud (fetched at runtime by the 3D stage) ------------------ */

export type Vec3 = [number, number, number];

export type Candidate = {
  rank: number;
  relevancy_rank: number;
  score: number;
  n: number;
  centroid: Vec3;
  box_min: Vec3;
  box_max: Vec3;
  owl: number;
  contrast: number | null;
  approach: Vec3;
};

export type PointQuery = {
  text: string;
  negatives: string[];
  floor: number;
  shows: string;
  peak: number;
  tau: number;
  n_selected: number;
  candidates: Candidate[];
  verify: Verify;
  accepted: boolean;
};

export type PointsMeta = {
  scene: string;
  run: string;
  n_gaussians: number;
  n_points: number;
  sampling: string;
  frame: string;
  layout: string[];
  bounds: { min: Vec3; max: Vec3 };
  camera_positions: Vec3[];
  queries: PointQuery[];
};
