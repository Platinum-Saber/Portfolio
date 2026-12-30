/**
 * The bundle for /open-vocabulary-detection, read from the site's own static
 * assets (public/data/semantic/) when the page is built. These are measured
 * results from the FYP repo (Radiance-Environment-Setup, docs/portfolio/
 * semantic_architecture): render them as given, never round or restate them.
 *
 * Import this from server components only: the page prerenders from these,
 * so none of the JSON ships to the browser. Client components take types
 * from ./types and props from the page. The 3D stage fetches the point
 * cloud itself, at runtime.
 */
import contentJson from '../../../public/data/semantic/content.json';
import chartsJson from '../../../public/data/semantic/charts.json';
import examplesJson from '../../../public/data/semantic/examples.json';
import papersJson from '../../../public/data/semantic/papers.json';
import judgeJson from '../../../public/data/semantic/judge.json';
import type { Block, Charts, Content, Examples, Judge, Papers } from './types';

export const content = contentJson as unknown as Content;
export const charts = chartsJson as unknown as Charts;
export const examples = examplesJson as unknown as Examples;
export const judge = judgeJson as unknown as Judge;
export const papers = papersJson as unknown as Papers;

/** Static asset URLs. The bundle names images `img/x.jpg`. */
export const IMG_BASE = '/images/semantic/';
export const DATA_BASE = '/data/semantic/';
export const imgUrl = (src: string) => IMG_BASE + src.replace(/^img\//, '');

/**
 * Intrinsic sizes of the bundle's figures (read with sharp on 2026-12-07), so
 * each <img> reserves its box and the page doesn't shift as they load. A new
 * figure without an entry still renders, at 16:9 until it loads.
 */
const IMG_SIZE: Record<string, [number, number]> = {
  'heat_ceilingfan_lerf.jpg': [900, 506],
  'heat_ceilingfan_struct.jpg': [900, 506],
  'heat_logstump.jpg': [900, 506],
  'heat_microwave.jpg': [900, 506],
  'heat_redtoolchest.jpg': [900, 506],
  'inputs_backroom.jpg': [1280, 720],
  'inputs_flightroom.jpg': [1280, 720],
  'inputs_mid_gate.jpg': [1280, 720],
  'inputs_src_open_fixed.jpg': [1280, 720],
  'judge_chainsaw.jpg': [512, 413],
  'judge_foam.jpg': [512, 385],
  'judge_marker.jpg': [512, 288],
  'judge_shopping_cart.jpg': [511, 512],
  'judge_tricycle.jpg': [512, 388],
  'owl_basketball.jpg': [1698, 315],
  'owl_microwave.jpg': [1698, 315],
  'owl_redtoolchest.jpg': [846, 315],
  'owl_toaster.jpg': [1698, 315],
  'pyramid_crops.jpg': [1280, 720],
  'rerank_hosereel.jpg': [1074, 610],
};
export const imgSize = (src: string): [number, number] =>
  IMG_SIZE[src.replace(/^img\//, '')] ?? [1600, 900];

/** Pipeline order: the offline lane left to right, then the query lane. */
export const pipeline: Block[] = [...content.blocks].sort((a, b) =>
  a.lane === b.lane ? a.x - b.x : a.lane === 'offline' ? -1 : 1,
);

export const paperById = new Map(papers.papers.map((p) => [p.id, p]));
export const blockById = new Map(content.blocks.map((b) => [b.id, b]));

/** `data/charts.json#key` → which chart, by file and key. */
export function chartKey(ref: string): string {
  const [file, key] = ref.replace(/^data\//, '').split('#');
  return `${file.replace(/\.json$/, '')}#${key}`;
}
