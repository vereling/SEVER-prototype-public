import * as THREE from "three";
import { buildRobot, disposeRobot, dressArmVerb, moveAlongWorldAxis, partIdOn, standShieldTower, type RobotRig } from "./robot";
import { trackRenderMesh } from "./renderResources.ts";
import {
  DEFAULT_HOLD,
  emptyLookbook,
  loadLocal,
  loadProject,
  preferLookbook,
  readXf,
  saveLocal,
  saveProject,
  writeXf,
  type Euler3,
  type Hold,
  type Lookbook,
  type PoseShot,
  type Xf,
} from "./lookbook";
import type { RobotKind } from "./types";
import { applyDumpShotRipple, applyGarageClip, applyShotBlend, captureShotJoints, CLIP_SECONDS, garageJoints, garageLocomotionDiagnostics, isLocomotionClip, type GarageClip } from "./garageClips";
import { DUMP_APEX_T, THIGH_LEN, SHIN_LEN } from "./anim";
import { aimTwoBoneAt, pointBoneAt } from "./rig";
import { resetSlapRig } from "./slapRig";

import { dressRenderer, resizeCrunch } from "./ps1";

const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _origin = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _n = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _plane = new THREE.Plane();
const _ikTarget = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikFwd = new THREE.Vector3();
const _ikHip = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _radial = new THREE.Vector3();
const _cross = new THREE.Vector3();
const CLICK_PX = 6;
const ARM_LEN = 0.4;
const FORE_LEN = 0.42;
const UNDO_CAP = 80;

type IkId =
  | "leftFoot"
  | "rightFoot"
  | "leftHand"
  | "rightHand"
  | "leftKnee"
  | "rightKnee"
  | "leftElbow"
  | "rightElbow";
type TwistId = "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "torso";

const IK_PART: Record<IkId, string> = {
  leftFoot: "bootL",
  rightFoot: "bootR",
  leftHand: "fistL",
  rightHand: "fistR",
  leftKnee: "kneeL",
  rightKnee: "kneeR",
  leftElbow: "elbowL",
  rightElbow: "elbowR",
};

type HistorySnap = {
  kind: RobotKind;
  layer: "model" | "pose" | "anim";
  clip: GarageClip;
  clipT: number;
  selected: string | null;
  book: Lookbook;
  joints: Record<string, Euler3>;
  parts: Record<string, Xf>;
};

function axisVec(axis: "x" | "y" | "z", out: THREE.Vector3) {
  return out.set(axis === "x" ? 1 : 0, axis === "y" ? 1 : 0, axis === "z" ? 1 : 0);
}

function makeArrow(axis: "x" | "y" | "z", color: number) {
  const group = new THREE.Group();
  group.userData.axis = axis;
  group.userData.gizmo = "move";
  const lineMat = new THREE.LineBasicMaterial({
    color,
    depthTest: false,
    toneMapped: false,
  });
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  if (axis === "x") to.set(0.58, 0, 0);
  else if (axis === "y") to.set(0, 0.58, 0);
  else to.set(0, 0, 0.58);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), lineMat);
  line.renderOrder = 20;
  line.frustumCulled = false;
  line.userData.axis = axis;
  line.userData.gizmo = "move";
  const tipMat = new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, toneMapped: false });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 5), tipMat);
  tip.renderOrder = 21;
  if (axis === "x") {
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.58;
  } else if (axis === "z") {
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.58;
  } else {
    tip.position.y = 0.58;
  }
  const pick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.7, 8),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pick.renderOrder = 22;
  pick.userData.axis = axis;
  pick.userData.gizmo = "move";
  tip.userData.axis = axis;
  tip.userData.gizmo = "move";
  if (axis === "x") pick.rotation.z = -Math.PI / 2;
  else if (axis === "z") pick.rotation.x = Math.PI / 2;
  pick.position.copy(to).multiplyScalar(0.5);
  group.add(line, tip, pick);
  return group;
}

function makeRing(axis: "x" | "y" | "z", color: number) {
  const group = new THREE.Group();
  group.userData.axis = axis;
  group.userData.gizmo = "rot";
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const c = Math.cos(a) * 0.42;
    const s = Math.sin(a) * 0.42;
    if (axis === "x") pts.push(new THREE.Vector3(0, c, s));
    else if (axis === "y") pts.push(new THREE.Vector3(c, 0, s));
    else pts.push(new THREE.Vector3(c, s, 0));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.7, toneMapped: false }),
  );
  line.renderOrder = 21;
  line.frustumCulled = false;
  line.userData.axis = axis;
  line.userData.gizmo = "rot";
  const pick = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.07, 8, 32),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pick.renderOrder = 22;
  pick.userData.axis = axis;
  pick.userData.gizmo = "rot";
  if (axis === "x") pick.rotation.y = Math.PI / 2;
  else if (axis === "y") pick.rotation.x = Math.PI / 2;
  group.add(line, pick);
  return group;
}

function dressKind(rig: RobotRig, kind: RobotKind) {
  if (kind === "gamma") dressArmVerb(rig.leftFore, rig.palette, -1, "laser");
  else if (kind === "beta") dressArmVerb(rig.leftFore, rig.palette, -1, "shield");
  else if (kind === "delta") {
    /* hammer is the default delta mesh */
  }
}

