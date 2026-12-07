'use client';

import { useEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { packedMatchesFile, recolorFile, recolorPacked, type SplatData } from '@/lib/semantic/splat';

type Props = {
  data: SplatData;
  query: number;
  visible: boolean;
  onReady: () => void;
  onError: (message: string) => void;
};

type Live = {
  lib?: typeof import('@sparkjsdev/spark');
  spark?: SparkRenderer;
  mesh?: SplatMesh;
  inPlace?: boolean; // Spark kept file order and colour bytes: recolour its packed array
  shown?: number; // the query the mesh currently shows
};

/**
 * The real splat, all 532,361 Gaussians, drawn by Spark. The file is in the
 * splat's own frame (z up); rotation.x = -π/2 maps (x, y, z) to (x, z, −y),
 * the point cloud's frame, so the boxes and camera positions line up as they
 * are. A query change recolours the Gaussians from the relevancy file (RGB
 * only; opacity, scales and rotations stay). Spark itself is fetched on the
 * first mount, which is the reader's first switch to the splat view.
 */
export function GaussianSplat({ data, query, visible, onReady, onError }: Props) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const live = useRef<Live>({});
  const [built, setBuilt] = useState(0);
  const visibleRef = useRef(visible);
  const cbs = useRef({ onReady, onError });
  useEffect(() => {
    cbs.current = { onReady, onError };
  });

  const build = async (lib: Live['lib'] & object, bytes: Uint8Array): Promise<SplatMesh> => {
    const mesh = new lib.SplatMesh({ fileBytes: bytes, fileType: lib.SplatFileType.SPLAT, lod: false });
    mesh.rotation.x = -Math.PI / 2;
    await mesh.initialized;
    return mesh;
  };

  // Renderer and mesh: once.
  useEffect(() => {
    let cancelled = false;
    const L = live.current;
    (async () => {
      const lib = await import('@sparkjsdev/spark');
      if (cancelled) return;
      const spark = new lib.SparkRenderer({ renderer: gl, enableLod: false });
      // A copy: the loader may transfer the buffer to its worker.
      const mesh = await build(lib, data.bytes.slice());
      if (cancelled) {
        mesh.dispose();
        spark.dispose();
        return;
      }
      const packed = mesh.packedSplats?.packedArray;
      L.lib = lib;
      L.spark = spark;
      L.mesh = mesh;
      L.inPlace = !!packed && packedMatchesFile(data.bytes, packed, data.meta.n_gaussians);
      L.shown = -1;
      const scene = get().scene;
      scene.add(spark);
      scene.add(mesh);
      mesh.visible = spark.visible = visibleRef.current;
      setBuilt((b) => b + 1);
      cbs.current.onReady();
    })().catch((e: Error) => !cancelled && cbs.current.onError(e.message));
    return () => {
      cancelled = true;
      const scene = get().scene;
      if (L.mesh) {
        scene.remove(L.mesh);
        L.mesh.dispose();
      }
      if (L.spark) {
        scene.remove(L.spark);
        L.spark.dispose();
      }
      live.current = {};
    };
  }, [data, gl, get]);

  // Recolour for the current query (and once the mesh exists).
  useEffect(() => {
    let cancelled = false;
    const apply = async () => {
      const L = live.current;
      if (!L.mesh || !L.lib || L.shown === query) return;
      const floor = data.meta.queries[query]?.floor ?? 0.5;
      const rel = data.rel[query];
      if (!rel) return;
      if (L.inPlace && L.mesh.packedSplats?.packedArray) {
        recolorPacked(data.bytes, rel, floor, L.mesh.packedSplats.packedArray);
        L.mesh.packedSplats.needsUpdate = true;
        L.mesh.updateVersion();
        L.shown = query;
        get().invalidate();
        return;
      }
      // Fallback: rebuild from a recoloured copy of the file.
      const next = await build(L.lib, recolorFile(data.bytes, rel, floor));
      if (cancelled || live.current !== L) {
        next.dispose();
        return;
      }
      const scene = get().scene;
      next.visible = L.mesh.visible;
      scene.add(next);
      scene.remove(L.mesh);
      L.mesh.dispose();
      L.mesh = next;
      L.shown = query;
    };
    apply().catch((e: Error) => !cancelled && cbs.current.onError(e.message));
    return () => {
      cancelled = true;
    };
  }, [built, query, data, get]);

  // Show or hide without unloading, so switching back is instant.
  useEffect(() => {
    visibleRef.current = visible;
    const L = live.current;
    if (L.mesh) L.mesh.visible = visible;
    if (L.spark) L.spark.visible = visible;
    get().invalidate();
  }, [built, visible, get]);

  return null;
}
