import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { MotionTrails, MOTION_SEGMENT_CAP, MOTION_SOURCE_CAP } from "./motionTrails.ts";
import { applyJabberPose, sampleJabber, jabKeys, samplePunchSnap, sampleAttackTrack, slashKeys } from "./attackPoses.ts";
import type { RobotRig } from "./robot.ts";

// Same root -> pelvis -> torso -> socket -> upper -> fore chain and segment
// lengths as buildRobot. Assertions inspect transformed endpoints, not pose knobs.
function slapRig(yaw = 0, socketRotation = 0) {
  const root = new THREE.Group(), pelvis = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.rotation.y = yaw; root.position.set(3, 0, -2); root.scale.setScalar(1.2);
  root.add(pelvis); pelvis.position.y = 0.95; pelvis.add(torso); torso.add(head);
  const make = (out: number) => {
    const socket = new THREE.Group(), arm = new THREE.Group(), fore = new THREE.Group();
    socket.position.set(out * 0.34, 0.22, 0); socket.rotation.set(socketRotation, out * socketRotation * .4, out * socketRotation * .3);
    torso.add(socket); socket.add(arm); arm.add(fore); fore.position.y = -0.4;
    return { arm, fore, socket };
  };
  const l = make(-1), r = make(1);
  return { root, pelvis, torso, head, leftArm: l.arm, leftFore: l.fore, rightArm: r.arm, rightFore: r.fore } as RobotRig;
}
function fistInCharacter(rig: RobotRig, side: "left" | "right") {
  rig.root.updateWorldMatrix(true, true);
  const fore = side === "left" ? rig.leftFore : rig.rightFore;
  return rig.root.worldToLocal(new THREE.Vector3(0, -.42, .05).applyMatrix4(fore.matrixWorld));
}
function jabAt(side: "left" | "right", t: number, yaw = 0, socketRotation = 0) {
  const rig = slapRig(yaw, socketRotation);
  applyJabberPose(rig, side, t);
  return { rig, fist: fistInCharacter(rig, side) };
}

describe("v0.9.2 jabber cock-snap", () => {
  it("holds the drawing, then squares into the next key", () => {
    const keys = [
      { t: 0, forward: 0, outward: 0, limbTwist: 0, foreForward: 0, bodyTwist: 0, lean: 0 },
      { t: 1, forward: 1, outward: 0, limbTwist: 0, foreForward: 0, bodyTwist: 0, lean: 0 },
    ];
    assert.equal(samplePunchSnap(keys, 0.19).forward, 0);
    assert.equal(samplePunchSnap(keys, 0.2).forward, 0);
    assert.ok(Math.abs(samplePunchSnap(keys, 0.55).forward - 1) < 1e-8);
    assert.ok(Math.abs(samplePunchSnap(keys, 1).forward - 1) < 1e-8);
    const mid = samplePunchSnap(keys, 0.2 + 0.35 * 0.5).forward;
    assert.ok(Math.abs(mid - 0.25) < 1e-8);
  });

  it("cocks back, holds, then snaps the fist forward through the old hit drawings", () => {
    assert.ok(Math.abs(sampleJabber("left", 0.24).forward - jabKeys[1].forward) < 1e-8);
    assert.ok(Math.abs(sampleJabber("left", 0.44).forward - jabKeys[3].forward) < 1e-8);
    assert.ok(sampleJabber("left", 0.24).forward < 0);
    assert.ok(sampleJabber("left", 0.44).forward > 1);
    for (const side of ["left", "right"] as const) {
      const cock = jabAt(side, 0.24).fist, hit = jabAt(side, 0.44).fist;
      assert.ok(cock.z < hit.z - 0.4, "snap carries the fist forward");
      assert.ok(hit.z > 0.2, "hit drawing reaches in front of the chest");
    }
  });

  it("mirrors rest drawings and keeps character-space fists under root yaw", () => {
    for (const t of [0, 1]) {
      const l = jabAt("left", t).fist, r = jabAt("right", t).fist;
      assert.ok(Math.abs(l.x + r.x) < 1e-6 && Math.abs(l.y - r.y) < 1e-6 && Math.abs(l.z - r.z) < 1e-6);
    }
    for (const t of [0, 0.24, 0.4, 0.44, 0.56, 1]) {
      for (const side of ["left", "right"] as const) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const baseline = jabAt(side, t).fist;
        assert.ok(baseline.distanceTo(jabAt(side, t, yaw).fist) < 1e-6, "root yaw must not invert the jab");
      }
    }
  });

  it("returns to the rest drawing and preserves an occupied off-hand", () => {
    for (const t of [0, 1, 1.3]) {
      const pose = sampleJabber("right", t);
      assert.ok(Math.abs(pose.forward - jabKeys[0].forward) < 1e-8);
      assert.ok(Math.abs(pose.foreForward - jabKeys[0].foreForward) < 1e-8);
    }
    const rig = slapRig();
    rig.leftArm.rotation.set(0.2, 0.3, 0.4);
    rig.leftFore.rotation.set(0.5, 0.6, 0.7);
    const a = rig.leftArm.quaternion.clone(), f = rig.leftFore.quaternion.clone();
    applyJabberPose(rig, "right", 0.44, false);
    assert.ok(a.angleTo(rig.leftArm.quaternion) < 1e-7 && f.angleTo(rig.leftFore.quaternion) < 1e-7);
  });
});