export class GarageSession {
  readonly canvas: HTMLCanvasElement;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.08, 40);
  readonly renderer: THREE.WebGLRenderer;
  rig: RobotRig;
  rest = new Map<string, Xf>();
  parts = new Map<string, THREE.Object3D>();
  joints = new Map<string, THREE.Object3D>();
  book: Lookbook = emptyLookbook("beta");
  kind: RobotKind = "beta";
  selected: string | null = null;
  private currentLayer: "model" | "pose" | "anim" = "model";
  get layer() { return this.currentLayer; }
  set layer(value: "model" | "pose" | "anim") {
    if (value === this.currentLayer) return;
    if (value === "model" && this.rig) {
      resetSlapRig(this.rig);
      this.restoreJoints();
      this.applyBook(this.book);
    }
    this.currentLayer = value;
    this.lastPoseKey = "";
    if (value === "model") this.playing = false;
  }
  clip: GarageClip = "idle";
  playing = true;
  looping = true;
  clipT = 0;
  playRate = 1;
  private poseHeld = false;
  // Every load and intervening edit invalidates older asynchronous responses.
  private bookToken = 0;
  private jointRest = new Map<string, { rx: number; ry: number; rz: number }>();
  bgHex = "#808080";
  private lastPoseKey = "";
  holdTarget: "shield" | "sword" = "shield";
  orbit = { theta: 0.55, phi: 0.42, r: 4.2 };
  cameraView: "front" | "side" | "three-quarter" = "three-quarter";
  private pan = new THREE.Vector3();
  private camDrag: "orbit" | "pan" | null = null;
  dragging = false;
  last = { x: 0, y: 0 };
  status = "Ready";
  onChange: (() => void) | null = null;
  private pending: string | null = null;
  private moved = 0;
  private held = false;
  private dragAxis: "x" | "y" | "z" | null = null;
  private dragKind: "move" | "rot" | null = null;
  private dragStartT = 0;
  private dragStartPos = new THREE.Vector3();
  private dragStartQuat = new THREE.Quaternion();
  private lastClock = 0;
  private dragOrigin = new THREE.Vector3();
  private dragAxisVec = new THREE.Vector3();
  private gizmo = new THREE.Group();
  private ro: ResizeObserver;
  private loop: number | null = null;
  private outline: THREE.BoxHelper | null = null;
  private handles = new THREE.Group();
  private contactMarkers = new THREE.Group();
  private ghosts: RobotRig[] = [];
  private dragIk: IkId | null = null;
  private dragTwist: TwistId | null = null;
  private dragMove: "torso" | null = null;
  private pinned = new Set<string>();
  private dragStartTwist = 0;
  private dragStartRadial = new THREE.Vector3();
  private history: HistorySnap[] = [];
  private historyI = -1;
  private restoring = false;
  private undoTimer = 0;
  private active = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene.background = new THREE.Color(this.loadBg());
    this.bgHex = `#${(this.scene.background as THREE.Color).getHexString()}`;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    dressRenderer(this.renderer, canvas);

    const hemi = new THREE.HemisphereLight(0x8899aa, 0x111111, 0.55);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(3, 6, 4);
    this.scene.add(sun);
    this.gizmo.add(
      makeArrow("x", 0xd94a4a),
      makeArrow("y", 0x4caf6a),
      makeArrow("z", 0x4a8ad9),
      makeRing("x", 0xd94a4a),
      makeRing("y", 0x4caf6a),
      makeRing("z", 0x4a8ad9),
    );
    this.gizmo.renderOrder = 20;
    this.scene.add(this.gizmo);
    this.buildHandles();
    this.scene.add(this.handles);

    this.rig = buildRobot("beta");
    dressKind(this.rig, "beta");
    this.scene.add(this.rig.root);
    this.buildContactMarkers();
    this.scene.add(this.contactMarkers);
    this.rebuildGhosts();
    this.indexParts();
    this.captureRest();
    this.applyHold(DEFAULT_HOLD);
    this.paintSelect();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.bind();
    this.tick();
  }

  private buildContactMarkers() {
    const geo = new THREE.RingGeometry(0.11, 0.16, 24);
    for (const side of ["left", "right"] as const) {
      const marker = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: side === "left" ? 0x65d8ff : 0xffb45e,
          transparent: true,
          opacity: 0.25,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
      );
      marker.rotation.x = -Math.PI / 2;
      marker.renderOrder = 17;
      marker.userData.contactSide = side;
      this.contactMarkers.add(marker);
    }
    this.contactMarkers.visible = false;
  }

  private disposeGhosts() {
    for (const ghost of this.ghosts) {
      disposeRobot(ghost);
    }
    this.ghosts = [];
  }

  private rebuildGhosts() {
    this.disposeGhosts();
    for (const [i, tint] of [0x65d8ff, 0xffb45e].entries()) {
      const ghost = buildRobot(this.kind);
      dressKind(ghost, this.kind);
      ghost.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.material) return;
        const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = source.map((m) => {
          const next = m.clone();
          next.transparent = true;
          next.opacity = 0.13;
          next.depthWrite = false;
          if ("color" in next && next.color instanceof THREE.Color) next.color.lerp(new THREE.Color(tint), 0.55);
          return next;
        });
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
        trackRenderMesh(mesh);
      });
      ghost.root.position.x = i === 0 ? -0.82 : 0.82;
      ghost.root.visible = false;
      this.scene.add(ghost.root);
      this.ghosts.push(ghost);
    }
  }

  setCameraView(view: "front" | "side" | "three-quarter") {
    this.cameraView = view;
    if (view === "front") this.orbit = { theta: 0, phi: 0.18, r: 4.2 };
    else if (view === "side") this.orbit = { theta: Math.PI / 2, phi: 0.18, r: 4.2 };
    else this.orbit = { theta: 0.62, phi: 0.32, r: 4.2 };
    this.dirty();
  }

  locomotionDiagnostics() {
    return garageLocomotionDiagnostics(this.clip, this.clipT01());
  }

  private dirty() {
    this.onChange?.();
  }

  private indexParts() {
    this.parts.clear();
    this.joints.clear();
    this.rig.root.traverse((o) => {
      if (typeof o.userData.part !== "string" || o.visible === false) return;
      const prev = this.parts.get(o.userData.part);
      if (!prev || (o instanceof THREE.Mesh && !(prev instanceof THREE.Mesh))) {
        this.parts.set(o.userData.part, o);
      }
    });
    for (const [id, obj] of garageJoints(this.rig)) this.joints.set(id, obj);
  }

  private captureRest() {
    this.rest.clear();
    for (const [id, obj] of this.parts) this.rest.set(id, readXf(obj));
  }

  private buildHandles() {
    const geo = new THREE.SphereGeometry(0.08, 12, 10);
    const colors: Record<IkId, number> = {
      leftFoot: 0x7ec8c4,
      rightFoot: 0x7ec8c4,
      leftHand: 0xd4b46a,
      rightHand: 0xd4b46a,
      leftKnee: 0x6a90e8,
      rightKnee: 0x6a90e8,
      leftElbow: 0xe87878,
      rightElbow: 0xe87878,
    };
    for (const id of Object.keys(IK_PART) as IkId[]) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[id],
        transparent: true,
        opacity: 0.7,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const ball = new THREE.Mesh(geo, mat);
      ball.renderOrder = 18;
      ball.userData.ik = id;
      ball.userData.base = colors[id];
      this.handles.add(ball);
    }
    const twists: TwistId[] = ["leftArm", "rightArm", "leftLeg", "rightLeg", "torso"];
    const twistGeo = new THREE.TorusGeometry(0.13, 0.012, 8, 28);
    const waistGeo = new THREE.TorusGeometry(0.22, 0.016, 8, 32);
    for (const id of twists) {
      const ring = new THREE.Mesh(
        id === "torso" ? waistGeo : twistGeo,
        new THREE.MeshBasicMaterial({
          color: id === "torso" ? 0xe0a84a : 0xc8c8d0,
          transparent: true,
          opacity: 0.7,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.renderOrder = 19;
      ring.userData.twist = id;
      this.handles.add(ring);
    }
    const torsoBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xe8c86a,
        transparent: true,
        opacity: 0.75,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    torsoBall.renderOrder = 18;
    torsoBall.userData.move = "torso";
    this.handles.add(torsoBall);
    this.handles.visible = false;
  }

  private placeHandles() {
    const show = this.layer === "pose" || this.layer === "anim";
    this.handles.visible = show;
    if (!show) return;
    for (const ball of this.handles.children) {
      const ik = ball.userData.ik as IkId | undefined;
      const twist = ball.userData.twist as TwistId | undefined;
      const move = ball.userData.move as "torso" | undefined;
      if (ik) {
        const part = this.parts.get(IK_PART[ik]);
        if (!part) {
          ball.visible = false;
          continue;
        }
        part.updateWorldMatrix(true, false);
        part.getWorldPosition(_origin);
        ball.position.copy(_origin);
        const locked = this.pinned.has(ik);
        ball.scale.setScalar(locked ? 0.55 : 1);
        const mat = (ball as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = locked ? 1 : 0.7;
        mat.color.setHex(locked ? 0x1a1a1a : (ball.userData.base as number));
        ball.visible = true;
        continue;
      }
      if (move === "torso") {
        const bone = this.rig.torso;
        bone.updateWorldMatrix(true, false);
        bone.getWorldPosition(_origin);
        _origin.y += 0.12;
        ball.position.copy(_origin);
        ball.visible = true;
        continue;
      }
      if (twist) {
        const bone = this.twistBone(twist);
        if (!bone) {
          ball.visible = false;
          continue;
        }
        bone.updateWorldMatrix(true, false);
        bone.getWorldPosition(_origin);
        if (twist === "torso") _origin.y -= 0.16;
        ball.position.copy(_origin);
        bone.getWorldQuaternion(ball.quaternion);
        ball.rotateX(Math.PI / 2);
        const locked = this.pinned.has(twist);
        ball.scale.setScalar(locked ? 0.7 : 1);
        ball.visible = true;
      }
    }
  }

  private twistBone(id: TwistId) {
    if (id === "leftArm") return this.rig.leftArm;
    if (id === "rightArm") return this.rig.rightArm;
    if (id === "leftLeg") return this.rig.leftLeg;
    if (id === "torso") return this.rig.torso;
    return this.rig.rightLeg;
  }

  private pickHandle(e: PointerEvent): { ik?: IkId; twist?: TwistId; move?: "torso" } | null {
    if (this.layer !== "pose" && this.layer !== "anim") return null;
    this.setNdc(e);
    _ray.setFromCamera(_ndc, this.camera);
    const hits = _ray.intersectObject(this.handles, true);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      while (o) {
        const ik = o.userData.ik as IkId | undefined;
        const twist = o.userData.twist as TwistId | undefined;
        const move = o.userData.move as "torso" | undefined;
        if (ik) return { ik };
        if (move) return { move };
        if (twist) return { twist };
        o = o.parent;
      }
    }
    return null;
  }

  private togglePin(key: string) {
    if (this.pinned.has(key)) {
      this.pinned.delete(key);
      this.status = `${key} free`;
    } else {
      this.pinned.add(key);
      this.status = `${key} pinned`;
    }
    this.placeHandles();
    this.dirty();
  }

  private upperLocked(id: IkId) {
    if (id === "leftFoot") return this.pinned.has("leftKnee") || this.pinned.has("leftLeg");
    if (id === "rightFoot") return this.pinned.has("rightKnee") || this.pinned.has("rightLeg");
    if (id === "leftHand") return this.pinned.has("leftElbow") || this.pinned.has("leftArm");
    if (id === "rightHand") return this.pinned.has("rightElbow") || this.pinned.has("rightArm");
    return false;
  }

  private ikChain(id: IkId) {
    if (id === "leftFoot") return { proximal: this.rig.leftLeg, distal: this.rig.leftShin, a: THIGH_LEN, b: SHIN_LEN, foot: true, side: 1 as const };
    if (id === "rightFoot") return { proximal: this.rig.rightLeg, distal: this.rig.rightShin, a: THIGH_LEN, b: SHIN_LEN, foot: true, side: -1 as const };
    if (id === "leftHand") return { proximal: this.rig.leftArm, distal: this.rig.leftFore, a: ARM_LEN, b: FORE_LEN, foot: false, side: 1 as const };
    return { proximal: this.rig.rightArm, distal: this.rig.rightFore, a: ARM_LEN, b: FORE_LEN, foot: false, side: -1 as const };
  }

  private applyIk(id: IkId, target: THREE.Vector3) {
    const mid =
      id === "leftKnee" || id === "rightKnee" || id === "leftElbow" || id === "rightElbow";
    if (mid) {
      const bone =
        id === "leftKnee"
          ? this.rig.leftLeg
          : id === "rightKnee"
            ? this.rig.rightLeg
            : id === "leftElbow"
              ? this.rig.leftArm
              : this.rig.rightArm;
      const len = id === "leftKnee" || id === "rightKnee" ? THIGH_LEN : ARM_LEN;
      bone.parent?.updateWorldMatrix(true, false);
      bone.parent?.getWorldPosition(_ikHip);
      _ikFwd.copy(target).sub(_ikHip);
      const span = THREE.MathUtils.clamp(_ikFwd.length(), 0.08, len);
      if (_ikFwd.lengthSq() < 1e-8) return;
      _ikFwd.normalize();
      _ikTarget.copy(_ikHip).addScaledVector(_ikFwd, span);
      pointBoneAt(bone, _ikFwd);
      this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
      return;
    }
    const chain = this.ikChain(id);
    if (this.upperLocked(id)) {
      chain.distal.updateWorldMatrix(true, false);
      chain.distal.parent?.updateWorldMatrix(true, false);
      chain.distal.parent?.getWorldPosition(_ikHip);
      _ikFwd.copy(target).sub(_ikHip);
      if (_ikFwd.lengthSq() < 1e-8) return;
      _ikFwd.normalize();
      pointBoneAt(chain.distal, _ikFwd);
      this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
      return;
    }
    chain.proximal.parent?.updateWorldMatrix(true, false);
    chain.proximal.parent?.getWorldPosition(_ikHip);
    _ikFwd.set(0, 0, 1).applyQuaternion(this.rig.root.quaternion);
    if (chain.foot) {
      _ikPole.copy(_ikHip).addScaledVector(_ikFwd, 0.9);
      _ikPole.y = _ikHip.y + 0.15;
    } else {
      _ikPole.copy(_ikHip).addScaledVector(_ikFwd, 0.55);
      _ikPole.y = _ikHip.y + 0.4;
    }
    aimTwoBoneAt(chain.proximal, chain.distal, target, _ikPole, chain.a, chain.b);
    this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
  }

  private takeSnap(): HistorySnap {
    const parts: Record<string, Xf> = {};
    for (const [id, obj] of this.parts) parts[id] = readXf(obj);
    return {
      kind: this.kind,
      layer: this.layer,
      clip: this.clip,
      clipT: this.clipT,
      selected: this.selected,
      book: structuredClone(this.book),
      joints: captureShotJoints(this.rig),
      parts,
    };
  }

  private applySnap(snap: HistorySnap) {
    this.restoring = true;
    if (snap.kind !== this.kind) this.setKind(snap.kind);
    this.bookToken++;
    this.book = structuredClone(snap.book);
    this.layer = snap.layer;
    this.clip = snap.clip;
    this.clipT = snap.clipT;
    this.selected = snap.selected;
    this.playing = false;
    for (const [id, xf] of Object.entries(snap.parts)) {
      const obj = this.parts.get(id);
      if (obj) writeXf(obj, xf);
    }
    for (const [id, e] of Object.entries(snap.joints)) {
      const joint = this.joints.get(id);
      if (joint) joint.rotation.set(e.rx, e.ry, e.rz);
    }
    this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
    this.paintSelect();
    this.restoring = false;
    this.dirty();
  }

  pushHistory() {
    if (this.restoring) return;
    const snap = this.takeSnap();
    const last = this.history[this.historyI];
    if (last && JSON.stringify(last) === JSON.stringify(snap)) return;
    this.history = this.history.slice(0, this.historyI + 1);
    this.history.push(snap);
    if (this.history.length > UNDO_CAP) this.history.shift();
    this.historyI = this.history.length - 1;
  }

  private scheduleHistory() {
    window.clearTimeout(this.undoTimer);
    this.undoTimer = window.setTimeout(() => this.pushHistory(), 280);
  }

  setActive(on: boolean) {
    this.active = on;
    if (!on) this.playing = false;
  }

  undo() {
    if (this.historyI <= 0) return;
    this.historyI -= 1;
    this.applySnap(this.history[this.historyI]);
    this.status = "Undo";
  }

  redo() {
    if (this.historyI >= this.history.length - 1) return;
    this.historyI += 1;
    this.applySnap(this.history[this.historyI]);
    this.status = "Redo";
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.active) return;
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
    e.preventDefault();
    if (e.shiftKey) this.redo();
    else this.undo();
  };

  private bind() {
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointermove", this.onMove);
    this.canvas.addEventListener("pointerup", this.onUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onMenu);
    window.addEventListener("keydown", this.onKey);
  }

  private setNdc(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    _ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private pickGizmo(e: PointerEvent): { axis: "x" | "y" | "z"; kind: "move" | "rot" } | null {
    if ((this.layer !== "model" && this.layer !== "pose") || !this.gizmo.visible) return null;
    this.setNdc(e);
    _ray.setFromCamera(_ndc, this.camera);
    _ray.params.Line = { threshold: 0.12 };
    const hits = _ray.intersectObject(this.gizmo, true);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      while (o && o !== this.gizmo.parent) {
        const axis = o.userData.axis;
        const kind = o.userData.gizmo;
        if ((axis === "x" || axis === "y" || axis === "z") && (kind === "move" || kind === "rot")) {
          return { axis, kind };
        }
        o = o.parent;
      }
    }
    return null;
  }

  private axisT(e: PointerEvent) {
    this.setNdc(e);
    _ray.setFromCamera(_ndc, this.camera);
    this.camera.getWorldDirection(_camDir);
    _n.crossVectors(this.dragAxisVec, _camDir);
    if (_n.lengthSq() < 1e-8) _n.crossVectors(this.dragAxisVec, this.camera.up);
    _n.cross(this.dragAxisVec);
    if (_n.lengthSq() < 1e-8) return null;
    _n.normalize();
    _plane.setFromNormalAndCoplanarPoint(_n, this.dragOrigin);
    if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
    return _hit.sub(this.dragOrigin).dot(this.dragAxisVec);
  }

  private ringRadial(e: PointerEvent) {
    this.setNdc(e);
    _ray.setFromCamera(_ndc, this.camera);
    _plane.setFromNormalAndCoplanarPoint(this.dragAxisVec, this.dragOrigin);
    if (!_ray.ray.intersectPlane(_plane, _hit)) return null;
    _radial.copy(_hit).sub(this.dragOrigin);
    _radial.addScaledVector(this.dragAxisVec, -_radial.dot(this.dragAxisVec));
    if (_radial.lengthSq() < 1e-10) return null;
    return _radial.normalize();
  }

  private ringDelta(e: PointerEvent) {
    const now = this.ringRadial(e);
    if (!now) return null;
    _cross.crossVectors(this.dragStartRadial, now);
    const sign = Math.sign(_cross.dot(this.dragAxisVec)) || 1;
    return this.dragStartRadial.angleTo(now) * sign;
  }

  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.last = { x: e.clientX, y: e.clientY };
    this.moved = 0;
    this.dragging = false;
    this.held = true;
    this.dragAxis = null;
    this.dragKind = null;
    this.dragIk = null;
    this.dragTwist = null;
    this.dragMove = null;
    this.camDrag = null;
    if (e.button === 2) {
      this.camDrag = "pan";
      this.pending = null;
      return;
    }
    const handle = this.pickHandle(e);
    if (handle && e.shiftKey) {
      const key = handle.ik ?? handle.twist;
      if (key) this.togglePin(key);
      this.pending = null;
      this.held = false;
      return;
    }
    if (handle?.ik || handle?.move || handle?.twist) this.bookToken++;
    if (handle?.ik) {
      this.playing = false;
      this.poseHeld = true;
      this.lastPoseKey = this.poseKey();
      this.dragIk = handle.ik;
      this.pending = null;
      return;
    }
    if (handle?.move) {
      this.playing = false;
      this.poseHeld = true;
      this.lastPoseKey = this.poseKey();
      this.dragMove = handle.move;
      this.select("torso");
      const bone = this.rig.torso;
      bone.updateWorldMatrix(true, false);
      bone.getWorldPosition(this.dragOrigin);
      this.dragStartPos.copy(bone.position);
      this.camera.getWorldDirection(_camDir);
      this.dragAxisVec.copy(_camDir);
      _plane.setFromNormalAndCoplanarPoint(_camDir, this.dragOrigin);
      this.setNdc(e);
      _ray.setFromCamera(_ndc, this.camera);
      if (!_ray.ray.intersectPlane(_plane, this.dragStartRadial)) this.dragStartRadial.copy(this.dragOrigin);
      this.pending = null;
      return;
    }
    if (handle?.twist) {
      this.playing = false;
      this.poseHeld = true;
      this.lastPoseKey = this.poseKey();
      this.dragTwist = handle.twist;
      const bone = this.twistBone(handle.twist);
      bone.updateWorldMatrix(true, false);
      bone.getWorldPosition(this.dragOrigin);
      if (handle.twist === "torso") {
        this.select("torso");
        this.dragAxisVec.set(0, 1, 0);
      } else {
        _ikFwd.set(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(_quat));
        this.dragAxisVec.copy(_ikFwd);
      }
      this.dragStartQuat.copy(bone.quaternion);
      const radial = this.ringRadial(e);
      if (radial) this.dragStartRadial.copy(radial);
      this.pending = null;
      return;
    }
    const giz = this.pickGizmo(e);
    if (giz && this.selected) {
      this.bookToken++;
      this.playing = false;
      this.poseHeld = true;
      this.lastPoseKey = this.poseKey();
      const obj = this.selectedObject();
      if (obj) {
        this.placeGizmo();
        this.dragOrigin.copy(this.gizmo.position);
        axisVec(giz.axis, this.dragAxisVec);
        this.dragAxis = giz.axis;
        this.dragKind = giz.kind;
        this.dragStartT = this.axisT(e) ?? 0;
        this.dragStartPos.copy(obj.position);
        this.dragStartQuat.copy(obj.quaternion);
        if (giz.kind === "rot") {
          const radial = this.ringRadial(e);
          if (radial) this.dragStartRadial.copy(radial);
        }
      }
      this.pending = null;
      return;
    }
    this.pending = this.pick(e);
  };

  private onMove = (e: PointerEvent) => {
    if (!this.held) return;
    if (this.dragTwist) {
      const bone = this.twistBone(this.dragTwist);
      const delta = this.ringDelta(e);
      if (delta == null) return;
      bone.quaternion.copy(this.dragStartQuat);
      bone.rotateOnWorldAxis(this.dragAxisVec, delta);
      this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
      this.placeHandles();
      this.dirty();
      return;
    }
    if (this.dragMove) {
      const bone = this.rig.torso;
      this.setNdc(e);
      _ray.setFromCamera(_ndc, this.camera);
      _plane.setFromNormalAndCoplanarPoint(this.dragAxisVec, this.dragOrigin);
      if (!_ray.ray.intersectPlane(_plane, _ikTarget)) return;
      _hit.copy(this.dragOrigin).add(_ikTarget).sub(this.dragStartRadial);
      bone.parent?.updateWorldMatrix(true, false);
      bone.parent?.worldToLocal(_hit);
      bone.position.copy(_hit);
      this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
      this.placeHandles();
      this.placeGizmo();
      this.dirty();
      return;
    }
    if (this.dragIk) {
      this.setNdc(e);
      _ray.setFromCamera(_ndc, this.camera);
      this.camera.getWorldDirection(_camDir);
      const ball = this.handles.children.find((c) => c.userData.ik === this.dragIk);
      if (!ball) return;
      _plane.setFromNormalAndCoplanarPoint(_camDir, ball.position);
      if (!_ray.ray.intersectPlane(_plane, _ikTarget)) return;
      this.applyIk(this.dragIk, _ikTarget);
      this.placeHandles();
      this.dirty();
      return;
    }
    if (this.dragAxis && this.selected) {
      const obj = this.selectedObject();
      if (!obj) return;
      if (this.dragKind === "rot") {
        const delta = this.ringDelta(e);
        if (delta == null) return;
        obj.quaternion.copy(this.dragStartQuat);
        obj.rotateOnWorldAxis(this.dragAxisVec, delta);
      } else {
        const t = this.axisT(e);
        if (t == null) return;
        obj.position.copy(this.dragStartPos);
        moveAlongWorldAxis(obj, this.dragAxisVec, t - this.dragStartT);
      }
      this.storeSelected();
      this.outline?.update();
      this.placeGizmo();
      this.dirty();
      return;
    }
    const dx = e.clientX - this.last.x;
    const dy = e.clientY - this.last.y;
    this.last = { x: e.clientX, y: e.clientY };
    this.moved += Math.hypot(dx, dy);
    if (!this.dragging && this.moved > CLICK_PX) this.dragging = true;
    if (!this.dragging) return;
    if (this.camDrag === "pan") {
      this.camera.updateMatrixWorld();
      _camRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
      _camUp.setFromMatrixColumn(this.camera.matrixWorld, 1);
      const s = 0.0028 * this.orbit.r;
      this.pan.addScaledVector(_camRight, -dx * s);
      this.pan.addScaledVector(_camUp, dy * s);
      return;
    }
    this.orbit.theta -= dx * 0.008;
    this.orbit.phi = Math.min(1.2, Math.max(0.08, this.orbit.phi + dy * 0.008));
  };

  private onUp = (e: PointerEvent) => {
    if (this.held && (this.dragAxis || this.dragIk || this.dragTwist || this.dragMove)) this.pushHistory();
    if (this.held && !this.dragAxis && !this.dragIk && !this.dragTwist && !this.dragMove && !this.dragging) {
      if (this.pending) this.select(this.pending);
      else this.select(null);
    }
    this.pending = null;
    this.dragging = false;
    this.held = false;
    this.dragAxis = null;
    this.dragKind = null;
    this.dragIk = null;
    this.dragTwist = null;
    this.dragMove = null;
    this.camDrag = null;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  private onMenu = (e: Event) => {
    e.preventDefault();
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.orbit.r = Math.min(8, Math.max(2.2, this.orbit.r + e.deltaY * 0.004));
  };

  private pick(e: PointerEvent) {
    this.setNdc(e);
    _ray.setFromCamera(_ndc, this.camera);
    const hits = _ray.intersectObject(this.rig.root, true);
    if (this.layer === "pose" || this.layer === "anim") {
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o) {
          for (const [id, joint] of this.joints) {
            if (joint === o) return id;
          }
          o = o.parent;
        }
      }
      return null;
    }
    for (const h of hits) {
      const id = partIdOn(h.object, this.rig.root);
      if (id && this.parts.has(id)) return id;
    }
    return null;
  }

  select(id: string | null) {
    this.selected = id;
    this.paintSelect();
    this.dirty();
  }

  private selectedObject(): THREE.Object3D | undefined {
    if (!this.selected) return undefined;
    return this.layer === "pose" ? this.joints.get(this.selected) : this.parts.get(this.selected);
  }

  private storeSelected() {
    if (!this.selected) return;
    const obj = this.selectedObject();
    if (!obj) return;
    this.bookToken++;
    if (this.layer === "pose") {
      this.lastPoseKey = `${this.clip}:${this.clipT.toFixed(3)}:0`;
      return;
    }
    this.book.parts[this.selected] = readXf(obj);
  }

  paintSelect() {
    if (this.outline) {
      this.scene.remove(this.outline);
      this.outline.dispose();
      this.outline = null;
    }
    const obj = this.selected ? this.parts.get(this.selected) : null;
    if (obj) {
      this.outline = new THREE.BoxHelper(obj, 0x7ec8c4);
      this.scene.add(this.outline);
    }
    this.placeGizmo();
  }

  private placeGizmo() {
    const obj = this.selected ? this.selectedObject() : null;
    if (!obj || (this.layer !== "model" && this.layer !== "pose" && this.layer !== "anim")) {
      this.gizmo.visible = false;
      return;
    }
    obj.updateWorldMatrix(true, false);
    _box.setFromObject(obj);
    if (_box.isEmpty()) {
      this.gizmo.visible = false;
      return;
    }
    _box.getCenter(_origin);
    _box.getSize(_size);
    const s = Math.min(1.8, Math.max(0.5, Math.max(_size.x, _size.y, _size.z) * 0.9));
    this.gizmo.visible = true;
    this.gizmo.position.copy(_origin);
    this.gizmo.scale.setScalar(s);
    this.gizmo.quaternion.identity();
  }

  partIds() {
    return [...this.parts.keys()].sort();
  }

  selectedXf(): Xf | null {
    const obj = this.selectedObject();
    return obj ? readXf(obj) : null;
  }

  setSelectedXf(patch: Partial<Xf>) {
    const obj = this.selectedObject();
    if (!obj || !this.selected) return;
    const next = { ...readXf(obj), ...patch };
    writeXf(obj, next);
    this.storeSelected();
    this.dirty();
    this.scheduleHistory();
  }

  currentHold(): Hold {
    return this.book.hold[this.holdTarget];
  }

  setHold(which: "arm" | "fore", patch: Partial<Euler3>) {
    this.bookToken++;
    const h = this.book.hold[this.holdTarget];
    h[which] = { ...h[which], ...patch };
    this.applyHold(this.book.hold);
    this.dirty();
    this.scheduleHistory();
  }

  applyHold(hold: Lookbook["hold"] | undefined) {
    const shield = hold?.shield;
    const L = this.rig.leftArm;
    const Lf = this.rig.leftFore;
    const R = this.rig.rightArm;
    const Rf = this.rig.rightFore;
    if (!L || !Lf || !R || !Rf) return;
    if (shield?.arm && shield.fore) {
      L.rotation.set(shield.arm.rx, shield.arm.ry, shield.arm.rz);
      Lf.rotation.set(shield.fore.rx, shield.fore.ry, shield.fore.rz);
    }
    R.rotation.set(0.62, 0.1, 0.28);
    Rf.rotation.set(-1.18, 0, 0);
  }

  applyBook(book: Lookbook) {
    this.book = book;
    this.kind = book.kind;
    for (const [id, obj] of this.parts) {
      const xf = book.parts[id] ?? this.rest.get(id);
      if (xf) writeXf(obj, xf);
    }
    this.applyHold(book.hold);
    this.paintSelect();
    this.dirty();
  }

  private useBook(book: Lookbook) {
    this.applyBook(book);
    this.captureJointRest();
    this.lastPoseKey = "";
  }

  private captureJointRest() {
    this.jointRest.clear();
    for (const [id, bone] of this.joints) {
      this.jointRest.set(id, { rx: bone.rotation.x, ry: bone.rotation.y, rz: bone.rotation.z });
    }
  }

  private restoreJoints() {
    for (const [id, e] of this.jointRest) {
      const bone = this.joints.get(id);
      if (bone) bone.rotation.set(e.rx, e.ry, e.rz);
    }
  }

  private standDoors(rig: RobotRig) {
    for (const fore of [rig.leftFore, rig.rightFore]) {
      fore?.traverse((o) => {
        if (o.userData.role === "shield" && o.userData.part === "shield") standShieldTower(o, rig.root);
      });
    }
  }

  private adoptProject(kind: RobotKind) {
    const token = ++this.bookToken;
    void loadProject(kind).then((file) => {
      if (token !== this.bookToken || this.kind !== kind) return;
      const shown = loadLocal(kind);
      const next = preferLookbook(shown, file);
      if (!next) return;
      this.useBook(next);
      this.status = "Loaded saved model";
      this.dirty();
    });
  }

  setKind(kind: RobotKind) {
    if (kind === this.kind && this.rig) {
      this.dirty();
      return;
    }
    disposeRobot(this.rig);
    this.kind = kind;
    this.rig = buildRobot(kind);
    dressKind(this.rig, kind);
    this.scene.add(this.rig.root);
    this.rebuildGhosts();
    this.indexParts();
    this.captureRest();
    this.selected = null;
    const local = loadLocal(kind);
    if (local) this.useBook(local);
    else {
      this.book = emptyLookbook(kind);
      this.applyHold(DEFAULT_HOLD);
      this.captureJointRest();
    }
    this.adoptProject(kind);
    this.status = kind.toUpperCase();
    this.paintSelect();
    this.dirty();
    this.pushHistory();
  }

  setBg(hex: string) {
    const color = new THREE.Color(hex);
    this.scene.background = color;
    this.bgHex = `#${color.getHexString()}`;
    try {
      localStorage.setItem("sever-garage-bg", this.bgHex);
    } catch {
      /* ignore */
    }
    this.dirty();
  }

  private loadBg() {
    try {
      const raw = localStorage.getItem("sever-garage-bg");
      if (raw && /^#[0-9a-fA-F]{6}$/.test(raw) && raw.toLowerCase() !== "#000000") return raw;
    } catch {
      /* ignore */
    }
    return "#808080";
  }

  setClip(clip: GarageClip) {
    this.clip = clip;
    this.clipT = 0;
    this.poseHeld = false;
    this.lastPoseKey = "";
    this.dirty();
  }

  setClipT(t: number) {
    this.clipT = t;
    this.playing = false;
    this.poseHeld = false;
    this.lastPoseKey = "";
    this.dirty();
  }

  poseKey() {
    return `${this.clip}:${this.clipT.toFixed(3)}:${this.playing ? 1 : 0}:${this.playRate}`;
  }

  jointIds() {
    return [...this.joints.keys()];
  }

  gotoApex() {
    this.setKind("beta");
    this.layer = "anim";
    this.clip = "brace";
    this.clipT = 0.5 * CLIP_SECONDS.brace;
    this.playing = false;
    this.poseHeld = false;
    this.lastPoseKey = "";
    applyGarageClip(this.rig, "brace", 0.5, "beta");
    const shots = this.clipShots();
    if (shots.length) applyShotBlend(this.rig, shots, 1);
    this.poseHeld = true;
    this.lastPoseKey = this.poseKey();
    this.status = "Beta brace. Pose the door, then Snapshot.";
    this.placeHandles();
    this.dirty();
  }

  private applyPoseOverlay() {
    // Neutral readiness is authored by role, as in the pit. Idle shots stay
    // on disk and do not replace that stand. Dump keys ripple the uppercut.
    if (this.clip === "idle") return;
    if (this.clip === "dump") {
      applyDumpShotRipple(this.rig, this.clipShots(), this.clipT01());
      return;
    }
    applyShotBlend(this.rig, this.clipShots(), this.clipT01());
  }

  clipT01() {
    const dur = CLIP_SECONDS[this.clip];
    return dur > 0 ? this.clipT / dur : 0;
  }

  clipShots(): PoseShot[] {
    return (this.book.shots ?? []).filter((s) => s.clip === this.clip);
  }

  saveShot() {
    if (this.clip === "idle") {
      this.status = "Idle stand is authored. Snapshot doesn't change it.";
      this.dirty();
      return;
    }
    this.bookToken++;
    const shot: PoseShot = {
      id: `s${Date.now()}`,
      clip: this.clip,
      t: this.clip === "dump" ? (Math.abs(this.clipT01() - DUMP_APEX_T) < 0.08 ? DUMP_APEX_T : this.clipT01()) : this.clipT01(),
      joints: captureShotJoints(this.rig),
    };
    const rest = (this.book.shots ?? []).filter((s) => !(s.clip === this.clip && Math.abs(s.t - shot.t) < 0.02));
    this.book.shots = [...rest, shot].sort((a, b) => a.t - b.t);
    saveLocal(this.book);
    void saveProject(this.book);
    this.playing = false;
    this.poseHeld = true;
    this.lastPoseKey = this.poseKey();
    this.status = `Snapshot @ ${shot.t.toFixed(2)} saved`;
    this.dirty();
    this.pushHistory();
  }

  deleteShot(id: string) {
    this.bookToken++;
    this.book.shots = (this.book.shots ?? []).filter((s) => s.id !== id);
    this.lastPoseKey = "";
    this.dirty();
    this.pushHistory();
  }

  jumpShot(shot: PoseShot) {
    this.clip = shot.clip as GarageClip;
    this.clipT = shot.t * CLIP_SECONDS[this.clip];
    this.playing = false;
    this.lastPoseKey = "";
    this.dirty();
  }

  reset() {
    this.bookToken++;
    this.book = emptyLookbook(this.kind);
    for (const [id, obj] of this.parts) {
      const xf = this.rest.get(id);
      if (xf) writeXf(obj, xf);
    }
    this.applyHold(DEFAULT_HOLD);
    this.status = "Reset to rest";
    this.paintSelect();
    this.dirty();
    this.pushHistory();
  }

  async boot() {
    const token = ++this.bookToken;
    const kind = this.kind;
    const file = await loadProject(kind);
    if (token !== this.bookToken || this.kind !== kind) return;
    const local = loadLocal(kind);
    const book = preferLookbook(local, file);
    if (book) this.useBook(book);
    else this.captureJointRest();
    this.status = !book ? "Defaults" : book === local ? "Loaded saved model" : "Loaded project save";
    this.pushHistory();
    this.dirty();
  }

  async save() {
    this.bookToken++;
    this.book.updatedAt = new Date().toISOString();
    this.book.kind = this.kind;
    this.book.version = 2;
    if (this.kind === "zeta" && (this.clip === "idle" || this.layer === "pose")) {
      const shot: PoseShot = {
        id: `idle${Date.now()}`,
        clip: "idle",
        t: 0,
        joints: captureShotJoints(this.rig),
      };
      const rest = (this.book.shots ?? []).filter((s) => !(s.clip === "idle" && Math.abs(s.t - 0) < 0.02));
      this.book.shots = [...rest, shot].sort((a, b) => a.t - b.t);
    }
    saveLocal(this.book);
    const ok = await saveProject(this.book);
    this.status = ok ? "Saved" : "Saved locally only — project write failed";
    this.dirty();
    return ok;
  }

  async loadFile() {
    const token = ++this.bookToken;
    const kind = this.kind;
    const file = await loadProject(kind);
    if (token !== this.bookToken || this.kind !== kind) return;
    if (!file) {
      this.status = "No project save yet";
      this.dirty();
      return;
    }
    this.useBook(file);
    saveLocal(file);
    this.status = "Loaded project save";
    this.dirty();
  }

  private resize() {
    const p = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, p.clientWidth);
    const h = Math.max(1, p.clientHeight);
    resizeCrunch(this.renderer, this.camera, w, h);
  }

  private tick = () => {
    this.loop = requestAnimationFrame(this.tick);
    if (!this.active) return;
    try {
      this.step();
    } catch (err) {
      this.active = false;
      this.status = "Garage hitch — Title and re-enter";
      console.error(err);
      this.dirty();
    }
  };

  private step() {
    const now = performance.now() * 0.001;
    const dt = Math.min(0.05, this.lastClock ? now - this.lastClock : 0);
    this.lastClock = now;
    if (this.layer === "anim" || this.layer === "pose") {
      const dur = CLIP_SECONDS[this.clip];
      if (this.playing) {
        this.clipT += dt * this.playRate;
        if (this.clipT > dur) this.clipT = this.looping ? this.clipT % dur : dur;
      }
      if (this.playing) this.poseHeld = false;
      const key = this.poseKey();
      const freeze = this.poseHeld && !this.playing;
      if (!freeze && !this.dragIk && !this.dragTwist && !this.dragMove && !this.dragAxis && (this.playing || key !== this.lastPoseKey)) {
        applyGarageClip(this.rig, this.clip, dur > 0 ? this.clipT / dur : 0, this.kind);
        this.applyPoseOverlay();
        this.lastPoseKey = key;
      }
      const showLoco = isLocomotionClip(this.clip);
      this.contactMarkers.visible = showLoco;
      const diag = garageLocomotionDiagnostics(this.clip, this.clipT01());
      for (const [i, marker] of this.contactMarkers.children.entries()) {
        const part = this.parts.get(i === 0 ? "bootL" : "bootR");
        if (part) {
          part.updateWorldMatrix(true, false);
          part.getWorldPosition(marker.position);
          marker.position.y = 0.015;
        }
        const contact = i === 0 ? (diag?.leftContact ?? 0) : (diag?.rightContact ?? 0);
        const mat = (marker as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = 0.18 + contact * 0.82;
        marker.scale.setScalar(0.8 + contact * 0.35);
      }
      for (const [i, ghost] of this.ghosts.entries()) {
        ghost.root.visible = showLoco && this.layer === "anim";
        if (!ghost.root.visible) continue;
        const offset = i === 0 ? -1 / 16 : 1 / 16;
        applyGarageClip(ghost, this.clip, ((this.clipT01() + offset) % 1 + 1) % 1, this.kind);
        ghost.root.position.x = i === 0 ? -0.82 : 0.82;
      }
    } else {
      this.contactMarkers.visible = false;
      for (const ghost of this.ghosts) ghost.root.visible = false;
    }
    const { theta, phi, r } = this.orbit;
    const cx = this.pan.x;
    const cy = 1.05 + this.pan.y;
    const cz = this.pan.z;
    this.camera.position.set(
      cx + Math.sin(theta) * Math.cos(phi) * r,
      cy + Math.sin(phi) * r,
      cz + Math.cos(theta) * Math.cos(phi) * r,
    );
    this.camera.lookAt(cx, cy, cz);
    this.outline?.update();
    if (!this.dragAxis) this.placeGizmo();
    this.placeHandles();
    if (!this.dragAxis) this.standDoors(this.rig);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.bookToken++;
    if (this.loop != null) cancelAnimationFrame(this.loop);
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    window.removeEventListener("keydown", this.onKey);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onMenu);
    if (this.outline) {
      this.scene.remove(this.outline);
      this.outline.dispose();
      this.outline = null;
    }
    this.disposeGhosts();
    this.gizmo.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (mat && !Array.isArray(mat)) mat.dispose();
    });
    disposeRobot(this.rig);
  }
}
