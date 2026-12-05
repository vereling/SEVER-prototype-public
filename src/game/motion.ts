import * as THREE from "three";
import { DUMP } from "./tuning";
import { countLegs, type Unit } from "./unit";
import { isHero } from "./kinds";
import { dumpNeedsBrick } from "./auditMath";

export type DumpLand = "skip" | "air" | "brick" | "crawl";

export function clearDumpPose(u: Unit) {
  u.flipGetup = false;
  u.slapTumble = false;
  u.flipDur = 0;
  u.flipAng = 0;
  u.flipAge = 0;
  u.flopX = 0;
  u.flopZ = 0;
}

function finishDumpLand(u: Unit): DumpLand {
  u.y = 0;
  u.vy = 0;
  u.vx = 0;
  u.vz = 0;
  u.flipAng = Math.PI * DUMP.flipTurns;
  u.flipAge = u.flipDur;
  if (countLegs(u) < 1) {
    clearDumpPose(u);
    u.stun = Math.max(u.stun, 0.7);
    return "crawl";
  }
  u.downT = DUMP.brickHold;
  u.getupT = 0;
  return "brick";
}

/** Arc-driven 270° face-plant. Rotation follows height/vy, not a timer. */
export function tickDumpArc(u: Unit, dt: number): DumpLand {
  const flipping = (u.flipDur ?? 0) > 0 && !!u.flipGetup;
  if (!flipping) return "skip";
  if (dumpNeedsBrick({
    flipDur: u.flipDur ?? 0,
    flipGetup: !!u.flipGetup,
    downT: u.downT,
    getupT: u.getupT,
    y: u.y,
    vy: u.vy,
    hero: isHero(u.kind),
  })) return finishDumpLand(u);
  if (u.downT > 0 || u.getupT > 0) return "skip";

  u.flipAge += dt;
  const g = u.vy > DUMP.liftVy ? DUMP.gLift : u.vy > -DUMP.hangVy ? DUMP.gHang : DUMP.gDrop;
  u.vy -= g * dt;
  u.y += u.vy * dt;
  if (u.y > u.flipPeak) u.flipPeak = u.y;
  let p = 0;
  if (u.vy > 0) {
    const v0 = Math.max(0.4, u.flipV0 || 6);
    p = 0.32 * Math.min(1, Math.max(0, 1 - u.vy / v0));
  } else {
    const peak = Math.max(0.08, u.flipPeak || u.y);
    p = 0.32 + 0.68 * Math.min(1, Math.max(0, 1 - u.y / peak));
  }
  u.flipAng = p * Math.PI * DUMP.flipTurns;
  if (u.y > 0.04) return "air";
  return finishDumpLand(u);
}

export function beginDump(t: Unit, fwd: THREE.Vector3, right: THREE.Vector3, charge: number, send: number) {
  t.slapTumble = false;
  const h = send * DUMP.horiz;
  t.vx = fwd.x * h;
  t.vz = fwd.z * h;
  t.vy = DUMP.vy + charge * DUMP.vyCharge;
  t.y = Math.max(t.y, DUMP.startY);
  t.flipRx = right.x;
  t.flipRz = right.z;
  t.flipAng = 0;
  t.flipDur = 0.62;
  t.flipAge = 0;
  t.flipV0 = t.vy;
  t.flipPeak = t.y;
  t.flipGetup = true;
  t.downT = 0;
  t.getupT = 0;
  t.slamT = 0;
  t.lungeT = 0;
  t.leftKick.kind = "idle";
  t.rightKick.kind = "idle";
  t.spinX = 0;
  t.spinZ = 0;
  t.flopX = 0;
  t.flopZ = 0;
}

export function isDumping(u: Unit) {
  return (u.flipDur ?? 0) > 0 && !!u.flipGetup && (u.y > 0.02 || u.vy > 0.05);
}
