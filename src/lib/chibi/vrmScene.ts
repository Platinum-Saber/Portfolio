import {
  AmbientLight,
  Clock,
  DirectionalLight,
  Object3D,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';

/**
 * Raphael's 3D model (public/models/raphael-2.vrm, built by
 * scripts/build-raphael-vrm.mjs) in a small orbit viewer for /lab/raphael.
 *
 * Loaded only when the visitor asks for it (ModelViewer.tsx), so three.js and
 * the 3.3 MB model never cost anything on a plain visit.
 *
 * She stands relaxed (arms down from the T-pose the file is saved in),
 * breathes, blinks every few seconds and follows the pointer with her eyes;
 * the hair and coat swing on the model's own spring bones. With reduced
 * motion she stands still and only moves when dragged.
 */
export type VrmView = { dispose(): void };

export async function mountVrm(
  canvas: HTMLCanvasElement,
  opts: { url: string; still: boolean; onProgress?(f: number): void },
): Promise<VrmView> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 1.6));
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(1, 2, 2.5);
  scene.add(key);

  const camera = new PerspectiveCamera(24, 1, 0.1, 50);
  camera.position.set(0, 1.25, 3.6);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.05, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 1.2;
  controls.maxDistance = 5;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.update();

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync(opts.url, (e) => {
    if (e.total) opts.onProgress?.(e.loaded / e.total);
  });
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm); // 0.x files face -Z
  vrm.scene.traverse((o) => {
    o.frustumCulled = false;
  });
  scene.add(vrm.scene);

  // Frame her: the camera looks at her chest, the orbit pivots there.
  const head = vrm.humanoid.getNormalizedBoneNode('head');
  const headY = head ? head.getWorldPosition(new Vector3()).y : 1.4;
  controls.target.set(0, headY * 0.72, 0);
  camera.position.set(0, headY * 0.8, headY * 2.5);
  controls.update();

  // Relaxed pose: arms down from the T-pose.
  const bone = (n: Parameters<typeof vrm.humanoid.getNormalizedBoneNode>[0]) =>
    vrm.humanoid.getNormalizedBoneNode(n);
  const lUpper = bone('leftUpperArm');
  const rUpper = bone('rightUpperArm');
  const lLower = bone('leftLowerArm');
  const rLower = bone('rightLowerArm');
  const spine = bone('spine');
  const chest = bone('chest') ?? bone('upperChest');
  const neck = bone('neck');
  if (lUpper) lUpper.rotation.z = 1.2;
  if (rUpper) rUpper.rotation.z = -1.2;
  if (lLower) lLower.rotation.z = 0.15;
  if (rLower) rLower.rotation.z = -0.15;

  // Eyes follow the pointer (a target just in front of the camera plane).
  const gaze = new Object3D();
  scene.add(gaze);
  if (vrm.lookAt) vrm.lookAt.target = gaze;
  const pointer = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  };
  if (!opts.still) window.addEventListener('pointermove', onMove, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const clock = new Clock();
  let t = 0;
  let nextBlink = 2 + Math.random() * 3;
  let visible = true;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  io.observe(canvas);

  let raf = 0;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 1 / 20);
    if (!visible || document.hidden) return;
    t += dt;
    if (!opts.still) {
      // Breathing and a slow sway.
      if (spine) spine.rotation.x = 0.02 * Math.sin(t * 1.6);
      if (chest) chest.rotation.z = 0.015 * Math.sin(t * 0.7);
      if (neck) neck.rotation.y = 0.06 * Math.sin(t * 0.45);
      if (lUpper) lUpper.rotation.z = 1.2 - 0.03 * Math.sin(t * 1.6);
      if (rUpper) rUpper.rotation.z = -1.2 + 0.03 * Math.sin(t * 1.6);
      // Blink: 150 ms, every 2-6 s.
      const since = t - nextBlink;
      const blink = since < 0 ? 0 : since < 0.15 ? Math.sin((since / 0.15) * Math.PI) : 0;
      if (since >= 0.15) nextBlink = t + 2 + Math.random() * 4;
      vrm.expressionManager?.setValue('blink', blink);
      // Gaze target in front of her, offset by the pointer.
      const camDir = camera.position.clone().sub(controls.target).normalize();
      gaze.position
        .copy(controls.target)
        .addScaledVector(camDir, 1.5)
        .add(new Vector3(pointer.x * 0.6, headY * 0.28 + pointer.y * 0.4, 0));
    } else if (vrm.lookAt) {
      gaze.position.copy(camera.position);
    }
    controls.update();
    vrm.update(dt);
    renderer.render(scene, camera);
  };
  frame();

  const onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
  };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      controls.dispose();
      VRMUtils.deepDispose(vrm.scene);
      renderer.dispose();
    },
  };
}
