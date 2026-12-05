import * as THREE from "three";
import { BOSS_DECK_Y } from "./bossEncounter.ts";

type Tier = 1 | 2;
type Motion = "bounce" | "floor" | "held" | "throw";
const MAX_CHUNKS = 6;
const GRAVITY = 18;
const THROW_LIFE = 3.25;
const ASSIST_DOT = Math.cos(THREE.MathUtils.degToRad(24));
const ASSIST_DISTANCE = 50;
const radiusFor = (tier: Tier) => tier === 2 ? 0.38 : 0.29;
const finite = (v: THREE.Vector3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

interface Chunk {
  mesh: THREE.Group;
  marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  velocity: THREE.Vector3;
  motion: Motion;
  tier: Tier;
  age: number;
  bounces: number;
  serial: number;
}

/** Find the first time two spheres intersect over one relative-motion segment. */
function sweep(
  from: THREE.Vector3,
  to: THREE.Vector3,
  previousHead: THREE.Vector3,
  head: THREE.Vector3,
  radius: number,
  rel: THREE.Vector3,
  step: THREE.Vector3,
) {
  rel.subVectors(from, previousHead);
  step.subVectors(to, head).sub(rel);
  const c = rel.lengthSq() - radius * radius;
  if (c <= 0) return 0;
  const a = step.lengthSq(), b = rel.dot(step);
  if (a < 1e-12 || b >= 0) return null;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return null;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t >= 0 && t <= 1 ? t : null;
}

function plate(tier: Tier) {
  const shape = new THREE.Shape();
  const profile = tier === 2
    ? [[-.62,-.22],[-.38,-.47],[.20,-.40],[.59,-.10],[.64,.24],[.28,.38],[-.43,.33],[-.63,.03]]
    : [[-.45,-.14],[-.28,-.33],[.17,-.28],[.45,-.08],[.36,.24],[.08,.34],[-.42,.25]];
  profile.forEach(([x,y], i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: tier === 2 ? 0.57 : 0.40,
    bevelEnabled: true, bevelSize: 0.062, bevelThickness: 0.052, bevelSegments: 1, curveSegments: 1,
  });
  geo.center();
  return geo;
}

/** Physical pickup and throw lifecycle. Does not own combat, HUD, input, or boss HP. */
export class BossChunks {
  private readonly root = new THREE.Group();
  private readonly shell = new THREE.MeshStandardMaterial({ color: 0x121317, roughness: 0.61, metalness: 0.46 });
  private readonly inset = new THREE.MeshStandardMaterial({ color: 0x29292d, roughness: 0.66, metalness: 0.63 });
  private readonly hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.22, 0.041), toneMapped: false });
  private readonly plates = [plate(1), plate(2)] as const;
  private readonly sockets = new THREE.CylinderGeometry(.142,.19,.15,7,1);
  private readonly seam = new THREE.BoxGeometry(0.42, .026, .05);
  private readonly brace = new THREE.BoxGeometry(.40,.082,.12);
  private readonly markerRoot = new THREE.Group();
  private readonly markerGeo = new THREE.RingGeometry(.76, .92, 32);
  private readonly markerMat = new THREE.MeshBasicMaterial({
    color: 0x74f3ff, toneMapped: false, transparent: true, opacity: .88, depthWrite: false,
  });
  private readonly markers = Array.from({ length: MAX_CHUNKS }, () => {
    const mesh = new THREE.Mesh(this.markerGeo, this.markerMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    this.markerRoot.add(mesh);
    return mesh;
  });
  private readonly chunks: Chunk[] = [];
  private readonly previous = new THREE.Vector3();
  private readonly previousHead = new THREE.Vector3();
  private readonly rel = new THREE.Vector3();
  private readonly step = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private trackingHead = false;
  private held: Chunk | null = null;
  private serial = 0;
  private lastImpact: Tier | null = null;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.root.name = "Mastermind arm scrap";
    this.markerRoot.name = "Mastermind scrap ground markers";
    scene.add(this.root, this.markerRoot);
  }

  get carrying() { return !!this.held; }
  get carriedTier(): Tier | null { return this.held?.tier ?? null; }
  get impactTier(): Tier | null { return this.lastImpact; }

  /** Issue a bounded number of loose pieces. Never evict the object in Roger's hands. */
  spawn(at: THREE.Vector3, side: number, tier: Tier, pieces=3) {
    if (this.disposed || !finite(at) || !Number.isFinite(side) || (tier !== 1 && tier !== 2)) return;
    const outward = side <= 0 ? -1 : 1;
    for (let i = 0; i < Math.min(3,Math.max(1,Math.floor(pieces))); i++) {
      if (this.chunks.length >= MAX_CHUNKS) {
        const oldest = this.chunks.find(c => c.motion === "floor")
          ?? this.chunks.find(c => c.motion === "bounce")
          ?? this.chunks.find(c => c.motion === "throw");
        if (!oldest) return;
        this.remove(oldest);
      }
      const marker = this.markers.find(m => !this.chunks.some(c => c.marker === m));
      if (!marker) return;
      const mesh = this.makeMesh(tier, i);
      mesh.position.copy(at);
      mesh.position.x += outward * (.18 + i * .20);
      mesh.position.z += (i - 1) * .55;
      mesh.position.y = Math.max(radiusFor(tier) + .55, at.y + .14 * i);
      mesh.rotation.set(.6 + i * .47, outward * (.2 + .53 * i), .19 - .28 * i);
      this.root.add(mesh);
      this.chunks.push({
        mesh, marker, tier, motion: "bounce", age: 0, bounces: 0, serial: ++this.serial,
        velocity: new THREE.Vector3(outward * (i === 1 ? 3.15 : 1.65), 2.8 + .4 * i, (i - 1) * 3.5),
      });
    }
  }

  offer(player: THREE.Vector3, reach: number): { point: THREE.Vector3; distance: number } | null {
    const offer = this.nearest(player, reach);
    return offer ? { point: offer.chunk.mesh.position.clone(), distance: offer.distance } : null;
  }

  pickup(player: THREE.Vector3, reach: number) {
    const offer = this.nearest(player, reach);
    if (!offer) return false;
    const c = offer.chunk;
    this.held = c;
    c.motion = "held";
    c.marker.visible = false;
    c.mesh.position.copy(player);
    c.mesh.rotation.set(.15, -.3, .10);
    c.velocity.set(0, 0, 0);
    return true;
  }

  drop(player: THREE.Vector3) {
    const c = this.held;
    if (!c || !finite(player)) return;
    this.held = null;
    c.motion = "bounce";
    c.age = c.bounces = 0;
    c.mesh.position.copy(player);
    c.mesh.position.y = Math.max(c.mesh.position.y, radiusFor(c.tier) + .24);
    c.velocity.set(0, .48, 0);
  }

  throwAt(origin: THREE.Vector3, direction: THREE.Vector3, head: THREE.Vector3) {
    const c = this.held;
    if (!c || !finite(origin) || !finite(direction) || !finite(head) ||
      !Number.isFinite(direction.lengthSq()) || direction.lengthSq() < 1e-10) return false;
    const floor = radiusFor(c.tier);
    if (origin.y < floor) return false;
    this.aim.copy(direction).normalize();
    this.offset.subVectors(head, origin);
    const distance = this.offset.length();
    const horizontal = Math.hypot(this.offset.x,this.offset.z);
    if (distance > 0.5 && distance <= ASSIST_DISTANCE && this.aim.dot(this.offset) >= ASSIST_DOT * distance) {
      // Gravity-compensated, but only within the player's actual aim cone.
      const time = THREE.MathUtils.clamp(horizontal / 23, .24, 1.8);
      c.velocity.copy(this.offset).divideScalar(time);
      c.velocity.y += .5 * GRAVITY * time;
    } else {
      // Raw aim, with a small base lift so a level throw travels across the deck.
      c.velocity.copy(this.aim).multiplyScalar(26);
      c.velocity.y += 3.2;
    }
    c.mesh.position.copy(origin);
    c.age = c.bounces = 0;
    c.motion = "throw";
    this.held = null;
    return true;
  }

  tick(
    dt: number, carry: THREE.Vector3, head: THREE.Vector3, headRadius: number, arenaRadius: number,
  ): THREE.Vector3 | null {
    this.lastImpact = null;
    if (this.disposed || !Number.isFinite(dt) || dt < 0 || !Number.isFinite(arenaRadius) || arenaRadius <= 0) return null;
    const canHit = finite(head) && Number.isFinite(headRadius) && headRadius > 0;
    const previousHead = this.trackingHead && canHit ? this.previousHead : head;
    const tick = Math.min(dt,.1); // Do not invent a large physics step on tab resume.
    let impact: THREE.Vector3 | null = null;
    for (let index = 0; index < this.chunks.length; index++) {
      const c = this.chunks[index], p = c.mesh.position;
      if (c.motion === "held") {
        if (finite(carry)) p.copy(carry);
        continue;
      }
      if (!tick || c.motion === "floor") continue;
      this.previous.copy(p);
      c.age += tick;
      p.addScaledVector(c.velocity, tick);
      p.y -= 0.5 * GRAVITY * tick * tick;
      c.velocity.y -= GRAVITY * tick;
      c.mesh.rotation.x += tick * (c.motion === "throw" ? 8 : 4.2) * (1 + c.serial % 3 * .13);
      c.mesh.rotation.z += tick * (c.motion === "throw" ? -5.4 : 3.3);
      const floor = radiusFor(c.tier), rim = Math.max(.1, arenaRadius - floor);
      let tFloor = Infinity;
      if (p.y < floor) tFloor = THREE.MathUtils.clamp((this.previous.y - floor) / Math.max(1e-6,this.previous.y-p.y), 0, 1);
      if (c.motion === "throw") {
        // The head is outside the deck. A high throw may cross the rim; a
        // low throw striking the rail or floor ends its chance to hit.
        const r = Math.hypot(p.x,p.z);
        let tRail = Infinity;
        if (r > rim && p.y < 1.2 && Math.hypot(this.previous.x,this.previous.z) <= rim) {
          const dx = p.x-this.previous.x, dz = p.z-this.previous.z;
          const a = dx*dx+dz*dz, b = this.previous.x*dx+this.previous.z*dz;
          const q = this.previous.x**2+this.previous.z**2-rim*rim;
          if (a > 1e-12) {
            const t = (-b + Math.sqrt(Math.max(0,b*b-a*q))) / a;
            if (THREE.MathUtils.lerp(this.previous.y,p.y,t) < 1.2) tRail = t;
          }
        }
        const stop = Math.min(tFloor,tRail);
        if (!impact && canHit) {
          const t = sweep(this.previous, p, previousHead, head, headRadius + floor, this.rel, this.step);
          if (t !== null && t <= stop) {
            impact = this.previous.clone().lerp(p,t);
            this.lastImpact = c.tier;
            this.remove(c);
            index--;
            continue;
          }
        }
        if (c.age > THROW_LIFE || r > arenaRadius + 36 || (p.y <= floor && r > arenaRadius + .9)) {
          this.remove(c); index--; continue;
        }
        if (Number.isFinite(stop)) {
          p.lerpVectors(this.previous,p,stop);
          c.motion = "bounce";
          c.age = 0; c.bounces = 0;
          c.velocity.multiplyScalar(.30);
          if (stop === tRail) {
            const norm = Math.hypot(p.x,p.z) || 1;
            const nx = p.x/norm,nz = p.z/norm,forward = Math.max(0,c.velocity.x*nx+c.velocity.z*nz);
            c.velocity.x -= 1.65*forward*nx; c.velocity.z -= 1.65*forward*nz;
          }
        }
      }
      if (c.motion !== "bounce") continue;
      const radial = Math.hypot(p.x,p.z);
      if (radial > rim) {
        const nx = p.x / radial, nz = p.z / radial;
        p.x = nx * rim; p.z = nz * rim;
        const outward = Math.max(0,c.velocity.x*nx+c.velocity.z*nz);
        c.velocity.x -= 1.55*outward*nx;
        c.velocity.z -= 1.55*outward*nz;
      }
      if (p.y <= floor + 1e-7) {
        p.y = floor;
        c.velocity.x *= .50;
        c.velocity.z *= .50;
        c.velocity.y = Math.abs(c.velocity.y) * .33;
        c.bounces++;
        if (c.bounces >= 3 || c.velocity.y < .8) {
          c.motion = "floor";
          c.velocity.set(0,0,0);
          c.mesh.rotation.x = -Math.PI / 2; // The hot face rests upward on the grate.
          c.mesh.rotation.z = 0;
          const marker = c.marker;
          marker.position.set(p.x, BOSS_DECK_Y + .02, p.z);
          marker.scale.setScalar(c.tier === 2 ? 1.13 : 1);
          marker.visible = true;
        }
      }
    }
    if (tick && canHit) this.previousHead.copy(head);
    if (tick) this.trackingHead = canHit;
    return impact;
  }

  clear() {
    for (const c of this.chunks) {
      c.marker.visible = false;
      this.root.remove(c.mesh);
    }
    this.chunks.length = 0;
    this.held = null;
    this.lastImpact = null;
    this.trackingHead = false;
    this.serial = 0;
  }

  dispose() {
    if (this.disposed) return;
    this.clear();
    this.root.removeFromParent();
    this.markerRoot.removeFromParent();
    for (const geometry of [...this.plates,this.sockets,this.seam,this.brace,this.markerGeo]) geometry.dispose();
    for (const material of [this.shell,this.inset,this.hot,this.markerMat]) material.dispose();
    this.disposed = true;
  }

  private nearest(player: THREE.Vector3, reach: number) {
    if (this.held || !finite(player) || !Number.isFinite(reach) || reach <= 0) return null;
    let best: Chunk | null = null, d = reach;
    for (const c of this.chunks) {
      if (c.motion !== "floor") continue;
      const distance = c.mesh.position.distanceTo(player);
      if (distance <= d && (!best || distance < d)) { best = c; d = distance; }
    }
    return best ? { chunk: best, distance: d } : null;
  }

  private remove(c: Chunk) {
    c.marker.visible = false;
    this.root.remove(c.mesh);
    const index = this.chunks.indexOf(c);
    if (index >= 0) this.chunks.splice(index,1);
  }

  private makeMesh(tier: Tier, index: number) {
    const group = new THREE.Group();
    group.name = tier === 2 ? "Mastermind heavy forearm shard" : "Mastermind elbow armor shard";
    const metal = new THREE.Mesh(this.plates[tier - 1], this.shell);
    const socket = new THREE.Mesh(this.sockets,this.inset);
    socket.rotation.z = Math.PI/2;
    socket.position.set(tier === 2 ? .51 : .37, -.08, -.12);
    const burn = new THREE.Mesh(this.seam,this.hot);
    burn.position.set(-.10,.12,tier === 2 ? .344 : .260);
    burn.rotation.z = .28 + .12 * index;
    const strap = new THREE.Mesh(this.brace,this.inset);
    strap.position.set(.05,-.08,tier === 2 ? .324 : .250);
    strap.rotation.z = -.36;
    group.add(metal,socket,strap,burn);
    if (tier === 2) {
      const second = new THREE.Mesh(this.seam,this.hot);
      second.position.set(-.26,.24,.34);
      second.scale.x = .51;
      second.rotation.z = -.65;
      group.add(second);
    }
    return group;
  }
}