describe("continuous attack travel", () => {
  it("shows intermediate attack poses throughout travel, retaining key times and endpoints", () => {
    for (const keys of [slashKeys]) {
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i],
          b = keys[i + 1];
        assert.ok(Math.abs(sampleAttackTrack(keys, a.t).forward - a.forward) < 1e-8);
        if (a.forward === b.forward) continue;
        for (const f of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const v = sampleAttackTrack(keys, a.t + (b.t - a.t) * f).forward;
          assert.ok(v > Math.min(a.forward, b.forward) && v < Math.max(a.forward, b.forward));
        }
      }
    }
  });

  it("carries recovery without overshooting authored keys", () => {
    for (const keys of [slashKeys]) {
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        for (let f = 0; f <= 1; f += .02) {
          const pose = sampleAttackTrack(keys, a.t + (b.t - a.t) * f);
          for (const channel of ["forward", "foreForward", "outward", "limbTwist", "bodyTwist", "lean"] as const)
            assert.ok(pose[channel] >= Math.min(a[channel], b[channel]) - 1e-8 && pose[channel] <= Math.max(a[channel], b[channel]) + 1e-8);
        }
      }
    }
  });
});

describe("bounded localized motion", () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 8);
  it("does not trail a held fist during a lunge, but catches its actual strike", () => {
    const fx = new MotionTrails();
    const root = new THREE.Vector3(), fist = new THREE.Vector3(0, 1, 0.5);
    for (let i = 0; i < 6; i++) {
      root.z = i * 0.12; fist.z = root.z + 0.5;
      fx.begin(1 / 60, 1);
      fx.sample("fist", fist, 0xffffff, 0.065, 0.045, 4, root);
      fx.paint(camera);
    }
    assert.equal(fx.segmentCount, 0);
    fx.begin(1 / 60, 1);
    root.z += 0.12; fist.z += 0.4;
    fx.sample("fist", fist, 0xffffff, 0.065, 0.045, 4, root);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 1);
    fx.begin(0.06, 1); fx.paint(camera);
    assert.equal(fx.segmentCount, 0);
    fx.dispose();
  });
  it("allocates one mesh, caps sources and segments, and retires them", () => {
    const fx = new MotionTrails();
    for (let frame = 0; frame < 20; frame++) {
      fx.begin(1 / 120, 1);
      for (let i = 0; i < 180; i++)
        fx.sample(String(i), new THREE.Vector3(frame * 0.05, i * 0.001, 0), 0xffffff);
      fx.paint(camera);
      assert.ok(fx.sourceCount <= MOTION_SOURCE_CAP);
      assert.ok(fx.segmentCount <= MOTION_SEGMENT_CAP);
    }
    assert.ok(fx.segmentCount > 0);
    for (let i = 0; i < 20; i++) {
      fx.begin(1 / 60, 1);
      fx.paint(camera);
    }
    assert.equal(fx.segmentCount, 0);
    assert.equal(fx.sourceCount, 0);
    fx.dispose();
  });
  it("rejects stationary, teleport and interrupted histories; zero clears immediately", () => {
    const fx = new MotionTrails();
    const p = new THREE.Vector3();
    for (let i = 0; i < 4; i++) {
      fx.begin(1 / 60, 1);
      fx.sample("arm", p, 0xffffff);
      fx.paint(camera);
    }
    assert.equal(fx.segmentCount, 0);
    fx.begin(1 / 60, 1);
    p.x = 30;
    fx.sample("arm", p, 0xffffff);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 0);
    fx.begin(1 / 60, 1);
    p.x += 0.1;
    fx.sample("arm", p, 0xffffff);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 1);
    fx.begin(1 / 60, 0);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 0);
    assert.equal(fx.sourceCount, 0);
    fx.dispose();
  });
  it("adds a short beam afterimage only while the beam is moving", () => {
    const fx = new MotionTrails();
    const from = new THREE.Vector3(),
      end = new THREE.Vector3(0, 0, 10);
    for (let i = 0; i < 3; i++) {
      fx.begin(1 / 60, 1);
      fx.sampleBeam("beam", from, end, 0xffffff);
      fx.paint(camera);
    }
    assert.equal(fx.segmentCount, 0);
    end.x = 0.12;
    fx.begin(1 / 60, 1);
    fx.sampleBeam("beam", from, end, 0xffffff);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 1);
    fx.begin(0.1, 1);
    fx.paint(camera);
    assert.equal(fx.segmentCount, 0);
    fx.dispose();
  });
});
