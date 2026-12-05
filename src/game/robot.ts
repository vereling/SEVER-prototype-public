import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { LimbId, RobotKind } from "./types";
import { KINDS, isHero } from "./kinds";
import { castePlate, cel } from "./ps1";
import { paintHeatMaterials } from "./heatPaint";
import { keepRenderResource, retainRenderResource, releaseRenderResource, trackRenderTree, disposeRenderTree } from "./renderResources.ts";
import type { GlyphTextureCache } from "./glyphs";

export { fitLimbSide } from "./limbMount.ts";

export interface LimbHp {
  hp: number;
  max: number;
  attached: boolean;
  heat: number;
  source: RobotKind;
  arm?: "punch" | "hammer" | "laser" | "sword" | "shield";
}

export interface Palette {
  armor: THREE.MeshPhongMaterial;
  dark: THREE.MeshPhongMaterial;
  accent: THREE.MeshPhongMaterial;
  visor: THREE.MeshPhongMaterial;
  joint: THREE.MeshPhongMaterial;
  boot: THREE.MeshPhongMaterial;
}

export const CASTE_GLYPH: Record<RobotKind, string> = {
  zeta: "Z",
  epsilon: "ε",
  delta: "δ",
  gamma: "Y",
  beta: "β",
  alpha: "α",
};

