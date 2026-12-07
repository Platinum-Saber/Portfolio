'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import type { PointsMeta } from '@/lib/semantic/types';
import { BEATS, type BeatId } from '@/lib/semantic/beats';
import { heatCss } from '@/lib/semantic/heat';

const SplatCanvas = dynamic(() => import('./SplatCanvas').then((m) => m.SplatCanvas), { ssr: false });

const DATA = '/data/semantic/';
const IMG = '/images/semantic/';

export type PointData = {
  meta: PointsMeta;
  xyz: Float32Array;
  rgb: Uint8Array;
  rel: Uint8Array[]; // one per query, in meta.queries order
};

/** Parses backroom_points.bin: float32 xyz [N,3], uint8 rgb [N,3], uint8 relevancy [Q,N]. */
function parse(meta: PointsMeta, buf: ArrayBuffer): PointData {
  const n = meta.n_points;
  const q = meta.queries.length;
  const need = n * 12 + n * 3 + q * n;
  if (buf.byteLength !== need) throw new Error(`point cloud is ${buf.byteLength} bytes, expected ${need}`);
  const xyz = new Float32Array(buf, 0, n * 3);
  const rgb = new Uint8Array(buf, n * 12, n * 3);
  const rel = Array.from({ length: q }, (_, i) => new Uint8Array(buf, n * 15 + i * n, n));
  return { meta, xyz, rgb, rel };
}

let cache: Promise<PointData> | null = null;
function load(): Promise<PointData> {
  if (!cache) {
    cache = Promise.all([
      fetch(DATA + 'backroom_points.json').then((r) => {
        if (!r.ok) throw new Error(`points json: ${r.status}`);
        return r.json() as Promise<PointsMeta>;
      }),
      fetch(DATA + 'backroom_points.bin').then((r) => {
        if (!r.ok) throw new Error(`points bin: ${r.status}`);
        return r.arrayBuffer();
      }),
    ]).then(([m, b]) => parse(m, b));
    cache.catch(() => {
      cache = null; // let a later attempt retry
    });
  }
  return cache;
}

type Props = {
  visible: boolean;
  beat: BeatId | null;
  onBeat: (b: BeatId) => void;
  reduced: boolean;
  tapToLoad: boolean; // phones: a card until the reader asks for 1.9 MB
  noGl: boolean;
};

/**
 * The 3D interlude: the backroom splat as 90,000 points coloured by a query's
 * real relevancy, with its candidate boxes. Query chips, a legend and the
 * query's readout are HTML around the canvas. The canvas module (three.js,
 * R3F, drei) loads only once the data is wanted.
 */
export function SplatStage({ visible, beat, onBeat, reduced, tapToLoad, noGl }: Props) {
  const [armed, setArmed] = useState(!tapToLoad);
  const [data, setData] = useState<PointData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!armed || noGl || data) return;
    let live = true;
    load()
      .then((d) => live && setData(d))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [armed, noGl, data]);

  const beatInfo = BEATS.find((b) => b.id === beat) ?? BEATS[0];
  const qi = useMemo(() => (data ? data.meta.queries.findIndex(beatInfo.match) : -1), [data, beatInfo]);
  const q = data && qi >= 0 ? data.meta.queries[qi] : null;
  const showCanvas = !!data && !noGl;

  return (
    <div className="ova-splat" data-visible={visible ? '' : undefined} data-loaded={showCanvas ? '' : undefined}>
      <div className="ova-splat-view">
        {showCanvas ? (
          <SplatCanvas data={data} query={Math.max(0, qi)} active={visible} reduced={reduced} />
        ) : (
          <div className="ova-splat-card">
            {beatInfo.figure && (
              // eslint-disable-next-line @next/next/no-img-element -- static figure
              <img src={IMG + beatInfo.figure} alt={`${beatInfo.label}: relevancy rendered through the splat over a real photo`} loading="lazy" decoding="async" />
            )}
            <div className="ova-splat-card-body">
              {noGl ? (
                <p>This browser can’t draw WebGL, so the photo shows the same relevancy, rendered through the splat.</p>
              ) : error ? (
                <>
                  <p>The point cloud didn’t load ({error}).</p>
                  <button type="button" className="ova-btn" onClick={() => setError(null)}>
                    Try again
                  </button>
                </>
              ) : armed ? (
                <p className="ova-mono" aria-live="polite">
                  Loading the point cloud…
                </p>
              ) : (
                <button type="button" className="ova-btn" onClick={() => setArmed(true)}>
                  Load the 3D point cloud · 1.9 MB
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="ova-splat-chips" role="group" aria-label="Query">
        {BEATS.map((b) => (
          <button key={b.id} type="button" aria-pressed={b.id === beatInfo.id} onClick={() => onBeat(b.id)}>
            {b.label}
          </button>
        ))}
      </div>

      <div className="ova-splat-readout" aria-live="polite">
        {q ? (
          <>
            <p className="ova-splat-q">
              “{q.text}”{' '}
              <span className="ova-verdict" data-ok={q.accepted ? '' : undefined}>
                {q.accepted ? 'goal accepted' : 'not found'}
              </span>
            </p>
            <p className="ova-splat-shows">{q.shows}</p>
            <dl className="ova-splat-nums">
              <div>
                <dt>negatives</dt>
                <dd>{q.negatives.length}</dd>
              </div>
              <div>
                <dt>peak</dt>
                <dd>{q.peak}</dd>
              </div>
              <div>
                <dt>τ</dt>
                <dd>{q.tau}</dd>
              </div>
              <div>
                <dt>selected</dt>
                <dd>{q.n_selected.toLocaleString('en')}</dd>
              </div>
              <div>
                <dt>accept score</dt>
                <dd>
                  {q.verify.accept_score} <span className="ova-faint">vs {q.verify.threshold}</span>
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="ova-splat-q">“{beatInfo.label}”</p>
        )}
        <div className="ova-splat-legend">
          <span className="ova-heat" style={{ backgroundImage: heatCss() }} aria-hidden />
          <span className="ova-mono">relevancy 0.5 → 0.8+</span>
          <span className="ova-box-key" data-kind="goal" aria-hidden /> <span>accepted goal</span>
          <span className="ova-box-key" data-kind="reject" aria-hidden /> <span>rejected</span>
          <span className="ova-box-key" data-kind="approach" aria-hidden /> <span>approach point</span>
        </div>
        {data && (
          <p className="ova-faint ova-splat-src">
            {data.meta.n_points.toLocaleString('en')} of {data.meta.n_gaussians.toLocaleString('en')} Gaussians · {data.meta.scene}
          </p>
        )}
      </div>
    </div>
  );
}
