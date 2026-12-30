'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { BEATS, type BeatId } from '@/lib/semantic/beats';
import { heatCss } from '@/lib/semantic/heat';
import { loadSplat, type Progress, type SplatData } from '@/lib/semantic/splat';
import { loadPoints, type PointData } from '@/lib/semantic/points';

const SplatCanvas = dynamic(() => import('./SplatCanvas').then((m) => m.SplatCanvas), { ssr: false });

const IMG = '/images/semantic/';

export type { PointData };

/**
 * Whether to offer the splat view: a real GPU with memory to spare. Phones,
 * reduced motion, software renderers and low-memory devices keep the points.
 * `?splat` in the URL forces it on (for testing).
 */
function splatCapable(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('splat')) return true;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (mem !== undefined && mem < 4) return false;
  try {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl2');
    if (!g) return false;
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

const forced = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('splat');
const mb = (n: number) => (n / 1e6).toFixed(1);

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
  const [capable] = useState(splatCapable);
  const offerSplat = capable && ((!tapToLoad && !reduced) || forced());
  const [mode, setMode] = useState<'points' | 'splat'>('points');
  const [splat, setSplat] = useState<SplatData | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [splatReady, setSplatReady] = useState(false);
  const [splatError, setSplatError] = useState<string | null>(null);

  const turnSplatOn = () => {
    setMode('splat');
    setSplatError(null);
    if (splat) return;
    loadSplat(setProgress)
      .then(setSplat)
      .catch((e: Error) => {
        setSplatError(e.message);
        setMode('points');
      });
  };
  const splatFailed = (m: string) => {
    setSplatError(m);
    setSplat(null);
    setSplatReady(false);
    setMode('points');
  };
  const [data, setData] = useState<PointData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!armed || noGl || data) return;
    let live = true;
    loadPoints()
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
          <SplatCanvas
            data={data}
            query={Math.max(0, qi)}
            active={visible}
            reduced={reduced}
            mode={mode === 'splat' && splatReady ? 'splat' : 'points'}
            splat={splat}
            onSplatReady={() => setSplatReady(true)}
            onSplatError={splatFailed}
          />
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

      {showCanvas && offerSplat && (
        <div className="ova-splat-mode" role="group" aria-label="View">
          <button type="button" aria-pressed={mode === 'points'} onClick={() => setMode('points')}>
            Points
          </button>
          <button type="button" aria-pressed={mode === 'splat'} onClick={turnSplatOn}>
            Splat{!splat && <span className="ova-faint"> · 20 MB</span>}
          </button>
        </div>
      )}

      {showCanvas && mode === 'splat' && !splatReady && (
        <div className="ova-splat-progress" role="status" aria-live="polite">
          {splat ? (
            <p className="ova-mono">Preparing 532,361 Gaussians…</p>
          ) : (
            <>
              <p className="ova-mono">
                Loading the splat · {mb(progress?.loaded ?? 0)} / {progress?.total ? mb(progress.total) : '…'} MB
              </p>
              <progress max={progress?.total || 1} value={progress?.loaded ?? 0} />
            </>
          )}
        </div>
      )}
      {showCanvas && splatError && mode === 'points' && (
        <p className="ova-splat-progress ova-splat-progress-err" role="alert">
          The splat didn’t load ({splatError}).{' '}
          <button type="button" className="ova-btn" onClick={turnSplatOn}>
            Try again
          </button>
        </p>
      )}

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
        <p className="ova-splat-dated">Recorded before the judge was added.</p>
        {data && (
          <p className="ova-faint ova-splat-src">
            {mode === 'splat' && splatReady
              ? `all ${data.meta.n_gaussians.toLocaleString('en')} Gaussians`
              : `${data.meta.n_points.toLocaleString('en')} of ${data.meta.n_gaussians.toLocaleString('en')} Gaussians`}{' '}
            · {data.meta.scene}
          </p>
        )}
      </div>
    </div>
  );
}
