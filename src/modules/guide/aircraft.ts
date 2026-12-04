import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import logoUrl from '@/assets/chasquifly-logo.png';
import { stops } from './journey';

const red = '#a01b2d';
const navy = '#1b2a4a';
export const rowZ = (index: number) => -1.9 - index * 1.38;
export const doorZ = 2.7;
type Point = [number, number, number];

export function createAircraft(scene: T.Scene, redraw: () => void) {
  const materials = new Map<string, T.MeshStandardMaterial>();
  const material = (color: string) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.76 }));
    return materials.get(color)!;
  };
  function mesh(parent: T.Object3D, shape: T.BufferGeometry, paint: T.Material, at: Point) {
    const object = new T.Mesh(shape, paint);
    object.position.set(...at);
    parent.add(object);
    return object;
  }
  function box(parent: T.Object3D, size: Point, at: Point, color: string, radius = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new T.BoxGeometry(...size);
    return mesh(parent, geometry, material(color), at);
  }
  const sphere = new T.SphereGeometry(1, 24, 16);
  function oval(parent: T.Object3D, at: Point, scale: Point, color: string) {
    const part = mesh(parent, sphere, material(color), at);
    part.scale.set(...scale);
    return part;
  }
  function beam(parent: T.Object3D, start: Point, end: Point, radius: number, color: string) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const rod = mesh(parent, new T.CylinderGeometry(radius, radius, a.distanceTo(b), 12), material(color), start);
    rod.position.lerp(b, 0.5);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
    return rod;
  }
  const logoTexture = new T.TextureLoader().load(logoUrl, redraw);
  logoTexture.colorSpace = T.SRGBColorSpace;
  const logo = new T.MeshBasicMaterial({ map: logoTexture, alphaTest: 0.03, polygonOffset: true, polygonOffsetFactor: -2 });
  // Knock out the white backing of the original artwork so the livery follows the aircraft paint.
  logo.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.81, 0.95, min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b));');
  };
  // The shell is open at the boarding door. Nose, cabin and tail share the same coordinates.
  const rings = [[-22.5, 0.04, 3.15], [-21, 0.6, 2.9], [-18, 1.65, 2.55], [-15, 2.34, 2.3],
    [1.7, 2.34, 2.3], [3.7, 2.34, 2.3], [4.6, 2.23, 2.28], [5.9, 1.88, 2.09],
    [7.1, 1.24, 1.87], [7.8, 0.55, 1.76], [7.98, 0.02, 1.74]];
  const shellVertices: number[] = [], glassVertices: number[] = [], stripeVertices: number[] = [];
  const ringPoint = ([z, r, y]: number[], angle: number): Point => [r * Math.cos(angle), y + r * 0.86 * Math.sin(angle), z];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < 96; s++) {
      const a = s * Math.PI / 48, b = (s + 1) * Math.PI / 48;
      const mid = (a + b) / 2, height = Math.sin(mid);
      if (r === 4 && Math.cos(mid) > 0 && height > -0.66 && height < 0.57) continue;
      const windshield = (r === 6 || r === 7) && height > 0.24 && height < 0.77;
      const vertices = windshield ? glassVertices : height < -0.42 && height > -0.57 ? stripeVertices : shellVertices;
      const p = ringPoint(rings[r], a), q = ringPoint(rings[r], b);
      const u = ringPoint(rings[r + 1], a), v = ringPoint(rings[r + 1], b);
      vertices.push(...p, ...q, ...u, ...q, ...v, ...u);
    }
  }
  for (const [vertices, color] of [[shellVertices, '#fff6e6'], [glassVertices, '#263c51'], [stripeVertices, red]] as const) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    const smooth = mergeVertices(geo);
    smooth.computeVertexNormals();
    geo.dispose();
    const paint = material(color);
    paint.side = T.DoubleSide;
    mesh(scene, smooth, paint, [0, 0, 0]);
  }
  const livery = mesh(scene, new T.PlaneGeometry(3.55, 3.55 * 937 / 1678), logo, [2.345, 2.35, -0.35]);
  livery.rotation.y = Math.PI / 2;

  // Swept wings are tapered solids with a different height at root and tip.
  function foil(root: Point, tip: Point, rootChord: number, tipChord: number, thickness: number, color: string) {
    const corners = [root, tip, [tip[0], tip[1], tip[2] - tipChord], [root[0], root[1], root[2] - rootChord]] as Point[];
    const vertices = [...corners, ...corners.map(([x,y,z]) => [x, y - thickness, z])].flat();
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
    geo.computeVertexNormals();
    material(color).side = T.DoubleSide;
    return mesh(scene, geo, material(color), [0,0,0]);
  }
  for (const sign of [-1, 1]) {
    foil([sign * 1.65, 1.44, -4.7], [sign * 12.2, 2.16, -11.15], 4.25, 1.15, 0.16, '#e1e6e6');
    foil([sign * 12.2, 2.16, -11.15], [sign * 12.65, 3.03, -11.72], 1.15, 0.52, 0.09, red);
    foil([sign * 0.65, 3, -17.5], [sign * 4.95, 3.55, -20.45], 2.75, 0.8, 0.13, '#c5d2d8');
    const engine = mesh(scene, new T.CylinderGeometry(0.78, 0.6, 2.45, 32), material('#edf1ee'), [sign * 4.6, 0.63, -5.9]);
    engine.rotation.x = Math.PI / 2;
    oval(scene, [sign * 4.6, 0.63, -4.66], [0.68, 0.68, 0.05], navy);
    oval(scene, [sign * 4.6, 0.63, -4.59], [0.18, 0.18, 0.14], '#a3b7bb');
    for (const z of [-7.7, 4.4]) {
      const x = sign * (z < 0 ? 1.65 : 0.32);
      beam(scene, [x, 0.88, z], [x, -0.52, z], 0.12, '#84979b');
      oval(scene, [x, -0.55, z], [0.21, 0.43, 0.43], '#24313c');
    }
  }
  foil([0, 3.7, -15.8], [0.04, 8.3, -20.3], 5.4, 1.22, 0.12, red);
  foil([0.06, 5.1, -17.22], [0.08, 7.3, -19.95], 0.43, 0.3, 0.04, '#ffd7a8');

  // Apron, distant terminal and the Andean skyline.
  box(scene, [240, 0.12, 240], [0, -1.07, 0], '#c3bdab');
  oval(scene, [0, -0.994, -6], [3.4, 0.012, 14.4], '#a3a194');
  for (let i = -3; i <= 3; i++) {
    box(scene, [0.036, 0.012, 120], [i * 8.5, -1, 0], '#aaa99d');
    box(scene, [120, 0.012, 0.036], [0, -1, i * 8.5], '#aaa99d');
  }
  box(scene, [0.13, 0.022, 50], [0, -0.985, 20], '#e3aa48');
  for (let i = 0; i < 22; i++) {
    const ridge = mesh(scene, new T.ConeGeometry(6 + (i % 4) * 2, 6 + (i * 7 % 9), 5), material(i % 2 ? '#91a6a9' : '#a3b1af'), [-54 + i * 4.7, 1, -52 - i % 3 * 4]);
    ridge.rotation.y = i;
    ridge.scale.x = 1.8;
  }
  box(scene, [2.8, 2.4, 38], [-29, 0.18, -8], '#8ea8ad');
  box(scene, [4.4, 0.22, 40], [-29, 1.48, -8], '#e3e4db');
  box(scene, [0.11, 1.15, 37], [-27.55, 0.5, -8], '#537c89');
  for (let i = 0; i < 17; i++) box(scene, [0.16, 1.45, 0.09], [-27.47,0.49,10 - i * 2.2], '#dae2df');
  box(scene, [1.5, 6.5, 1.5], [-33,2.2,8], '#c1c9c5');
  box(scene, [3.5, 1.5, 3.5], [-33,5.7,8], '#557e8c', 0.18);
  box(scene, [4.1, 0.26, 4.1], [-33,6.53,8], '#e2e5de');

  // Ground stairs lead to the actual aperture in the starboard wall.
  for (let i = 0; i < 9; i++) {
    const height = 1.97 - i * 0.215;
    box(scene, [0.36, height, 1.48], [2.38 + i * 0.34, -1 + height / 2, doorZ], '#d8d8c9');
  }
  for (const z of [doorZ - 0.76, doorZ + 0.76]) {
    beam(scene, [2.25, 1.88, z], [5.18, 0.05, z], 0.045, '#919d9a');
    for (const i of [0,4,8]) beam(scene, [2.38 + i * 0.34, 0.96 - i * 0.215, z], [2.38 + i * 0.34, 1.79 - i * 0.215, z], 0.035, '#919d9a');
  }
  box(scene, [4.23, 0.1, 20.4], [0, 0.98, -6.2], '#535962');
  box(scene, [0.94, 0.018, 19.6], [0, 1.04, -6.1], '#973448');
  for (const sign of [-1, 1]) {
    box(scene, [0.023, 0.021, 19.6], [sign * 0.44, 1.05, -6.1], '#f2cb9e');
    for (let r = 0; r < stops.length; r++) {
      const z = rowZ(r);
      box(scene, [0.68, 0.48, 1.35], [sign * 1.47, 3.4, z], '#e1ddd2', 0.085);
      box(scene, [0.024,0.026,0.24],[sign * 1.126,3.34,z], '#a4a49e',0.01);
    }
    box(scene, [0.048, 0.03, 14], [sign * 1.14, 3.18, -8.07], '#fff5d3');
  }
  for (let r = 0; r < stops.length; r += 2) {
    box(scene,[0.68,0.04,1.2],[0,4.275,rowZ(r)],'#fff6dc',0.02);
  }
  const instances: { geometry: T.BufferGeometry; paint: T.Material; transforms: T.Matrix4[] }[] = [];
  function repeated(size: Point, paint: T.Material, rounded = 0) {
    const entry = { geometry: rounded ? new RoundedBoxGeometry(...size, 2, rounded) : new T.BoxGeometry(...size), paint, transforms: [] as T.Matrix4[] };
    instances.push(entry);
    return (x: number, y: number, z: number, tilt = 0) => {
      const matrix = new T.Matrix4().makeRotationX(tilt);
      entry.transforms.push(matrix.setPosition(x, y, z));
    };
  }
  const back = repeated([0.67, 0.91, 0.18], material(navy), 0.085);
  const pad = repeated([0.67, 0.16, 0.64], material('#394d69'), 0.065);
  const cover = repeated([0.47, 0.31, 0.21], material('#ffeddb'), 0.045);
  const seatLogo = repeated([0.35, 0.195, 0.009], logo);
  const arm = repeated([0.061, 0.083, 0.55], material('#8a949a'), 0.024);
  const base = repeated([0.31, 0.37, 0.36], material('#56616b'));
  const frame = repeated([0.12, 0.74, 0.57], material('#c1c4be'), 0.055);
  const pane = repeated([0.14, 0.59, 0.43], material('#98cbd7'), 0.062);
  for (let r = 0; r < stops.length; r++) {
    const z = rowZ(r);
    for (const sign of [-1, 1]) {
      frame(sign * 2.21, 2.32, z); pane(sign * 2.20, 2.32, z);
      for (const column of [0.88, 1.63]) {
        const x = sign * column;
        base(x, 1.23, z); pad(x, 1.5, z);
        back(x, 1.94, z - 0.24, -0.09);
        cover(x, 2.28, z - 0.27, -0.09);
        seatLogo(x, 2.28, z - 0.157, -0.09);
        arm(x - 0.33, 1.72, z); arm(x + 0.33, 1.72, z);
      }
    }
    // Exterior windows sit on the skin; interior panes face the aisle.
    for (const sign of [-1, 1]) {
      oval(scene, [sign * 2.33, 2.57, z], [0.044, 0.28, 0.2], '#345569');
    }
  }
  for (const batch of instances) {
    const object = new T.InstancedMesh(batch.geometry, batch.paint, batch.transforms.length);
    batch.transforms.forEach((matrix, i) => object.setMatrixAt(i, matrix));
    scene.add(object);
  }
  box(scene, [3.62, 2.5, 0.11], [0, 2.22, -16.45], '#dacfbf', 0.05);
  mesh(scene, new T.PlaneGeometry(1.64, 0.92), logo, [0, 2.71, -16.38]);
  const accent = box(scene, [0.50, 0.025, 0.215], [0.88, 2.438, rowZ(0) - 0.28], '#ee9a44', 0.01);
  accent.material = new T.MeshBasicMaterial({ color: '#ffc472' });
  accent.visible = false;
  const pickSeat = new T.Mesh(new T.BoxGeometry(0.8, 1.27, 0.83), new T.MeshBasicMaterial({ visible: false }));
  const pickAisle = new T.Mesh(new T.BoxGeometry(1.15, 0.03, 17.7), pickSeat.material);
  pickAisle.position.set(0, 1.08, -7.3);
  scene.add(pickSeat, pickAisle);

  // Articulated figures with separate clips for greeting, luggage and window gazes.
  const mixers: T.AnimationMixer[] = [];
  function person(x: number, z: number, role: 'crew' | 'luggage' | 'seated', index: number, angle = 0) {
    const seated = role === 'seated', crew = role === 'crew';
    const skin = ['#ba8066','#dda887','#a26956','#cf9275'][index % 4];
    const fabric = crew ? navy : ['#507b79','#b35e4d','#677c98','#ba905c'][index % 4];
    const body = new T.Group();
    body.position.set(x, seated ? 1.53 : 1.03, z);
    body.rotation.y = angle;
    scene.add(body);
    const hip = seated ? 0.04 : 0.76;
    for (const side of [-1,1]) {
      if (seated) beam(body,[side * 0.1,hip,0],[side * 0.11,hip,0.32],0.083,navy);
      beam(body,[side * 0.105, hip, seated ? 0.32 : 0],[side * 0.12, seated ? -0.37 : 0.08, seated ? 0.35 : 0.02],0.076,navy);
      oval(body,[side * 0.12,seated ? -0.38 : 0.065,seated ? 0.4 : 0.064],[0.088,0.065,0.14],'#303844');
    }
    oval(body,[0,hip + 0.27,0],[0.235,0.35,0.15],fabric);
    const head = new T.Group(); head.name = 'Head'; head.position.set(0,hip + 0.72,0); body.add(head);
    oval(head,[0,0,0],[0.149,0.188,0.142],skin);
    oval(head,[0,0.095,-0.021],[0.154,0.113,0.145],'#40363b');
    oval(head,[0,-0.009,0.14],[0.032,0.041,0.035],skin);
    oval(head,[0,-0.066,0.132],[0.036,0.009,0.009],'#925d54');
    for (const side of [-1,1]) oval(head,[side * 0.059,0.025,0.132],[0.015,0.013,0.008],'#40363b');
    if (crew) {
      oval(head,[0,0.035,-0.14],[0.085,0.082,0.071],'#40363b');
      box(body,[0.155,0.087,0.10],[0,hip + 0.51,0.099],red,0.023).rotation.z = -0.28;
      box(body,[0.076,0.027,0.02],[0.096,hip + 0.41,0.14],'#e4bf88',0.008);
    }
    for (const side of [-1,1]) {
      const limb = new T.Group(); limb.name = side > 0 ? 'Gesture' : 'Arm';
      limb.position.set(side * 0.2,hip + 0.47,0); body.add(limb);
      const raised = side > 0 && !seated;
      const elbow: Point = [side * (raised ? 0.19 : 0.054), raised ? 0.022 : -0.214, 0.03];
      const hand: Point = [side * (raised ? 0.25 : 0.055), raised ? 0.257 : -0.32, seated ? 0.24 : 0.1];
      beam(limb,[0,0,0],elbow,0.07,fabric); beam(limb,elbow,hand,0.052,skin);
      oval(limb,hand,[0.059,0.077,0.042],skin);
    }
    const duration = 2.4 + (index % 4) * 0.47;
    const track = seated ? 'Head.rotation[y]' : 'Gesture.rotation[z]';
    const range = seated ? 0.52 : crew ? 0.42 : 0.65;
    const mixer = new T.AnimationMixer(body);
    const action = mixer.clipAction(new T.AnimationClip(role, duration, [
      new T.NumberKeyframeTrack(track,[0,duration * 0.35,duration * 0.67,duration],[0,range,-range * 0.33,0]),
    ]));
    action.play(); action.time = index % duration; mixers.push(mixer);
  }
  person(-1.05, 2.35, 'crew', 0, 1.12);
  person(-1.13, -15.55, 'crew', 1, 0.3);
  person(0.85, -15.69, 'crew', 2, -0.36);
  person(-1.28, rowZ(3) + 0.56, 'luggage', 1, -1.1);
  box(scene,[0.43,0.31,0.62],[-1.59,2.62,rowZ(3) + 0.69],'#ad7244',0.07);
  beam(scene,[-1.43,2.52,rowZ(3) + 0.39],[-1.38,2.52,rowZ(3) + 0.59],0.028,navy);
  for (const [row, sign] of [[0,-1],[1,1],[2,-1],[4,1],[5,-1],[6,1],[7,-1],[8,1],[9,-1]]) {
    person(1.63 * sign, rowZ(row), 'seated', row + 2, sign * 0.15);
  }
  return { accent, pickSeat, pickAisle, mixers, logoTexture };
}