function glyphTexture(kind: RobotKind) {
  if (typeof document === "undefined") return null;
  const tex = new THREE.TextureLoader().load(`/glyphs/${kind}.png`);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function dressChestGlyph(core: THREE.Mesh, kind: RobotKind, glyphs?: GlyphTextureCache) {
  const tex = glyphs ? glyphs.texture(kind) : glyphTexture(kind);
  const mat = cel(0x111111, {
    alphaMap: tex ?? undefined,
    emissive: new THREE.Color(0xf3c96a),
    emissiveMap: tex ?? undefined,
    emissiveIntensity: 2.6,
    transparent: true,
    depthWrite: false,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
    shininess: 80,
    specular: 0xeeeeee,
  });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mark.position.set(0, 0, 0.72);
  mark.scale.set(3.1, 3.1, 1);
  mark.castShadow = false;
  mark.receiveShadow = false;
  mark.renderOrder = 6;
  mark.userData.part = "chestGlyph";
  mark.userData.role = "glyph";
  core.add(mark);
  return mark;
}

const KIND_COLORS: Record<RobotKind, { armor: number; dark: number; accent: number; visor: number }> = {
  zeta: KINDS.zeta.colors,
  epsilon: KINDS.epsilon.colors,
  delta: KINDS.delta.colors,
  gamma: KINDS.gamma.colors,
  beta: KINDS.beta.colors,
  alpha: KINDS.alpha.colors,
};

export function makePalette(kind: RobotKind): Palette {
  const c = KIND_COLORS[kind];
  const plate = castePlate(kind, c.armor, c.dark, c.accent);
  const palette = {
    armor: cel(c.armor, { map: plate, bumpMap: plate, bumpScale: 0.35 }),
    dark: cel(c.dark, { shininess: 40, reflectivity: 0.22 }),
    accent: cel(c.accent, { emissive: new THREE.Color(c.accent), emissiveIntensity: 0.7, shininess: 50 }),
    visor: cel(0x111111, {
      emissive: new THREE.Color(c.visor),
      emissiveIntensity: 2.6,
      shininess: 80,
      specular: 0xeeeeee,
      reflectivity: 0.35,
    }),
    joint: cel(0x1a1c1e, { shininess: 55, reflectivity: 0.28 }),
    boot: cel(c.armor, {
      map: plate,
      bumpMap: plate,
      bumpScale: 0.35,
      emissive: new THREE.Color(c.visor),
      emissiveIntensity: 2.6,
      shininess: 80,
      specular: 0xeeeeee,
    }),
  };
  // Keep unused palette entries available for dressing later grafts.
  for (const material of Object.values(palette)) retainRenderResource(material);
  return palette;
}

type Geos = Record<string, THREE.BufferGeometry>;

let GEOS: Geos | null = null;

function geos(): Geos {
  if (GEOS) return GEOS;
  const g: Geos = {
    box: new RoundedBoxGeometry(1, 1, 1, 2, 0.055),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
    sph: new THREE.SphereGeometry(0.5, 16, 12),
    cone: new THREE.ConeGeometry(0.5, 1, 16),
  };
  for (const geometry of Object.values(g)) keepRenderResource(geometry);
  GEOS = g;
  return g;
}

function mesh(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  sx: number,
  sy: number,
  sz: number,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new THREE.Mesh(geo, material);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Walk ancestors for a garage part id. Groups may share an id with a child mesh. */
export function partIdOn(origin: THREE.Object3D, root?: THREE.Object3D | null): string | null {
  let o: THREE.Object3D | null = origin;
  while (o && o !== root) {
    if (typeof o.userData.part === "string") return o.userData.part;
    o = o.parent;
  }
  return null;
}

const _worldMove = new THREE.Vector3();

/** Shift a child by a world-space axis delta, keeping parent-local position. */
export function moveAlongWorldAxis(obj: THREE.Object3D, axis: THREE.Vector3, delta: number) {
  obj.updateWorldMatrix(true, false);
  obj.getWorldPosition(_worldMove);
  _worldMove.addScaledVector(axis, delta);
  obj.parent?.worldToLocal(_worldMove);
  obj.position.copy(_worldMove);
}

export interface RobotRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftFore: THREE.Group;
  rightFore: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  visor: THREE.Mesh;
  core: THREE.Mesh;
  leftJet?: THREE.Mesh;
  rightJet?: THREE.Mesh;
  stumps: Partial<Record<LimbId, THREE.Object3D>>;
  sockets: Partial<Record<LimbId, THREE.Object3D>>;
  groups: Record<LimbId, THREE.Group>;
  height: number;
  radius: number;
  palette: Palette;
}

export interface KindStats {
  scale: number;
  speed: number;
  hunch: number;
  fists: number;
  hp: Record<LimbId, number>;
  name: string;
}

export const KIND_STATS: Record<RobotKind, KindStats> = {
  zeta: {
    scale: KINDS.zeta.scale,
    speed: KINDS.zeta.speed,
    hunch: KINDS.zeta.hunch,
    fists: KINDS.zeta.fists,
    name: KINDS.zeta.name,
    hp: KINDS.zeta.hp,
  },
  epsilon: {
    scale: KINDS.epsilon.scale,
    speed: KINDS.epsilon.speed,
    hunch: KINDS.epsilon.hunch,
    fists: KINDS.epsilon.fists,
    name: KINDS.epsilon.name,
    hp: KINDS.epsilon.hp,
  },
  delta: {
    scale: KINDS.delta.scale,
    speed: KINDS.delta.speed,
    hunch: KINDS.delta.hunch,
    fists: KINDS.delta.fists,
    name: KINDS.delta.name,
    hp: KINDS.delta.hp,
  },
  gamma: {
    scale: KINDS.gamma.scale,
    speed: KINDS.gamma.speed,
    hunch: KINDS.gamma.hunch,
    fists: KINDS.gamma.fists,
    name: KINDS.gamma.name,
    hp: KINDS.gamma.hp,
  },
  beta: {
    scale: KINDS.beta.scale,
    speed: KINDS.beta.speed,
    hunch: KINDS.beta.hunch,
    fists: KINDS.beta.fists,
    name: KINDS.beta.name,
    hp: KINDS.beta.hp,
  },
  alpha: {
    scale: KINDS.alpha.scale,
    speed: KINDS.alpha.speed,
    hunch: KINDS.alpha.hunch,
    fists: KINDS.alpha.fists,
    name: KINDS.alpha.name,
    hp: KINDS.alpha.hp,
  },
};

export function buildRobot(kind: RobotKind, glyphs?: GlyphTextureCache): RobotRig {
  const g = geos();
  const p = makePalette(kind);
  const st = KIND_STATS[kind];
  const s = st.scale;

  const root = new THREE.Group();
  root.scale.setScalar(s);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.95;
  root.add(pelvis);

  const hips = new THREE.Group();
  hips.userData.role = "hips";
  pelvis.add(hips);

  const torso = new THREE.Group();
  torso.userData.role = "torso";
  torso.userData.source = kind;
  torso.userData.part = "chest";
  torso.rotation.x = st.hunch;
  pelvis.add(torso);

  const chestW =
    kind === "beta" ? 0.78 : kind === "delta" ? 0.7 : kind === "epsilon" ? 0.32 : kind === "gamma" ? 0.28 : 0.36;
  const chestH = kind === "delta" || kind === "beta" ? 0.54 : 0.46;
  const chestD = kind === "delta" || kind === "beta" ? 0.34 : 0.24;
  const chest = mesh(g.box, p.armor, chestW, chestH, chestD, 0, 0.1, 0);
  chest.userData.part = "chest";
  torso.add(chest);
  const pad = chestW * 0.55 * (kind === "delta" ? 0.5 : 1);
  const chestPad = mesh(g.box, p.dark, pad, pad * 0.85, 0.04, 0, 0.1, chestD * 0.52);
  chestPad.userData.part = "chestPad";
  if (kind === "beta") chestPad.scale.set(0.36, 0.33, 0.05);
  torso.add(chestPad);
  const sternum = mesh(g.box, p.joint, chestW * 0.13, chestH * 0.58, 0.025, 0, 0.08, chestD * 0.59);
  sternum.userData.part = "sternum";
  torso.add(sternum);
  const plateL = mesh(g.box, p.armor, chestW * 0.22, chestH * 0.72, 0.03, -chestW * 0.28, 0.1, chestD * 0.52);
  plateL.userData.part = "chestPlateL";
  torso.add(plateL);
  const plateR = mesh(g.box, p.armor, chestW * 0.22, chestH * 0.72, 0.03, chestW * 0.28, 0.1, chestD * 0.52);
  plateR.userData.part = "chestPlateR";
  torso.add(plateR);
  const collar = mesh(g.box, p.dark, chestW * 0.7, 0.06, chestD * 0.7, 0, 0.1 + chestH * 0.48, 0.02);
  collar.userData.part = "collar";
  torso.add(collar);
  const core = mesh(
    g.sph,
    cel(0x050505, { emissive: new THREE.Color(0x000000), emissiveIntensity: 0, shininess: 8 }),
    0.12,
    0.12,
    0.08,
    0,
    0.08,
    chestD * 0.58,
  );
  core.userData.base = core.scale.clone();
  core.userData.role = "core";
  core.userData.part = "core";
  torso.add(core);
  dressChestGlyph(core, kind, glyphs);
  const backplate = mesh(g.box, p.dark, chestW * 0.55, 0.22, 0.1, 0, 0.08, -chestD * 0.62);
  backplate.userData.part = "backplate";
  torso.add(backplate);
  if (kind === "beta") {
    const furnace = cel(0x1a0804, {
      emissive: new THREE.Color(0xff4a12),
      emissiveIntensity: 2.15,
      shininess: 8,
      specular: 0x331100,
    });
    const bw = chestW * 0.46;
    const bz = -chestD * 0.62 - 0.065;
    for (const [i, y] of [0.135, 0.08, 0.025].entries()) {
      const stripe = mesh(g.box, furnace, bw, 0.028, 0.032, 0, y, bz);
      stripe.userData.part = "furnace";
      stripe.userData.role = "furnace";
      stripe.userData.stripe = i;
      torso.add(stripe);
    }
  }
  for (const side of [-1, 1]) {
    const latch = mesh(g.cyl, p.joint, 0.032, 0.035, 0.032, side * chestW * 0.38, 0.31, chestD * 0.58);
    latch.rotation.x = Math.PI / 2;
    latch.userData.part = side < 0 ? "chestLatchL" : "chestLatchR";
    torso.add(latch);
  }
  if (kind === "zeta" || kind === "epsilon" || kind === "gamma") {
    const pack = mesh(g.box, p.dark, chestW * 0.42, 0.18, 0.16, 0, 0.16, -chestD * 0.85);
    pack.userData.part = "pack";
    torso.add(pack);
    const nozzle = mesh(g.cyl, p.joint, 0.08, 0.1, 0.08, 0, 0.06, -chestD * 1.05);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.userData.part = "packNozzle";
    torso.add(nozzle);
  }
  const waistR = kind === "beta" || kind === "delta" ? 0.2 : 0.13;
  const waist = mesh(g.cyl, p.joint, waistR, 0.12, waistR, 0, -0.28, 0);
  waist.userData.role = "waist";
  waist.userData.part = "waist";
  hips.add(waist);
  const bearing = mesh(g.cyl, p.dark, waistR * 1.15, 0.05, waistR * 1.15, 0, -0.2, 0);
  bearing.userData.role = "waist";
  bearing.userData.part = "waistBearing";
  hips.add(bearing);

  const head = new THREE.Group();
  head.userData.role = "head";
  head.userData.part = "head";
  head.userData.home = { x: 0, y: 0.46, z: 0 };
  head.userData.hasLaser = false;
  head.userData.source = kind;
  head.position.y = 0.42;
  torso.add(head);
  const headS = kind === "epsilon" || kind === "gamma" ? 0.2 : kind === "beta" ? 0.28 : 0.22;
  const skull = mesh(g.box, p.armor, headS, 0.22, 0.28, 0, 0.06, 0.04);
  skull.userData.part = "head";
  head.add(skull);
  const brow = mesh(g.box, p.dark, headS * 1.05, 0.04, 0.12, 0, 0.14, 0.12);
  brow.userData.part = "brow";
  head.add(brow);
  const visor = mesh(g.box, p.visor, headS * 0.7, 0.04, 0.06, 0, 0.07, 0.18);
  visor.userData.base = visor.scale.clone();
  visor.userData.role = "visor";
  visor.userData.part = "visor";
  head.add(visor);
  const hood = mesh(g.box, p.dark, headS * 0.88, 0.08, 0.05, 0, 0.07, 0.14);
  hood.userData.part = "hood";
  head.add(hood);
  const jaw = mesh(g.box, p.dark, headS * 0.62, 0.055, 0.15, 0, -0.045, 0.08);
  jaw.userData.part = "jaw";
  head.add(jaw);
  for (const side of [-1, 1]) {
    const cheek = mesh(g.box, p.armor, headS * 0.2, 0.085, 0.08, side * headS * 0.72, 0.015, 0.105);
    cheek.rotation.z = side * -0.16;
    cheek.userData.part = side < 0 ? "cheekL" : "cheekR";
    head.add(cheek);
  }
  if (!isHero(kind)) {
    const antenna = mesh(g.box, p.dark, 0.04, 0.2, 0.04, 0.08, 0.22, -0.04);
    antenna.userData.part = "antenna";
    head.add(antenna);
  }
  if (isHero(kind)) {
    const addPod = (side: number) => {
      const pod = mesh(g.cyl, p.dark, 0.08, 0.04, 0.08, side * (headS * 0.58), 0.04, 0);
      pod.rotation.z = side * Math.PI * 0.5;
      head.add(pod);
    };
    addPod(-1);
    addPod(1);
  }

  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.userData.role = side < 0 ? "shoulderL" : "shoulderR";
    shoulder.userData.part = side < 0 ? "shoulderL" : "shoulderR";
    const hang = kind === "beta" || kind === "delta" ? 0.08 : 0.16;
    shoulder.position.set(side * (chestW * 0.5 + hang), 0.22, 0);
    torso.add(shoulder);
    const ballR = kind === "beta" || kind === "delta" ? 0.16 : 0.1;
    const socket = mesh(g.sph, p.joint, ballR, ballR, ballR);
    socket.userData.role = "socketBall";
    shoulder.add(socket);
    if (kind !== "beta") {
      const pylon = mesh(g.box, p.armor, 0.14, 0.1, 0.28, side * 0.08, 0.08, -0.04);
      pylon.userData.part = side < 0 ? "pylonL" : "pylonR";
      shoulder.add(pylon);
      const lip = mesh(g.box, p.dark, 0.16, 0.03, 0.3, side * 0.08, 0.14, -0.04);
      lip.userData.part = side < 0 ? "pylonLipL" : "pylonLipR";
      shoulder.add(lip);
      const shoulderBolt = mesh(g.cyl, p.joint, 0.04, 0.025, 0.04, side * 0.15, 0.08, 0.115);
      shoulderBolt.rotation.x = Math.PI / 2;
      shoulderBolt.userData.part = side < 0 ? "shoulderBoltL" : "shoulderBoltR";
      shoulder.add(shoulderBolt);
    }
    const arm = new THREE.Group();
    arm.userData.role = "arm";
    arm.userData.source = kind;
    arm.userData.mountSign = side;
    arm.userData.part = side < 0 ? "upperArmL" : "upperArmR";
    shoulder.add(arm);
    const stump = mesh(g.cyl, p.dark, 0.1, 0.08, 0.1, 0, -0.06, 0);
    stump.visible = false;
    shoulder.add(stump);

    const upper = new THREE.Group();
    upper.userData.part = side < 0 ? "upperArmL" : "upperArmR";
    arm.add(upper);
    const limbR = kind === "delta" ? 0.18 : 0.12;
    const upperMesh = mesh(g.box, p.armor, limbR, 0.4, limbR, 0, -0.24, 0);
    upperMesh.userData.part = side < 0 ? "upperArmL" : "upperArmR";
    upper.add(upperMesh);
    const cable = mesh(g.cyl, p.joint, 0.03, 0.28, 0.03, side * (limbR + 0.04), -0.22, 0.02);
    cable.userData.part = side < 0 ? "cableL" : "cableR";
    upper.add(cable);
    const upperPlate = mesh(g.box, p.armor, limbR * 0.72, 0.2, limbR * 0.34, -side * limbR * 0.45, -0.22, limbR * 0.72);
    upperPlate.rotation.z = side * 0.06;
    upperPlate.userData.part = side < 0 ? "upperPlateL" : "upperPlateR";
    upper.add(upperPlate);
    const elbow = mesh(g.sph, p.joint, 0.11, 0.11, 0.11, 0, -0.44, 0);
    elbow.userData.role = "heatMid";
    elbow.userData.part = side < 0 ? "elbowL" : "elbowR";
    upper.add(elbow);

    const fore = new THREE.Group();
    fore.userData.role = "fore";
    fore.userData.part = side < 0 ? "foreL" : "foreR";
    fore.position.y = -0.4;
    arm.add(fore);
    const foreMesh = mesh(g.box, p.armor, limbR * 0.85, 0.36, limbR * 0.85, 0, -0.2, 0);
    foreMesh.userData.part = side < 0 ? "foreL" : "foreR";
    fore.add(foreMesh);
    const foreRail = mesh(g.box, p.joint, limbR * 0.3, 0.26, limbR * 0.34, side * limbR * 0.68, -0.21, 0.02);
    foreRail.userData.part = side < 0 ? "foreRailL" : "foreRailR";
    fore.add(foreRail);
    const fistS = 0.18 * st.fists;
    const fist = mesh(g.box, p.armor, fistS * 1.05, fistS * 0.8, fistS * 1.45, 0, -0.42, 0.05);
    fist.userData.role = "fist";
    fist.userData.part = side < 0 ? "fistL" : "fistR";
    fore.add(fist);
    const knuckle = mesh(g.box, p.visor, fistS * 0.95, fistS * 0.28, fistS * 0.38, 0, -0.52, 0.14);
    knuckle.userData.role = "fist";
    fore.add(knuckle);
    const gem = mesh(g.box, p.accent, fistS * 0.28, fistS * 0.1, fistS * 0.16, side * fistS * 0.3, -0.44, 0.08);
    gem.userData.role = "fist";
    fore.add(gem);

    return { arm, fore, stump, shoulder };
  };

  const L = makeArm(-1);
  const R = makeArm(1);

  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.userData.part = side < 0 ? "thighL" : "thighR";
    const hipW = kind === "beta" || kind === "delta" ? 0.18 : 0.12;
    hip.position.set(side * hipW, -0.28, 0);
    hips.add(hip);
    const hipBall = mesh(g.sph, p.joint, 0.14, 0.14, 0.14);
    hipBall.userData.role = "socketBall";
    hip.add(hipBall);
    const skirt = mesh(g.box, p.armor, 0.12, 0.16, 0.2, side * 0.04, -0.04, 0.02);
    skirt.userData.part = side < 0 ? "skirtL" : "skirtR";
    hip.add(skirt);
    const stump = mesh(g.cyl, p.dark, 0.12, 0.08, 0.12, 0, -0.06, 0);
    stump.visible = false;
    hip.add(stump);

    const leg = new THREE.Group();
    leg.userData.role = "leg";
    leg.userData.source = kind;
    leg.userData.mountSign = side;
    leg.userData.part = side < 0 ? "thighL" : "thighR";
    hip.add(leg);
    const thighR = kind === "delta" || kind === "beta" ? 0.2 : 0.13;
    const thigh = mesh(g.box, p.armor, thighR, 0.48, thighR, 0, -0.3, 0);
    thigh.userData.part = side < 0 ? "thighL" : "thighR";
    leg.add(thigh);
    const thighPlate = mesh(g.box, p.armor, thighR * 1.15, 0.22, 0.06, 0, -0.28, thighR * 0.7);
    thighPlate.userData.part = side < 0 ? "thighPlateL" : "thighPlateR";
    leg.add(thighPlate);
    const thighRail = mesh(g.box, p.joint, thighR * 0.28, 0.28, thighR * 0.32, side * thighR * 0.72, -0.28, 0);
    thighRail.userData.part = side < 0 ? "thighRailL" : "thighRailR";
    leg.add(thighRail);
    const knee = mesh(g.box, p.dark, thighR * 1.2, 0.08, thighR * 1.1, 0, -0.5, 0.02);
    knee.userData.part = side < 0 ? "kneeL" : "kneeR";
    leg.add(knee);
    const kneeBall = mesh(g.sph, p.joint, 0.12, 0.12, 0.12, 0, -0.5, 0);
    kneeBall.userData.role = "heatMid";
    leg.add(kneeBall);
    const shin = new THREE.Group();
    shin.userData.role = "shin";
    shin.userData.part = side < 0 ? "shinL" : "shinR";
    shin.position.y = -0.5;
    leg.add(shin);
    const shinR = thighR * 0.82;
    const shinMesh = mesh(g.box, p.armor, shinR, 0.44, shinR, 0, -0.24, 0);
    shinMesh.userData.part = side < 0 ? "shinL" : "shinR";
    shin.add(shinMesh);
    const piston = mesh(g.cyl, p.joint, 0.035, 0.22, 0.035, shinR * 0.7, -0.2, 0);
    piston.userData.part = side < 0 ? "pistonL" : "pistonR";
    shin.add(piston);
    for (const y of [-0.1, -0.22, -0.34]) {
      const vent = mesh(g.box, p.joint, shinR * 0.58, 0.018, 0.025, -side * shinR * 0.34, y, shinR * 0.88);
      vent.userData.part = side < 0 ? "shinVentL" : "shinVentR";
      shin.add(vent);
    }
    const boot = mesh(g.box, p.boot, 0.16, 0.08, kind === "zeta" || kind === "epsilon" ? 0.42 : 0.32, 0, -0.46, 0.08);
    boot.userData.role = "heatTip";
    boot.userData.part = side < 0 ? "bootL" : "bootR";
    shin.add(boot);
    const toe = mesh(g.box, p.dark, 0.1, 0.05, 0.12, 0, -0.46, 0.28);
    toe.userData.part = side < 0 ? "toeL" : "toeR";
    shin.add(toe);
    const heel = mesh(g.box, p.dark, 0.12, 0.065, 0.13, 0, -0.44, -0.23);
    heel.userData.part = side < 0 ? "heelL" : "heelR";
    shin.add(heel);
    let jet: THREE.Mesh | undefined;
    if (isHero(kind)) {
      const flame = new THREE.Mesh(
        g.cone,
        new THREE.MeshBasicMaterial({
          color: 0x7ae7ff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      );
      flame.scale.set(0.07, 0.18, 0.07);
      flame.position.set(0, -0.42, -0.12);
      flame.rotation.x = -Math.PI / 2;
      flame.castShadow = false;
      flame.visible = false;
      flame.userData.baseY = 0.18;
      shin.add(flame);
      jet = flame;
    }
    return { leg, stump, shin, hip, jet };
  };

  const LL = makeLeg(-1);
  const RL = makeLeg(1);

  const groups: Record<LimbId, THREE.Group> = {
    torso,
    head,
    leftArm: L.arm,
    rightArm: R.arm,
    leftLeg: LL.leg,
    rightLeg: RL.leg,
  };

  const stumps: Partial<Record<LimbId, THREE.Object3D>> = {
    leftArm: L.stump,
    rightArm: R.stump,
    leftLeg: LL.stump,
    rightLeg: RL.stump,
    head: (() => {
      const st = mesh(g.cyl, p.dark, 0.14, 0.08, 0.14, 0, 0.4, 0);
      st.visible = false;
      torso.add(st);
      return st;
    })(),
  };

  catchRim(root);
  trackRenderTree(root);
  return {
    root,
    pelvis,
    hips,
    torso,
    head,
    leftArm: L.arm,
    rightArm: R.arm,
    leftLeg: LL.leg,
    rightLeg: RL.leg,
    leftFore: L.fore,
    rightFore: R.fore,
    leftShin: LL.shin,
    rightShin: RL.shin,
    visor,
    core,
    leftJet: LL.jet,
    rightJet: RL.jet,
    stumps,
    sockets: {
      leftArm: L.shoulder,
      rightArm: R.shoulder,
      head: torso,
      torso: pelvis,
      leftLeg: LL.hip,
      rightLeg: RL.hip,
    },
    groups,
    height: 2.05 * s,
    radius: 0.42 * s,
    palette: p,
  };
}

export function catchRim(obj: THREE.Object3D) {
  obj.traverse((o) => o.layers.enable(1));
}

const _wp = new THREE.Vector3();
const _wq = new THREE.Quaternion();
const _ws = new THREE.Vector3();

export function limbWorldPos(rig: RobotRig, id: LimbId, out: THREE.Vector3) {
  const g = rig.groups[id];
  if (!g) {
    out.set(rig.root.position.x, 1, rig.root.position.z);
    return out;
  }
  g.updateWorldMatrix(true, false);
  g.getWorldPosition(out);
  if (id === "leftArm" || id === "rightArm") out.y -= 0.25 * rig.root.scale.x;
  if (id === "leftLeg" || id === "rightLeg") out.y -= 0.35 * rig.root.scale.x;
  return out;
}

export function detachLimb(rig: RobotRig, id: LimbId, scene: THREE.Scene): THREE.Group | null {
  if (id === "torso") return detachTorso(rig, scene);
  const group = rig.groups[id];
  if (!group?.parent || group.parent !== rig.sockets[id]) return null;
  paintHeatMaterials(group, 0);
  const socketParent = group.parent;
  group.updateWorldMatrix(true, false);
  group.getWorldPosition(_wp);
  group.getWorldQuaternion(_wq);
  const scale = _ws;
  group.getWorldScale(scale);
  group.removeFromParent();
  paintHeatMaterials(socketParent, 0);
  scene.add(group);
  group.position.copy(_wp);
  group.quaternion.copy(_wq);
  group.scale.copy(scale);
  const stump = rig.stumps[id];
  if (stump) stump.visible = true;
  return group;
}

/** Lift the head onto the hips, then drop the chest as its own object. */
export function detachTorso(rig: RobotRig, scene: THREE.Scene): THREE.Group | null {
  const torso = rig.torso;
  if (!torso?.parent) return null;
  if (rig.head?.parent === torso) {
    attachLimb(rig.pelvis, rig.head, { x: 0, y: 0.22, z: 0 });
    rig.sockets.head = rig.pelvis;
  }
  torso.updateWorldMatrix(true, false);
  torso.getWorldPosition(_wp);
  torso.getWorldQuaternion(_wq);
  torso.getWorldScale(_ws);
  torso.removeFromParent();
  scene.add(torso);
  torso.position.copy(_wp);
  torso.quaternion.copy(_wq);
  torso.scale.copy(_ws);
  const stub = new THREE.Group();
  stub.userData.role = "torsoStub";
  rig.pelvis.add(stub);
  rig.torso = stub;
  rig.groups.torso = stub;
  return torso;
}

export function attachTorso(rig: RobotRig, torso: THREE.Group, hunch = 0) {
  if (rig.torso?.userData.role === "torsoStub") {
    rig.torso.removeFromParent();
  }
  attachLimb(rig.pelvis, torso, { x: 0, y: 0, z: 0 });
  torso.rotation.x = hunch;
  rig.torso = torso;
  rig.groups.torso = torso;
  const core = findRole<THREE.Mesh>(torso, "core");
  if (core) rig.core = core;
  const sl = findRole(torso, "shoulderL");
  const sr = findRole(torso, "shoulderR");
  if (sl) rig.sockets.leftArm = sl;
  if (sr) rig.sockets.rightArm = sr;
  if (rig.head?.parent) {
    attachLimb(torso, rig.head, { x: 0, y: 0.46, z: 0 });
    rig.sockets.head = torso;
  }
}

export function findRole<T extends THREE.Object3D = THREE.Object3D>(root: THREE.Object3D, role: string): T | null {
  let found: T | null = null;
  root.traverse((o) => {
    if (!found && o.userData.role === role) found = o as T;
  });
  return found;
}

export function attachLimb(socket: THREE.Object3D, limb: THREE.Group, home?: { x: number; y: number; z: number }) {
  limb.removeFromParent();
  socket.add(limb);
  limb.position.set(home?.x ?? 0, home?.y ?? 0, home?.z ?? 0);
  limb.quaternion.identity();
  limb.scale.set(1, 1, 1);
  limb.rotation.set(0, 0, 0);
}

export function flashArmor(rig: RobotRig, amount: number) {
  rig.palette.armor.emissive.setHex(0xffffff);
  rig.palette.armor.emissiveIntensity = amount;
}

export function decayFlash(rig: RobotRig, dt: number) {
  const m = rig.palette.armor;
  m.emissiveIntensity = Math.max(0, m.emissiveIntensity - dt * 8);
  if (m.emissiveIntensity <= 0.01) {
    m.emissive.setHex(0x000000);
    m.emissiveIntensity = 0;
  }
}

const releasedPalettes = new WeakSet<Palette>();
export function disposePalette(p: Palette) {
  if (releasedPalettes.has(p)) return;
  releasedPalettes.add(p);
  for (const material of Object.values(p)) releaseRenderResource(material);
}

export function disposeRobot(rig: RobotRig) {
  disposeRenderTree(rig.root);
  disposePalette(rig.palette);
}

export function dressBuster(fore: THREE.Group, p: Palette, side: number) {
  const g = geos();
  fore.traverse((o) => {
    if (o.userData.role === "fist") o.visible = false;
  });
  const barrel = mesh(g.cyl, p.dark, 0.2, 0.52, 0.2, 0, -0.38, 0.04);
  barrel.userData.role = "buster";
  fore.add(barrel);
  const sleeve = mesh(g.cyl, p.armor, 0.24, 0.16, 0.24, 0, -0.18, 0.04);
  sleeve.userData.role = "buster";
  fore.add(sleeve);
  const ring = mesh(g.cyl, p.visor, 0.22, 0.06, 0.22, 0, -0.58, 0.04);
  ring.userData.role = "buster";
  fore.add(ring);
  const muzzle = mesh(g.cyl, p.dark, 0.16, 0.14, 0.16, 0, -0.68, 0.04);
  muzzle.userData.role = "muzzle";
  fore.add(muzzle);
  const glow = mesh(g.cyl, p.visor, 0.1, 0.08, 0.1, 0, -0.74, 0.04);
  glow.userData.role = "muzzleGlow";
  fore.add(glow);
  trackRenderTree(fore);
  void side;
}

export function dressSword(fore: THREE.Group, p: Palette, side: number) {
  const g = geos();
  fore.traverse((o) => {
    if (o.userData.role === "fist") o.visible = false;
  });
  const hilt = mesh(g.cyl, p.dark, 0.08, 0.22, 0.08, 0, -0.44, 0.02);
  hilt.userData.role = "sword";
  hilt.userData.part = "swordHilt";
  fore.add(hilt);
  const pommel = mesh(g.sph, p.armor, 0.1, 0.1, 0.1, 0, -0.32, 0.02);
  pommel.userData.role = "sword";
  pommel.userData.part = "swordPommel";
  pommel.rotation.x = (72 * Math.PI) / 180;
  fore.add(pommel);
  const guard = mesh(g.box, p.armor, 0.32, 0.06, 0.12, 0, -0.56, 0.02);
  guard.userData.role = "sword";
  guard.userData.part = "swordGuard";
  guard.rotation.x = (-0.75 * Math.PI) / 180;
  fore.add(guard);
  const bladeG = new THREE.Group();
  bladeG.userData.role = "sword";
  bladeG.userData.part = "swordBlade";
  const blade = mesh(g.box, p.visor, 0.05, 1.28, 0.14, 0, -1.22, 0.02);
  blade.userData.role = "sword";
  blade.userData.base = blade.scale.clone();
  bladeG.add(blade);
  const edge = mesh(g.box, p.accent, 0.02, 1.22, 0.04, 0, -1.22, 0.09);
  edge.userData.role = "sword";
  bladeG.add(edge);
  const core = mesh(g.box, p.visor, 0.018, 1.16, 0.06, 0, -1.22, 0.02);
  core.userData.role = "sword";
  bladeG.add(core);
  fore.add(bladeG);
  trackRenderTree(fore);
  void side;
}

export const SHIELD_REST = {
  x: 0,
  y: -0.42,
  z: 0,
  rx: Math.PI / 2,
  ry: 0,
  rz: 0,
};

export const SHIELD_BRACE = {
  x: -0.0006079040724943918,
  y: -0.32560716596431005,
  z: -0.10046189219237978,
  rx: Math.PI / 2,
  ry: 0,
  rz: 0,
};

export const SHOULDER_L_BRACE = {
  rx: -0.4294939843403263,
  ry: 0.05257969139943395,
  rz: 0.34526505044297573,
};

const _towerRootQ = new THREE.Quaternion();
const _towerParentQ = new THREE.Quaternion();
const _towerWant = new THREE.Quaternion();
const _towerYaw = new THREE.Euler();
const _towerUp = new THREE.Vector3(0, 1, 0);

/** Plate stays a vertical tower. Yaw follows the body. Position is left alone. */
export function standShieldTower(plate: THREE.Object3D, root: THREE.Object3D) {
  const parent = plate.parent;
  if (!parent) return;
  root.updateWorldMatrix(true, false);
  root.getWorldQuaternion(_towerRootQ);
  _towerYaw.setFromQuaternion(_towerRootQ, "YXZ");
  _towerWant.setFromAxisAngle(_towerUp, _towerYaw.y);
  parent.updateWorldMatrix(true, false);
  parent.getWorldQuaternion(_towerParentQ);
  plate.quaternion.copy(_towerParentQ.invert()).multiply(_towerWant);
}

export function dressShield(fore: THREE.Group, p: Palette, side: number) {
  const g = geos();
  fore.traverse((o) => {
    if (o.userData.role === "fist") o.visible = false;
  });
  const plate = mesh(g.box, p.armor, 0.86, 1.52, 0.18, SHIELD_REST.x, SHIELD_REST.y, SHIELD_REST.z);
  plate.userData.role = "shield";
  plate.userData.part = "shield";
  plate.rotation.set(SHIELD_REST.rx, SHIELD_REST.ry, SHIELD_REST.rz);
  const rim = new THREE.Mesh(g.box, p.dark);
  rim.scale.set(1.05, 1.05, 0.35);
  rim.position.z = 0.42;
  rim.userData.part = "shieldRim";
  plate.add(rim);
  const bolt = new THREE.Mesh(g.box, p.visor);
  bolt.scale.set(0.08, 0.08, 0.2);
  bolt.position.set(0.35, 0.4, 0.55);
  bolt.userData.part = "shieldBolt";
  plate.add(bolt);
  fore.add(plate);
  trackRenderTree(fore);
  void side;
}

export function dressArmVerb(fore: THREE.Group | undefined | null, p: Palette, side: number, verb?: string) {
  if (!fore || !verb) return;
  const role = verb === "laser" ? "buster" : verb === "sword" ? "sword" : verb === "shield" ? "shield" : null;
  if (!role) return;
  let has = false;
  fore.traverse((o) => {
    if (o.userData.role === role) has = true;
  });
  if (has) return;
  if (verb === "laser") dressBuster(fore, p, side);
  else if (verb === "sword") dressSword(fore, p, side);
  else dressShield(fore, p, side);
}
