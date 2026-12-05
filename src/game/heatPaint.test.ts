import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { findHeatAnchors, invalidateHeatPaint, paintHeatMaterials, quenchHeat } from "./heatPaint.ts";
import { hammerDivine, hammerDumpHit, hammerDumpMul, hammerShowHeat, hammerSpinMax, hammerSpinSpeed, HAMMER_GLOW_SEC, lastSecond } from "./combat.ts";
import { HAMMER, HEAT } from "./tuning.ts";

function heatedMesh(emissive = 0x14283c, intensity = 1.4, color = 0x808890) {
  const material = new THREE.MeshPhongMaterial({ color, emissive, emissiveIntensity: intensity });
  return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
}

function socketArm() {
  const shoulder = new THREE.Group();
  const ball = heatedMesh(0x1a1c1e, 0, 0x1a1c1e);
  ball.userData.role = "socketBall";
  const mid = heatedMesh(0x1a1c1e, 0, 0x1a1c1e);
  mid.userData.role = "heatMid";
  const arm = new THREE.Group();
  arm.userData.role = "arm";
  const plate = heatedMesh();
  const fist = heatedMesh();
  fist.userData.role = "fist";
  arm.add(mid, plate, fist);
  shoulder.add(ball, arm);
  return { arm, ball, plate, mid, fist };
}

describe("cached molten heat painting", () => {
  it("heats the socket more than the plate and darkens the metal", () => {
    const { arm, ball, plate } = socketArm();
    const plateHex = (plate.material as THREE.MeshPhongMaterial).color.getHex();
    paintHeatMaterials(arm, 0.7);
    const ballMat = ball.material as THREE.MeshPhongMaterial;
    const plateMat = plate.material as THREE.MeshPhongMaterial;
    assert.ok(ballMat.emissiveIntensity > plateMat.emissiveIntensity);
    assert.ok(plateMat.color.getHex() < plateHex);
  });

  it("clears a hip ball again after the cache already thinks it is cool", () => {
    const { arm, ball } = socketArm();
    paintHeatMaterials(arm, 0.7);
    paintHeatMaterials(arm, 0);
    const mat = ball.material as THREE.MeshPhongMaterial;
    mat.emissive.setHex(0xff4400);
    mat.emissiveIntensity = 1.4;
    paintHeatMaterials(arm, 0);
    assert.equal(mat.emissive.getHex(), 0x1a1c1e);
    assert.equal(mat.emissiveIntensity, 0);
  });

  it("restores color and emissive after cooling", () => {
    const { arm, ball, plate } = socketArm();
    paintHeatMaterials(arm, 0.9);
    paintHeatMaterials(arm, 0);
    const ballMat = ball.material as THREE.MeshPhongMaterial;
    const plateMat = plate.material as THREE.MeshPhongMaterial;
    assert.equal(ballMat.emissive.getHex(), 0x1a1c1e);
    assert.equal(ballMat.emissiveIntensity, 0);
    assert.equal(plateMat.color.getHex(), 0x808890);
    assert.equal(plateMat.emissive.getHex(), 0x14283c);
  });

  it("finds socket, mid, and tip anchors", () => {
    const { arm, ball, mid, fist } = socketArm();
    const found = findHeatAnchors(arm);
    assert.equal(found.socket, ball);
    assert.equal(found.mid, mid);
    assert.equal(found.tip, fist);
    invalidateHeatPaint(arm);
  });

  it("quenches a socket that never owned a cache", () => {
    const { arm, ball } = socketArm();
    paintHeatMaterials(arm, 0.9);
    assert.ok((ball.material as THREE.MeshPhongMaterial).emissiveIntensity > 0.2);
    const shoulder = arm.parent!;
    invalidateHeatPaint(shoulder);
    paintHeatMaterials(shoulder, 0);
    assert.equal((ball.material as THREE.MeshPhongMaterial).emissiveIntensity, 0);
    quenchHeat(shoulder);
  });

  it("does not overwrite a boot visor glow", () => {
    const { arm } = socketArm();
    const boot = heatedMesh(0x44ffcc, 2.6, 0x808890);
    boot.userData.role = "heatTip";
    arm.add(boot);
    const mat = boot.material as THREE.MeshPhongMaterial;
    paintHeatMaterials(arm, 0.8);
    assert.equal((boot.material as THREE.MeshPhongMaterial).emissiveIntensity, 2.6);
    assert.equal((boot.material as THREE.MeshPhongMaterial).emissive.getHex(), 0x44ffcc);
    assert.equal(boot.material, mat);
  });

  it("hammer glow is visual only and divine by half spin", () => {
    assert.equal(hammerShowHeat(0.05, false), 0.05);
    const halfWind = (() => {
      const max = hammerSpinMax();
      let lo = 0;
      let hi = 2.4;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (hammerSpinSpeed(mid) / max < 0.5) lo = mid;
        else hi = mid;
      }
      return hi;
    })();
    const half = hammerShowHeat(0.05, true, halfWind, true);
    assert.ok(half > 0.9 && half < 0.94);
    assert.ok(hammerShowHeat(0.05, true, 2.4, true) >= 0.94);
    assert.ok(hammerShowHeat(0.99, true, 0, true) >= 0.99);
    assert.equal(HAMMER_GLOW_SEC, 2);
    assert.equal(hammerDivine(true, HAMMER.windMul * 1.9, false), false);
    assert.equal(hammerShowHeat(0.05, true, HAMMER.windMul * 1.9), 0.05);
    assert.equal(hammerDivine(true, HAMMER.windMul * 2, false), true);
    assert.ok(hammerShowHeat(0.05, true, HAMMER.windMul * 2.1) >= 0.94);
    assert.equal(lastSecond(0.87, HEAT.armSec, 1), false);
    assert.equal(lastSecond(0.88, HEAT.armSec, 1), true);
    assert.equal(hammerDumpMul(HAMMER.windMul * 1.9), 1);
    assert.equal(hammerDumpMul(HAMMER.windMul * 2), 3);
    assert.equal(hammerDumpHit(true), 612);
    assert.equal(hammerDumpHit(false), 612 * 0.55);
  });

  it("paints the whole hammer arm when even", () => {
    const { arm, ball, plate } = socketArm();
    paintHeatMaterials(arm, 0.92, true);
    const ballMat = ball.material as THREE.MeshPhongMaterial;
    const plateMat = plate.material as THREE.MeshPhongMaterial;
    assert.ok(plateMat.emissiveIntensity > 0.18);
    assert.ok(Math.abs(plateMat.emissiveIntensity - ballMat.emissiveIntensity) < 0.05);
  });
});