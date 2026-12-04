import * as T from 'three';
import { createAircraft, doorZ, rowZ } from './aircraft';
import { exterior, farewell } from './journey';

export function mountScene(host: HTMLElement, onAdvance: () => void, onFailure: () => void) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  const scene = new T.Scene();
  scene.background = new T.Color('#dbe6e1');
  scene.fog = new T.FogExp2('#dee5dc', 0.010);
  const camera = new T.PerspectiveCamera(43, 1, 0.055, 220);
  const sky = new T.Mesh(new T.SphereGeometry(150, 36, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { top: { value: new T.Color('#6a9daf') }, horizon: { value: new T.Color('#f9e6c8') } },
    vertexShader: 'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 dir; uniform vec3 top; uniform vec3 horizon; void main(){float h=normalize(dir).y;gl_FragColor=vec4(mix(horizon,top,smoothstep(-0.04,0.46,h)),1.);\n#include <colorspace_fragment>\n}',
  }));
  scene.add(sky);
  scene.add(new T.HemisphereLight('#fff3dd', '#b2bcc9', 1.95));
  const sunlight = new T.DirectionalLight('#ffe4bb', 2.18);
  sunlight.position.set(9, 18, 10); scene.add(sunlight);
  const fill = new T.DirectionalLight('#c4e4ff', 0.85);
  fill.position.set(-9, 4, -8); scene.add(fill);
  let disposed = false;
  const aircraft = createAircraft(scene, () => { if (!disposed) renderer.render(scene,camera); });
  let at = exterior;
  const aimedAt = new T.Vector3();
  let reduced = false;
  let wide = false;
  type Pose = { eye: T.Vector3; look: T.Vector3 };
  type Flight = { path: T.Curve<T.Vector3>; gaze: T.Curve<T.Vector3>; elapsed: number; duration: number; to: number; done: () => void };
  let flight: Flight | undefined;
  function pose(index: number): Pose {
    if (index === exterior) {
      const distance = wide ? 28.5 : Math.max(28, 48 / camera.aspect);
      const center = new T.Vector3(0, 2.45, -6.6);
      return { eye: center.clone().addScaledVector(new T.Vector3(0.85, 0.32, 0.54).normalize(), distance), look: center };
    }
    if (index === farewell) return { eye: new T.Vector3(0,2.5,-12.95), look: new T.Vector3(0,2.32,-16.48) };
    const z = rowZ(index);
    return { eye: new T.Vector3(-0.09,2.63,z + 2.05), look: new T.Vector3(0.19,2.15,z - 1.9) };
  }
  function settle(index: number) {
    at = index;
    const { eye, look } = pose(index);
    camera.position.copy(eye); aimedAt.copy(look); camera.lookAt(look);
    aircraft.accent.visible = index >= 0 && index < farewell;
    aircraft.accent.position.z = rowZ(index) - 0.27;
    aircraft.pickSeat.position.set(0.88,1.85,rowZ(index));
    renderer.render(scene,camera);
  }
  function arrive() {
    if (!flight) return;
    const { to, done } = flight;
    flight = undefined; settle(to); done();
  }
  function move(to: number, instant: boolean, done: () => void) {
    flight = undefined;
    if (instant || at === to || (at === farewell && to === exterior)) {
      settle(to); done(); return;
    }
    const target = pose(to);
    const positions = [camera.position.clone()], targets = [aimedAt.clone()];
    const boarding = at === exterior || to === exterior;
    if (boarding) {
      const eyes = [[8.7,3.15,4.8],[4.1,2.45,doorZ],[2.33,2.6,doorZ],[0.57,2.64,doorZ]];
      const looks = [[2.34,2.35,doorZ],[0.05,2.59,doorZ],[-0.72,2.53,2.26],[-0.5,2.4,0.68]];
      if (to === exterior) { eyes.reverse(); looks.reverse(); }
      positions.push(...eyes.map(([x,y,z]) => new T.Vector3(x,y,z)));
      targets.push(...looks.map(([x,y,z]) => new T.Vector3(x,y,z)));
    }
    positions.push(target.eye); targets.push(target.look);
    aircraft.accent.visible = false;
    const curve = (points: T.Vector3[]) => points.length === 2 ? new T.LineCurve3(points[0],points[1]) : new T.CatmullRomCurve3(points);
    flight = { path: curve(positions), gaze: curve(targets),
      elapsed: 0, duration: boarding ? 2.65 : 0.81, to, done };
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    wide = window.matchMedia('(min-width: 900px)').matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, wide ? 1.65 : 1.45));
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    camera.fov = wide ? 46 : 53;
    camera.setViewOffset(width,height,wide ? -width * 0.16 : 0,0,width,height);
    camera.updateProjectionMatrix();
    if (!flight) settle(at);
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  const pointer = new T.Vector2(), ray = new T.Raycaster();
  function click(event: MouseEvent) {
    if (flight || at === exterior || at === farewell || event.detail > 1) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
    ray.setFromCamera(pointer,camera);
    if (ray.intersectObjects([aircraft.pickSeat, aircraft.pickAisle],false).length) onAdvance();
  }
  let previous: number | undefined;
  const point = new T.Vector3();
  function frame(now: number) {
    const delta = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.12);
    previous = now;
    if (flight) {
      flight.elapsed += delta;
      const t = Math.min(1, flight.elapsed / flight.duration);
      const eased = t * t * (3 - 2 * t);
      flight.path.getPoint(eased,camera.position);
      flight.gaze.getPoint(eased,point); aimedAt.copy(point); camera.lookAt(point);
      if (t === 1) arrive();
    }
    for (const mixer of aircraft.mixers) mixer.update(delta);
    renderer.render(scene,camera);
  }
  function visibility() {
    previous = undefined;
    renderer.setAnimationLoop(document.hidden || reduced ? null : frame);
  }
  function contextLost(e: Event) { e.preventDefault(); onFailure(); }
  canvas.addEventListener('webglcontextlost',contextLost);
  canvas.addEventListener('click',click);
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return {
    move,
    setReduced(value: boolean) {
      reduced = value;
      if (reduced) arrive();
      visibility();
      renderer.render(scene,camera);
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      canvas.removeEventListener('click',click);
      canvas.removeEventListener('webglcontextlost',contextLost);
      for (const mixer of aircraft.mixers) { mixer.stopAllAction(); mixer.uncacheRoot(mixer.getRoot()); }
      const geometries = new Set<T.BufferGeometry>(), paints = new Set<T.Material>();
      scene.traverse(item => {
        if (item instanceof T.InstancedMesh) item.dispose();
        if (item instanceof T.Mesh) {
          geometries.add(item.geometry);
          for (const paint of Array.isArray(item.material) ? item.material : [item.material]) paints.add(paint);
        }
      });
      geometries.forEach(g => g.dispose()); paints.forEach(p => p.dispose()); aircraft.logoTexture.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
