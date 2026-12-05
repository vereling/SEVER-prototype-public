import * as THREE from "three";
import { grateAlpha, grateTexture, industrialMaterial, lambert } from "./ps1.ts";
import { tagLight, type LightId } from "./lightToggles.ts";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
}

export interface Arena {
  group: THREE.Group;
  obstacles: Obstacle[];
  radius: number;
  steam: THREE.Mesh[];
}

const box = new THREE.BoxGeometry(1, 1, 1);
const bolt = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);

function featherTexture(vertical = false) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = vertical ? 64 : 96;
  canvas.height = vertical ? 256 : 96;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (vertical) {
    const across = ctx.createLinearGradient(0, 0, canvas.width, 0);
    across.addColorStop(0, "rgba(255,255,255,0)");
    across.addColorStop(0.32, "rgba(255,255,255,0.55)");
    across.addColorStop(0.5, "rgba(255,255,255,0.85)");
    across.addColorStop(0.68, "rgba(255,255,255,0.55)");
    across.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "destination-in";
    const length = ctx.createLinearGradient(0, 0, 0, canvas.height);
    length.addColorStop(0, "rgba(255,255,255,0)");
    length.addColorStop(0.16, "rgba(255,255,255,0.75)");
    length.addColorStop(0.82, "rgba(255,255,255,1)");
    length.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = length;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const mist = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
    mist.addColorStop(0, "rgba(255,255,255,0.8)");
    mist.addColorStop(0.38, "rgba(255,255,255,0.42)");
    mist.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const shaftTex = featherTexture(true);
const vaporTex = featherTexture(false);

interface PartInstance {
  scale: [number, number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
}

/** Collapse repeated static pieces into one draw while preserving each transform. */
function parts(
  group: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  specs: PartInstance[],
) {
  const mesh = new THREE.InstancedMesh(geo, mat, specs.length);
  const transform = new THREE.Object3D();
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    transform.position.set(...spec.position);
    transform.rotation.set(...(spec.rotation ?? [0, 0, 0]));
    transform.scale.set(...spec.scale);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  }
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function coldSpot(
  group: THREE.Group,
  x: number,
  z: number,
  lookX: number,
  lookZ: number,
  steam: THREE.Mesh[],
  id: LightId,
) {
  const spot = new THREE.SpotLight(0xb8d8ff, 24, 30, 0.19, 0.5, 1.45);
  tagLight(spot, id);
  spot.position.set(x, 15, z);
  spot.target.position.set(lookX, 0.9, lookZ);
  group.add(spot, spot.target);

  const shaftGroup = new THREE.Group();
  const start = new THREE.Vector3(x, 14.5, z);
  const end = new THREE.Vector3(lookX, 0.35, lookZ);
  const axis = end.clone().sub(start);
  shaftGroup.position.copy(start).add(end).multiplyScalar(0.5);
  shaftGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
  for (const angle of [0, Math.PI / 2]) {
    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, axis.length()),
      new THREE.MeshBasicMaterial({
        color: 0x9ccaff,
        map: shaftTex,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    shaft.rotation.y = angle;
    shaft.renderOrder = 1;
    shaft.userData.arenaMist = true;
    shaftGroup.add(shaft);
  }
  group.add(shaftGroup);

  for (let i = 0; i < 4; i++) {
    const u = 0.22 + i * 0.18;
    const hang = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: i > 1 ? 0xc8dce8 : 0xaedcff,
        map: vaporTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    hang.position.lerpVectors(start, end, u);
    hang.userData.mode = "hang";
    hang.userData.homeX = hang.position.x;
    hang.userData.homeY = hang.position.y;
    hang.userData.homeZ = hang.position.z;
    hang.userData.phase = x * 0.1 + i * 0.7;
    hang.userData.rate = 0.35 + i * 0.08;
    hang.userData.layer = i;
    hang.renderOrder = 3;
    hang.userData.arenaMist = true;
    group.add(hang);
    steam.push(hang);
  }
  return spot;
}

function softSpot(
  group: THREE.Group,
  color: number,
  intensity: number,
  position: [number, number, number],
  target: [number, number, number],
  angle: number,
  id: LightId,
) {
  const spot = new THREE.SpotLight(color, intensity, 28, angle, 0.9, 1.55);
  tagLight(spot, id);
  spot.position.set(...position);
  spot.target.position.set(...target);
  group.add(spot, spot.target);
  return spot;
}

export function pulseSteam(arena: Arena, t: number, camera?: THREE.Camera, phase = 0, phases = 1) {
  for (let i = 0; i < arena.steam.length; i++) {
    if (phases > 1 && i % phases !== phase) continue;
    const m = arena.steam[i];
    const mat = m.material as THREE.MeshBasicMaterial;
    if (m.userData.mode === "hang") {
      const k = 0.5 + 0.5 * Math.sin(t * m.userData.rate + m.userData.phase);
      m.position.set(
        m.userData.homeX + Math.sin(t * 0.22 + m.userData.phase) * 0.28,
        m.userData.homeY + Math.sin(t * 0.18 + m.userData.phase * 2) * 0.2,
        m.userData.homeZ + Math.cos(t * 0.2 + m.userData.phase) * 0.28,
      );
      const s = 2.4 + k * 1.1 + m.userData.layer * 0.15;
      m.scale.set(s, s * 0.7, s);
      mat.opacity = 0.055 + k * 0.075;
      if (camera) m.lookAt(camera.position);
      continue;
    }
    const rise = (t * m.userData.rate + m.userData.phase) % 1;
    const bloom = Math.sin(rise * Math.PI);
    const hold = rise < 0.35 ? rise / 0.35 : rise > 0.78 ? 1 - (rise - 0.78) / 0.22 : 1;
    m.position.set(
      m.userData.homeX + Math.sin(t * 0.7 + m.userData.phase * 9) * 0.22 * rise,
      0.2 + rise * 2.4,
      m.userData.homeZ + Math.cos(t * 0.6 + m.userData.phase * 7) * 0.2 * rise,
    );
    const width = 0.55 + rise * 1.6;
    m.scale.set(width, 0.7 + rise * 1.3, width);
    m.rotation.y = m.userData.heading + Math.sin(t * 0.45 + m.userData.phase) * 0.25;
    mat.opacity = bloom * hold * (0.05 + m.userData.layer * 0.04);
    if (camera) m.lookAt(camera.position);
  }
}

export function buildArena(scene: THREE.Scene): Arena {
  const group = new THREE.Group();
  scene.add(group);
  const steam: THREE.Mesh[] = [];

  const soot = industrialMaterial(0x070809, "soot");
  const blackSteel = industrialMaterial(0x11151a, "steel");
  const gunmetal = industrialMaterial(0x242b31, "steel");
  const painted = industrialMaterial(0x303840, "paint");
  const rubber = industrialMaterial(0x090b0d, "rubber");
  const hot = lambert(0x180502, {
    emissive: new THREE.Color(0xff3108),
    emissiveIntensity: 2.8,
    shininess: 12,
  });
  const hotEdge = lambert(0x2a0903, {
    emissive: new THREE.Color(0xff5a14),
    emissiveIntensity: 1.6,
    shininess: 30,
  });

  const pit = new THREE.Mesh(new THREE.CircleGeometry(32, 48), soot);
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = -6.2;
  group.add(pit);

  const furnace = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), hot);
  furnace.rotation.x = -Math.PI / 2;
  furnace.position.y = -5.8;
  group.add(furnace);

  for (const [radius, tube, y] of [
    [8.8, 0.18, -5.5],
    [11.4, 0.11, -4.2],
    [18.7, 0.16, -0.28],
    [19.2, 0.22, 0.02],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 64), radius < 10 ? hotEdge : blackSteel);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }

  const ribs: PartInstance[] = [];
  const clamps: PartInstance[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ribs.push({
      scale: [0.17, 0.18, 5.2],
      position: [Math.sin(a) * 13.7, -0.25, Math.cos(a) * 13.7],
      rotation: [0, a, 0],
    });
    clamps.push({
      scale: [0.34, 0.12, 0.48],
      position: [Math.sin(a) * 18.65, 0.02, Math.cos(a) * 18.65],
      rotation: [0, a, 0],
    });
  }
  parts(group, box, blackSteel, ribs);
  parts(group, box, gunmetal, clamps);

  const under = new THREE.PointLight(0xff3008, 30, 16, 1.35);
  tagLight(under, "furnace");
  under.position.set(0, -1.6, 0);
  group.add(under);
  const underFill = new THREE.PointLight(0xff6a18, 9, 9, 1.7);
  tagLight(underFill, "furnaceFill");
  underFill.position.set(0, 0.15, 0);
  group.add(underFill);

  const rake = new THREE.DirectionalLight(0xff4a12, 1.85);
  tagLight(rake, "rake");
  rake.position.set(0.6, -14, 1.4);
  rake.target.position.set(0, 1.5, 0);
  group.add(rake, rake.target);
  const rim = new THREE.DirectionalLight(0xa8d4ff, 0.2);
  tagLight(rim, "rim");
  rim.position.set(-2.2, 11, -12);
  rim.target.position.set(0, 1.1, 0);
  rim.layers.set(1);
  group.add(rim, rim.target);

  const grateMap = grateTexture();
  grateMap.repeat.set(25, 25);
  const alpha = grateAlpha();
  alpha.repeat.set(25, 25);
  const grateMat = lambert(0x59616a, {
    map: grateMap,
    bumpMap: grateMap,
    bumpScale: 0.08,
    alphaMap: alpha,
    transparent: false,
    alphaTest: 0.45,
    depthWrite: true,
    shininess: 72,
    reflectivity: 0.26,
  });
  const lowerDeck = new THREE.Mesh(new THREE.CircleGeometry(19.05, 64), industrialMaterial(0x14191e, "steel"));
  lowerDeck.rotation.x = -Math.PI / 2;
  lowerDeck.position.y = -0.08;
  group.add(lowerDeck);
  const grate = new THREE.Mesh(new THREE.CircleGeometry(19.1, 64), grateMat);
  grate.rotation.x = -Math.PI / 2;
  grate.position.y = 0.035;
  grate.renderOrder = 0;
  group.add(grate);

  const hotFasteners: PartInstance[] = [];
  const steelFasteners: PartInstance[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    (i % 4 === 0 ? hotFasteners : steelFasteners).push({
      scale: [0.07, 0.035, 0.07],
      position: [Math.sin(a) * 18.9, 0.13, Math.cos(a) * 18.9],
      rotation: [0, 0, Math.PI / 2],
    });
  }
  parts(group, bolt, hotEdge, hotFasteners);
  parts(group, bolt, gunmetal, steelFasteners);

  const obstacles: Obstacle[] = [];
  const pillarPos = [
    [7.4, 7.4],
    [-7.4, 7.4],
    [7.4, -7.4],
    [-7.4, -7.4],
    [0, 11.2],
    [0, -11.2],
  ] as const;
  const pillar = (
    scale: [number, number, number],
    local: [number, number, number],
    rotation?: [number, number, number],
  ): PartInstance[] =>
    pillarPos.map(([x, z]) => ({
      scale,
      position: [x + local[0], local[1], z + local[2]],
      rotation,
    }));
  const blackPillarParts = [
    ...pillar([1.0, 0.16, 1.0], [0, 0.08, 0]),
    ...pillar([0.82, 0.18, 0.82], [0, 1.05, 0]),
    ...pillar([0.82, 0.18, 0.82], [0, 4.15, 0]),
  ];
  parts(group, box, blackSteel, blackPillarParts);
  parts(group, box, painted, pillar([0.66, 5.0, 0.66], [0, 2.58, 0]));
  parts(group, box, gunmetal, pillar([0.2, 4.5, 0.12], [0.38, 2.55, 0]));
  parts(group, box, rubber, pillar([0.26, 0.7, 0.08], [-0.37, 2.3, 0.34]));
  const markerParts = [2.05, 2.3, 2.55].flatMap((y) => pillar([0.055, 0.025, 0.025], [-0.37, y, 0.395]));
  parts(group, box, hotEdge, markerParts);
  const collarGeo = new THREE.TorusGeometry(0.48, 0.055, 6, 24);
  const collarParts = [0.45, 4.7].flatMap((y) => pillar([1, 1, 1], [0, y, 0], [Math.PI / 2, 0, 0]));
  parts(group, collarGeo, gunmetal, collarParts);
  for (const [x, z] of pillarPos) {
    obstacles.push({ x, z, r: 0.55, h: 5.4 });
  }

  const steamGeo = new THREE.PlaneGeometry(1, 1);
  const vents: [number, number][] = [
    [4.8, 3.2],
    [-5.4, 4.1],
    [3.6, -6.2],
    [-4.2, -3.8],
  ];
  const ventGeo = new THREE.CylinderGeometry(0.44, 0.52, 0.12, 12);
  parts(
    group,
    ventGeo,
    gunmetal,
    vents.map(([x, z]) => ({ scale: [1, 1, 1], position: [x, 0.08, z] })),
  );
  vents.forEach(([x, z], ventIndex) => {
    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(
        steamGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 ? 0xc9e9ef : 0x9bcde2,
          map: vaporTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      puff.position.set(x, 0.15, z);
      puff.rotation.y = (i / 5) * Math.PI;
      puff.userData.homeX = x;
      puff.userData.homeZ = z;
      puff.userData.phase = (i / 5 + ventIndex * 0.17) % 1;
      puff.userData.rate = 0.09 + (i % 3) * 0.012;
      puff.userData.layer = i % 3;
      puff.userData.heading = (i / 5) * Math.PI;
      puff.userData.mode = "vent";
      puff.renderOrder = 2;
      puff.userData.arenaMist = true;
      group.add(puff);
      steam.push(puff);
    }
  });

  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x02070b, 0.048);
  const hemi = new THREE.HemisphereLight(0x42647d, 0x180907, 0.18);
  tagLight(hemi, "hemi");
  scene.add(hemi);

  const stageKey = new THREE.SpotLight(0xa9d1f2, 4.1, 22, 0.5, 0.82, 1.5);
  tagLight(stageKey, "stage");
  stageKey.position.set(1.5, 13, 3);
  stageKey.target.position.set(0, 0.7, 0);
  group.add(stageKey, stageKey.target);

  // Broad opposing fills catch armor edges without exposing the black chamber shell.
  softSpot(group, 0x79a9c7, 12, [-10, 7.5, -8], [0.5, 1.2, 1.5], 0.72, "fillL");
  softSpot(group, 0xd6e1e4, 6.5, [8, 9, 7], [-1.5, 0.8, -1], 0.58, "fillR");

  coldSpot(group, -6, 10, -2, 2, steam, "coldA");
  coldSpot(group, 9, -8, 3, -1, steam, "coldB");
  coldSpot(group, -10, -6, -4, -2, steam, "coldC");

  return { group, obstacles, radius: 19.1, steam };
}
