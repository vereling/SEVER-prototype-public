import { sampleLocomotion } from "./locomotion.ts";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advanceCubeRoll,
  coolPairHeat,
  creditKill,
  cubeFace,
  cubeHalfHeight,
  cubeRollDrive,
  nearestCubeRest,
  quatAngleBetween,
  quatAxisAngle,
  quatId,
  quatMul,
  riseHeatValue,
  heatWearRose,
  dumpNeedsBrick,
  settleCube,
  spinCube,
  stillCurrent,
  rayCircleT,
  frontDot,
  isFrontal,
  moltenLook,
  alphaTakesLoot,
  clipAboveFloor,
} from "./auditMath.ts";
import { armVerb, HUD_LIMB_LABEL, MOUSE_HAND, lootMark, pieceName, torsoHasLaser } from "./types.ts";
import { HEAT, LASER, EJECT, SHIELD, SWORD, WAVES, HAMMER, GUARD, PISTON } from "./tuning.ts";
import { KINDS } from "./kinds.ts";

describe("GP-001 creditKill", () => {
  it("awards once on scrap then chest (the payKill composition)", () => {
    const t = { scored: false };
    assert.equal(creditKill(t, true), true);
    assert.equal(creditKill(t, true), false);
  });
});

describe("GP-003 cube reverse", () => {
  it("keeps backward facing when speed drops through the stop threshold", () => {
    const moving = cubeRollDrive(0.13, -0.13, 0, { f: 1, s: 1, strafe: false });
    assert.equal(moving.f, -1);
    const stopped = cubeRollDrive(0.11, 0, 0, moving);
    assert.equal(stopped.f, -1);
  });

  it("does not snap 180 degrees on reverse restart from a landed face", () => {
    const quarter = Math.PI * 0.5;
    let rollAng = -quarter;
    let drive = { f: -1, s: 1, strafe: false };
    const stopped = advanceCubeRoll(rollAng, 0.11, 0, 0, drive, 0, 0.3);
    rollAng = stopped.rollAng;
    drive = stopped.drive;
    assert.equal(rollAng, -quarter);
    const restart = advanceCubeRoll(rollAng, 0.13, 0.13, 0, drive, 0, 0.3);
    assert.equal(restart.rollAng, -quarter);
    const stepped = advanceCubeRoll(restart.rollAng, 0.4, 0.4, 0, restart.drive, 1 / 60, 0.3);
    assert.ok(Math.abs(stepped.rollAng - quarter) > 1, "must not jump to +90");
    assert.ok(Math.abs(stepped.rollAng + quarter) < 0.2, "must stay near landed -90");
    const pose = cubeFace(stepped.rollAng);
    assert.equal(typeof pose.hinge, "number");
  });

  it("does not snap when travel axis changes with no dt", () => {
    const q0 = quatAxisAngle(1, 0, 0, -Math.PI / 2);
    const stopped = spinCube(q0, 0.11, 0, 0, { f: -1, s: 1, strafe: false }, 0, 0.3);
    const reverse = spinCube(stopped.q, 0.13, 0.13, 0, stopped.drive, 0, 0.3);
    const strafe = spinCube(reverse.q, 0.4, 0, 0.4, reverse.drive, 0, 0.3);
    const deg = (quatAngleBetween(q0, strafe.q) * 180) / Math.PI;
    assert.ok(deg < 1, `axis change jumped ${deg}`);
  });
});

describe("GP-006 floor-frame increment", () => {
  it("after a landed face, strafe tips in the floor frame not the tumbled body frame", () => {
    const q0 = quatAxisAngle(1, 0, 0, -Math.PI / 2);
    const stepped = spinCube(q0, 0.4, 0, 0.4, { f: 1, s: 1, strafe: false }, 1 / 60, 0.3);
    const dir = stepped.drive.s >= 0 ? -1 : 1;
    const delta = dir * (0.4 / 0.3) * (Math.PI * 0.5) * (1 / 60);
    const floor = quatMul(quatAxisAngle(0, 0, 1, delta), q0);
    const local = quatMul(q0, quatAxisAngle(0, 0, 1, delta));
    const toFloor = (quatAngleBetween(stepped.q, floor) * 180) / Math.PI;
    const toLocal = (quatAngleBetween(stepped.q, local) * 180) / Math.PI;
    assert.ok(toFloor < 0.5, `wanted floor-frame increment, off by ${toFloor} deg`);
    assert.ok(toLocal > 1, `still using tumbled local increment (${toLocal} deg from local)`);
  });
});

describe("cube face rest", () => {
  it("settles an edge pose onto a cube face", () => {
    const edge = quatAxisAngle(1, 0, 0, Math.PI / 4);
    let q = edge;
    for (let i = 0; i < 40; i++) q = settleCube(q, 1 / 30);
    const rest = nearestCubeRest(q);
    const deg = (quatAngleBetween(q, rest) * 180) / Math.PI;
    assert.ok(deg < 1, `still ${deg} deg from a face rest`);
    assert.ok((quatAngleBetween(q, edge) * 180) / Math.PI > 20);
  });

  it("sits at half-height on a face, not an edge", () => {
    const face = quatId();
    const edge = quatAxisAngle(1, 0, 0, Math.PI / 4);
    const along = 0.3;
    const up = 0.26;
    const faceY = cubeHalfHeight(face, along, up);
    const edgeY = cubeHalfHeight(edge, along, up);
    assert.ok(Math.abs(faceY - up / 2) < 0.002);
    assert.ok(edgeY > faceY + 0.02);
  });
});

describe("GP-004 received heat through punch", () => {
  it("idle cool keeps laser heat", () => {
    const next = coolPairHeat(0, 0.8, 1 / 60, 0.35);
    assert.ok(next.limb > 0.79);
  });

  it("startPunch riseHeat does not wipe 0.8 down to jabber 0.08", () => {
    const afterIdle = coolPairHeat(0, 0.8, 1 / 60, 0.35).limb;
    const afterPunch = riseHeatValue(afterIdle, 0.08);
    assert.ok(afterPunch >= afterIdle);
    assert.ok(afterPunch > 0.7);
  });
});

describe("heat floor wear", () => {
  it("bills nothing under the floor", () => {
    assert.equal(heatWearRose(0, 0.08, 0.16), 0);
    assert.equal(heatWearRose(0.08, 0.16, 0.16), 0);
  });
  it("bills only the rise above the floor", () => {
    assert.ok(Math.abs(heatWearRose(0.12, 0.2, 0.16) - 0.04) < 1e-9);
  });
});

describe("Hammer dump graze does not skip brick", () => {
  it("bricks a near-floor dump instead of walking", () => {
    assert.equal(
      dumpNeedsBrick({
        flipDur: 0.62,
        flipGetup: true,
        downT: 0,
        getupT: 0,
        y: 0.03,
        vy: 0.02,
      }),
      true,
    );
  });

  it("does not retrigger brick while already down", () => {
    assert.equal(
      dumpNeedsBrick({
        flipDur: 0.62,
        flipGetup: true,
        downT: 0.4,
        getupT: 0,
        y: 0,
        vy: 0,
      }),
      false,
    );
  });
});

describe("GP-002 death token after await", () => {
  it("does not start if stop landed during the delay", async () => {
    let live = 1;
    const play = 1;
    await Promise.resolve();
    live = 2;
    let started = 0;
    if (stillCurrent(play, live)) started += 1;
    assert.equal(started, 0);
  });
});

describe("loot marks", () => {
  it("labels arms, legs, and chests with one letter", () => {
    assert.equal(lootMark("arm", "left"), "A");
    assert.equal(lootMark("arm", "right"), "A");
    assert.equal(lootMark("leg", "left"), "L");
    assert.equal(lootMark("leg", "right"), "L");
    assert.equal(lootMark("torso", "left"), "T");
    assert.equal(lootMark("head", "left"), null);
  });
});

describe("character-right language", () => {
  it("LMB is the left of the back", () => {
    assert.equal(MOUSE_HAND.lmb, "right");
    assert.equal(MOUSE_HAND.rmb, "left");
    assert.equal(HUD_LIMB_LABEL.rightArm, "L-ARM");
    assert.equal(HUD_LIMB_LABEL.leftArm, "R-ARM");
    assert.equal(HUD_LIMB_LABEL.rightLeg, "L-LEG");
    assert.equal(HUD_LIMB_LABEL.leftLeg, "R-LEG");
    assert.equal(lootMark("arm", "left"), "A");
    assert.equal(pieceName("rightArm", "gamma", "laser"), "BUSTER L");
    assert.equal(pieceName("leftArm", "gamma", "laser"), "BUSTER R");
  });
});

describe("arm laser gamma", () => {
  it("names a stored laser as BUSTER", () => {
    assert.equal(pieceName("leftArm", "gamma", "laser"), "BUSTER R");
    assert.equal(pieceName("rightArm", "gamma", "punch"), "JABBER L");
  });
  it("armVerb prefers the stored arm over caste", () => {
    assert.equal(armVerb("gamma", "laser"), "laser");
    assert.equal(armVerb("gamma"), "punch");
    assert.equal(armVerb("delta"), "hammer");
  });
  it("no chest grants laser", () => {
    assert.equal(torsoHasLaser("epsilon"), false);
    assert.equal(torsoHasLaser("delta"), false);
    assert.equal(torsoHasLaser("gamma"), false);
  });
  it("keeps laser range at 15.6", () => {
    assert.equal(LASER.range, 15.6);
  });
  it("Gamma cuts the beam before the arm pops", () => {
    assert.equal(LASER.gammaCut, 0.85);
    assert.ok(LASER.gammaResume < LASER.gammaCut);
  });
  it("eject is a 2s hold then a 2s fuse", () => {
    assert.equal(EJECT.holdSec, 2);
    assert.equal(EJECT.fuseSec, 2);
    assert.equal(EJECT.splashR, 6);
    assert.equal(EJECT.splashDmg, 128);
    assert.equal(EJECT.boomSec, 0.9);
    assert.equal(EJECT.boomR, 6.4);
  });
  it("doubles player buster heat vs Gamma", () => {
    assert.equal(LASER.playerSec, HEAT.headSec * 2);
  });
  it("blocks a beam on a pillar circle", () => {
    const t = rayCircleT(0, 0, 1, 0, 5, 0, 1, 0.1, 16);
    assert.ok(t !== null);
    assert.ok(Math.abs((t as number) - 4) < 1e-6);
  });
  it("does not block a beam that misses the pillar", () => {
    assert.equal(rayCircleT(0, 0, 1, 0, 5, 4, 1, 0.1, 16), null);
  });
});

describe("Beta sword and shield", () => {
  it("names stored sword and shield", () => {
    assert.equal(pieceName("leftArm", "beta", "sword"), "SWORD R");
    assert.equal(pieceName("rightArm", "beta", "shield"), "SHIELD L");
  });
  it("armVerb prefers stored sword/shield over caste punch", () => {
    assert.equal(armVerb("beta", "sword"), "sword");
    assert.equal(armVerb("beta", "shield"), "shield");
    assert.equal(armVerb("beta"), "punch");
  });
  it("keeps shield cone and fat HP, sword extra reach", () => {
    assert.equal(SHIELD.frontDot, 0.25);
    assert.equal(SHIELD.hp, 150); // 127g: halved again from the 121c door.
    assert.equal(SWORD.rangeAdd, 0.72);
  });
  it("facing +Z, attacker along +Z is frontal", () => {
    assert.equal(isFrontal(frontDot(0, 0, 0, 0, 5)), true);
  });
  it("facing +Z, attacker behind is not frontal", () => {
    assert.equal(isFrontal(frontDot(0, 0, 0, 0, -5)), false);
  });
});

describe("Alpha scavenger", () => {
  it("shows up once across the five teaching rosters", () => {
    for (const wave of WAVES) {
      assert.ok(wave.filter((k) => k === "alpha").length <= 1);
    }
    assert.ok(WAVES.some((wave) => wave.includes("alpha")));
  });

  it("fills legs before hunting arms unless no leg is on the floor", () => {
    assert.equal(alphaTakesLoot(true, "arm"), false);
    assert.equal(alphaTakesLoot(true, "leg"), true);
    assert.equal(alphaTakesLoot(false, "arm"), true);
    assert.equal(alphaTakesLoot(true, "arm", false), true);
  });

  it("does not swap a good Alpha leg", () => {
    const src = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(src.includes("if (!allowFilled || kind === \"leg\") return null"), true);
    assert.equal(src.includes("pickSideSocket(\"leg\", loot, swap, p)"), true);
  });

  it("limbs are armor boxes, waist stays a cylinder", () => {
    const src = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(src.includes("const upperMesh = mesh(g.box, p.armor, limbR, 0.4, limbR"), true);
    assert.equal(src.includes("const foreMesh = mesh(g.box, p.armor, limbR * 0.85, 0.36, limbR * 0.85"), true);
    assert.equal(src.includes("const thigh = mesh(g.box, p.armor, thighR, 0.48, thighR"), true);
    assert.equal(src.includes("const shinMesh = mesh(g.box, p.armor, shinR, 0.44, shinR"), true);
    assert.equal(src.includes("const waist = mesh(g.cyl, p.joint"), true);
  });

  it("laser impact is a spherical sprite, not a stretched bubble", () => {
    const src = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(src.includes("makeLaserSizzle"), true);
    assert.equal(src.includes("sizzle.position.copy(_look)"), true);
    assert.equal(src.includes("new THREE.SphereGeometry(0.16"), false);
  });

  it("garage IK handles use two-bone aim and undo keys", () => {
    const src = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(src.includes("aimTwoBoneAt"), true);
    assert.equal(src.includes("pickHandle"), true);
    assert.equal(src.includes("keydown"), true);
    assert.equal(src.includes("this.undo()"), true);
  });

  it("keeps the garage canvas alive after Title", () => {
    const view = readFileSync(new URL("./GameView.tsx", import.meta.url), "utf8");
    assert.equal(view.includes("garageKept"), true);
    assert.equal(view.includes("active={screen === \"garage\"}"), true);
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(garage.includes("this.renderer.dispose()"), false);
  });

  it("effects menu has stage DoF", () => {
    const overlay = readFileSync(new URL("./overlay.tsx", import.meta.url), "utf8");
    assert.equal(overlay.includes("EFFECTS"), true);
    assert.equal(overlay.includes("Focus globe"), true);
    assert.equal(overlay.includes("SMAA"), true);
    assert.equal(overlay.includes(">Ink<"), true);
    assert.equal(overlay.includes("toggleComic"), true);
    assert.equal(overlay.includes("setFocusGlobe"), true);
    assert.equal(overlay.includes("Transition softness"), true);
    assert.equal(overlay.includes('label="Lights"'), false);
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    assert.equal(ps1.includes("FocusGlobePass"), true);
    assert.equal(ps1.includes("SMAAPass"), true);
    const make = ps1.slice(ps1.indexOf("export function makeBloom"));
    assert.equal(make.includes("makeHatchPass"), false);
    assert.ok(make.indexOf("new SMAAPass") < make.indexOf("new FocusGlobePass"));
    assert.ok(make.indexOf("new FocusGlobePass") < make.indexOf("new ScaledBloomPass"));
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("toggleDof"), true);
    assert.equal(engine.includes("toggleSmaa"), true);
    assert.equal(engine.includes("toggleComic"), true);
  });

  it("spawns apply saved lookbooks and garage has mid-chain handles", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("applyLookbookParts"), true);
    assert.equal(engine.includes("loadLocalCached(kind)"), true);
    assert.equal(engine.includes("applyDumpLook"), true);
    assert.equal(engine.includes("applyDumpShotRipple"), true);
    assert.equal(engine.includes("dumpLegJoints"), false);
    const overlay = readFileSync(new URL("./GarageView.tsx", import.meta.url), "utf8");
    assert.equal(overlay.includes("0.25"), true);
    assert.equal(overlay.includes("playRate"), true);
    assert.equal(overlay.includes("APEX"), true);
    assert.equal(overlay.includes("gotoApex"), true);
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const apex = garage.slice(garage.indexOf("gotoApex"));
    assert.equal(apex.includes('setKind("beta")'), true);
    assert.equal(apex.includes('applyGarageClip(this.rig, "brace", 0.5, "beta")'), true);
    assert.equal(garage.includes("leftKnee"), true);
    assert.equal(garage.includes("leftElbow"), true);
    assert.equal(garage.includes("dragTwist"), true);
    assert.equal(garage.includes("ringDelta"), true);
    assert.equal(garage.includes("togglePin"), true);
    assert.equal(garage.includes("poseHeld"), true);
    assert.equal(garage.includes("setClipT"), true);
    assert.equal(garage.includes("upperLocked"), true);
  });

  it("garage gizmo pick volumes stay raycastable", () => {
    const src = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(src.includes("new THREE.MeshBasicMaterial({ visible: false"), false);
    assert.equal(src.includes("opacity: 0"), true);
    assert.equal(src.includes("_ray.params.Line"), true);
    assert.equal(src.includes("pedestal"), false);
    assert.equal(src.includes("hotRing"), false);
  });
});

describe("molten heat", () => {
  it("goes from dull red to yellow-white", () => {
    const low = moltenLook(0.2);
    assert.ok(low.r > low.g && low.g > low.b);
    assert.ok(low.i < 1.2);
    const hot = moltenLook(1);
    assert.ok(hot.g > 0.85 && hot.b > 0.5);
    assert.ok(hot.i > 3);
  });
});

describe("laser floor clip", () => {
  it("stops a downward beam at the grate", () => {
    const t = clipAboveFloor(0, 1.2, 0, 0, -1, 0, 8, 0.08);
    assert.ok(Math.abs(t - 1.12) < 1e-6);
    assert.equal(clipAboveFloor(0, 1.2, 0, 0, 0.2, 1, 8, 0.08), 8);
  });
});

describe("title brawl combat", () => {
  it("keeps FFA lethal, zeta hammer juggle, flanks, and fills deaths", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("startHammerJuggle"), true);
    assert.equal(engine.includes("titleFill"), true);
    assert.equal(engine.includes("controlEpsilonHeaded"), true);
    assert.equal(engine.includes("usesHammerGoal"), true);
    assert.equal(engine.includes("ringer"), true);
    assert.equal(engine.includes("giveTitleHammers"), true);
    assert.equal(engine.includes("giveTitleJabbers"), true);
    assert.equal(engine.includes("dualHammering"), true);
    assert.equal(engine.includes("u.downT > 0 || u.getupT > 0 || u.flipGetup"), true);
    assert.equal(engine.includes("getupMax >= 1.2"), true);
  });
});

describe("title boot brawl", () => {
  it("holds the loading curtain until prepared, then runs FFA with alpha-brain zeta", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private bootReady = false"), true);
    assert.equal(engine.includes("titleCurtain"), false);
    assert.equal(engine.includes("bootBlack: !this.bootReady"), true);
    assert.equal(engine.includes("look.set(0, 1.05, 0)"), true);
    assert.equal(engine.includes("usesAlphaBrain"), true);
    assert.equal(engine.includes("hitTargets"), true);
    const overlay = readFileSync(new URL("./overlay.tsx", import.meta.url), "utf8");
    assert.equal(overlay.includes("bootBlack"), true);
  });
  it("centers the SEVER mark at native size and doubles title-brawl hits", () => {
    const overlay = readFileSync(new URL("./overlay.tsx", import.meta.url), "utf8");
    const bootStart = overlay.indexOf("s.bootBlack && (");
    const boot = overlay.slice(bootStart, overlay.indexOf('screen === "title"', bootStart));
    assert.equal(boot.includes("/title-sever.png"), true);
    assert.equal(boot.includes("width: 2172"), true);
    assert.equal(boot.includes("height: 1433"), true);
    assert.equal(boot.includes("max-w-none"), true);
    assert.equal(boot.includes("w-full"), false);
    assert.equal(boot.includes("object-cover"), false);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.screen === \"title\" && from !== t) amount *= 2"), true);
  });
});

describe("v0.69.9 title Zeta god-gamer", () => {
  it("never overheats, ejects onto Betas, and bounces as a head", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('if (this.screen === "title" && u === this.player) return 0.82'), true);
    assert.equal(engine.includes("driveTitleGod"), true);
    assert.equal(engine.includes("driveTitleHead"), true);
    assert.equal(engine.includes("titleGodShouldEject"), true);
    assert.equal(engine.includes('u === this.player && this.screen === "playing"'), true);
  });
});

describe("v0.69.10 bind defaults", () => {
  it("saves every rebind as the live default", () => {
    const binds = readFileSync(new URL("./binds.ts", import.meta.url), "utf8");
    assert.equal(binds.includes("DEFAULT_KEY"), true);
    assert.equal(binds.includes("liveDefault = cloneBinds(binds)"), true);
    const input = readFileSync(new URL("./input.ts", import.meta.url), "utf8");
    assert.equal(input.includes("restoreStock"), true);
    assert.equal(input.includes("defaultBinds"), true);
  });
});

describe("caste chest glyphs", () => {
  it("loads the owner sheet as textures", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("glyphCache"), false);
    assert.equal(robot.includes("/glyphs/${kind}.png"), true);
    assert.equal(robot.includes("Times New Roman"), false);
  });
});

describe("forward run lift", () => {
  it("picks the feet up", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const locomotion = readFileSync(new URL("./locomotion.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("applyGroundedLegPose"), true);
    assert.ok(sampleLocomotion("run", 0.7, 0).left.lift > 0.2);
    assert.ok(sampleLocomotion("run", 0.7, 0).left.knee > 0.8);
  });
});

describe("v0.58.4 combat identity", () => {
  it("cuts spawn HP and the Beta door to 90%", () => {
    assert.equal(KINDS.zeta.hp.head, 520);
    assert.equal(KINDS.zeta.hp.torso, 203);
    assert.equal(KINDS.epsilon.hp.head, 300);
    assert.equal(KINDS.epsilon.hp.torso, 223);
    assert.equal(KINDS.gamma.hp.torso, 203);
    assert.equal(KINDS.delta.hp.torso, 338);
    assert.equal(KINDS.beta.hp.torso, 338);
    assert.equal(KINDS.alpha.hp.torso, 223);
    assert.equal(SHIELD.hp, 150); // 127g supersedes the 121c door HP.
  });

  it("swaps Gamma and Epsilon chest width only", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes('kind === "epsilon" ? 0.32 : kind === "gamma" ? 0.28'), true);
  });

  it("keeps the shared all-caste movement multiplier", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes("return sp * 0.75"), true);
  });

  it("lets pit hits land on every other living unit", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const hit = engine.slice(engine.indexOf("private hitTargets"), engine.indexOf("private usesAlphaBrain"));
    assert.equal(hit.includes("this.brawlRoster()"), true);
    assert.equal(hit.includes("this.screen === \"title\""), false);
  });

  it("starts title Zeta on jabbers and still juggles stolen hammers", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("if (attract) this.giveTitleJabbers(this.player)"), true);
    assert.equal(engine.includes("startHammerJuggle"), true);
    assert.equal(engine.includes("private usesHammerGoal"), true);
  });

  it("flies a dump then bricks the player like any other juggle", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("beginDump(t, _fwd, _right, charge, send)"), true);
    assert.equal(engine.includes("p.flipGetup && (p.flipDur ?? 0) > 0"), true);
    assert.equal(engine.includes("u.downT = 0.5"), true);
    assert.equal(engine.includes("r.pelvis.rotation.x = Math.PI * 0.5"), true);
  });

  it("title buster bursts hold 1s or cook to blow, except god Zeta never overheats", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("const cook = !this.titleZeta(e) && Math.random() < 0.25"), true);
    assert.equal(engine.includes("e.beamBurst = cook ? 99"), true);
    assert.equal(engine.includes("this.titleZeta(e) && arm.heat >= 0.8"), true);
  });
});

describe("v0.58.5 feel", () => {
  it("doubles hammer dump and spin hits", () => {
    assert.equal(HAMMER.dmgMul, 2);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("arm.hammer ? HAMMER.dmgMul"), true);
    assert.equal(engine.includes("(isPlayer ? 9 : 5) * HAMMER.dmgMul"), true);
  });

  it("uses the shared air uppercut hop", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("(3.8 + charge * 1.7) * 1.25"), true);
    assert.equal(engine.includes('style === "soar" ? 3.125'), false);
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes('form === "hop") sp *= 0.96'), true);
    const anim = readFileSync(new URL("./anim.ts", import.meta.url), "utf8");
    assert.equal(anim.includes("const hopY = 0.35"), true);
    assert.equal(anim.includes('style === "soar" ? 0.876'), false);
  });

  it("keeps cel code unused and drops the hatch overlay", () => {
    const comic = readFileSync(new URL("./comic.ts", import.meta.url), "utf8");
    assert.equal(comic.includes("HatchShader"), false);
    assert.equal(comic.includes("makeHatchPass"), false);
    assert.equal(comic.includes("inkPhong"), true);
    assert.equal(comic.includes("totalEmissiveRadiance"), false);
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    assert.equal(ps1.includes("makeHatchPass"), false);
    assert.equal(ps1.includes("inkPhong"), false);
  });
});

describe("v0.58.6 hybrid look", () => {
  it("cels robots and leaves the pit on plain Phong", () => {
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    const phong = ps1.slice(ps1.indexOf("export function phong"), ps1.indexOf("export function cel"));
    const cel = ps1.slice(ps1.indexOf("export function cel"), ps1.indexOf("export function industrialMaterial"));
    assert.equal(phong.includes("inkPhong"), false);
    assert.equal(phong.includes("posterPhong"), false);
    assert.equal(phong.includes("return basePhong(color, extras)"), true);
    assert.equal(cel.includes("inkPhong(basePhong"), false);
    assert.equal(cel.includes("return basePhong(color, extras)"), true);
    assert.equal(ps1.includes("return phong(color, settings[finish])"), true);
    assert.equal(ps1.includes("export const lambert = phong"), true);
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes('from "./ps1"'), true);
    assert.equal(robot.includes("castePlate, cel"), true);
    assert.equal(robot.includes("lambert("), false);
    const arena = readFileSync(new URL("./arena.ts", import.meta.url), "utf8");
    assert.equal(arena.includes("industrialMaterial"), true);
    assert.equal(arena.includes("cel("), false);
  });
});

describe("v0.58.8 reflections and divine hammer", () => {
  it("pixelates pit reflections instead of stepping wall fill", () => {
    const comic = readFileSync(new URL("./comic.ts", import.meta.url), "utf8");
    assert.equal(comic.includes("posterPhong"), true);
    assert.equal(comic.includes("mix(diff, chroma * q, 0.35)"), false);
    assert.equal(comic.includes("floor( reflectVec * 8.0"), true);
    assert.equal(comic.includes("directSpecular"), true);
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    assert.equal(ps1.includes("c.width = 32"), true);
    assert.equal(ps1.includes("NearestFilter"), true);
    const ink = comic.slice(comic.indexOf("export function inkPhong"), comic.indexOf("export function posterPhong"));
    assert.equal(ink.includes("float bands = 4.0"), true);
  });

  it("maps half spin speed to ~92% hammer glow", () => {
    const combat = readFileSync(new URL("./combat.ts", import.meta.url), "utf8");
    assert.equal(combat.includes("u <= 0.5 ? 0.92"), true);
    assert.equal(combat.includes("HEAT.armSec"), true);
    assert.equal(combat.includes("HAMMER_GLOW_SEC = 2"), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("hammerShowHeat(h, spinning, windup, dumping)"), true);
    assert.equal(engine.includes("paintHeat(r.groups[id], h, glow || ejecting, ejecting ? 3 : 1)"), true);
  });
});

describe("v0.58.9 leftover waist", () => {
  it("hides waist ring and bearing when chestless or rolling", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('o.userData.part === "waistBearing"'), true);
    assert.equal(engine.includes("this.hideWaist(u, flop || roll || !u.limbs.torso.attached)"), true);
    assert.match(engine, /this\.hideHipBalls\(p, true\);\s+this\.hideWaist\(p, true\);/);
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes('bearing.userData.role = "waist"'), true);
    assert.equal(robot.includes('bearing.userData.part = "waistBearing"'), true);
  });
});

describe("v0.59.0 pit Phong, Delta dump, cold wind", () => {
  it("leaves the pit on unwrapped Phong", () => {
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    const phong = ps1.slice(ps1.indexOf("export function phong"), ps1.indexOf("export function cel"));
    assert.equal(phong.includes("posterPhong"), false);
    assert.equal(phong.includes("inkPhong"), false);
    assert.equal(phong.includes("return basePhong(color, extras)"), true);
    assert.equal(ps1.includes("c.width = 32"), true);
    assert.equal(ps1.includes("NearestFilter"), true);
    const cel = ps1.slice(ps1.indexOf("export function cel"), ps1.indexOf("export function industrialMaterial"));
    assert.equal(cel.includes("inkPhong(basePhong"), false);
    assert.equal(cel.includes("return basePhong(color, extras)"), true);
  });

  it("Delta winds hammers and dumps in the last half-second, 1 then 2", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("startDeltaWind"), true);
    assert.equal(engine.includes("deltaDumpOpen"), true);
    assert.equal(engine.includes("lastSecond(arm.heat, HEAT.armSec, 0.5)"), true);
    assert.equal(engine.includes("u.left.kind === \"heavy\" && u.left.t < 0.4"), true);
    assert.equal(engine.includes("if (u.kind === \"delta\" && this.deltaHasHammer(u))"), true);
    assert.equal(engine.includes("if (this.hammerCommit(u)) return;"), true);
  });

  it("Delta commit is hyper-armored and wiggles", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("const armored = this.windArmor(t)"), true);
    assert.equal(engine.includes("if (!planted && !chip && !armored)"), true);
    assert.equal(engine.includes("if (u.ringer > 0 && this.windArmor(u))"), true);
    // Wind movement and retained armor are exercised by delta-garage-v06978c.test.mjs.
  });
});

describe("v0.59.1 charged dump", () => {
  it("triples dump damage after 2s of wind", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("hammerDumpMul(arm.windup)"), true);
    assert.equal(engine.includes("HAMMER.dmgMul * (heavy ? hammerDumpMul"), true);
    const combat = readFileSync(new URL("./combat.ts", import.meta.url), "utf8");
    assert.equal(combat.includes("hammerDumpMul"), true);
    assert.equal(combat.includes("HAMMER_GLOW_SEC ? 3 : 1"), true);
  });
});

describe("v0.60.0 ram, Alpha, headless", () => {
  it("rams skull to skull in move direction with a tight cone", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private ramContact"), true);
    assert.equal(engine.includes("private ramAim"), true);
    assert.equal(engine.includes("if (a.ramT > 0 || b.ramT > 0) continue"), true);
    assert.equal(engine.includes("p.yaw = e.yaw"), true);
    assert.equal(engine.includes("this.camWhipT = 0.28"), true);
  });

  it("Alpha kits dual jabbers and dumps at 2s then 3s", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private kitAlpha"), true);
    assert.equal(engine.includes('u.limbs.leftArm.arm = "punch"'), true);
    assert.equal(engine.includes("startAlphaWind"), true);
    assert.equal(engine.includes("alphaDumpAt"), true);
    assert.equal(engine.includes("HAMMER_GLOW_SEC + 1"), true);
    assert.equal(engine.includes("return this.titleZeta(u)"), true);
    assert.equal(engine.includes("return u.kind === \"alpha\" || this.titleZeta(u)"), false);
  });

  it("headless brains wander, cap heat, and freeze Beta", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private controlHeadless"), true);
    assert.equal(engine.includes("private headlessSpam"), true);
    assert.equal(engine.includes("u.headlessT < 3 ? 0.9 : null"), true);
    assert.equal(engine.includes("e.yaw = e.headlessYaw"), true);
  });
});

describe("v0.61.0 cel off, jabber, pats", () => {
  it("drops character cel and doubles player buster damage", () => {
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    const cel = ps1.slice(ps1.indexOf("export function cel"), ps1.indexOf("export function industrialMaterial"));
    assert.equal(cel.includes("inkPhong"), false);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("isHero(from.kind) ? LASER.playerDmg : LASER.enemyDmg"), true);
    assert.equal(engine.includes("if (!isHero(u.kind) && u.limbs.head.attached) return"), true);
  });

  it("cocks the jabber on hold and plants Beta from the lookbook", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.startPress(arm)"), true);
    assert.equal(engine.includes("private applyShieldPlant"), true);
    assert.equal(engine.includes("private controlAlphaPats"), true);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
    assert.equal(engine.includes("if (lunge.lunging)"), true);
  });
});

describe("v0.61.1 step behavior", () => {
  it("is superseded by v0.66.0 longer authored fighting footwork", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("locomotionRadiansPerMeter(u.skate)"), true);
    assert.equal(engine.includes("1 - Math.exp(-accel * dt)"), true);
    const locomotion = readFileSync(new URL("./locomotion.ts", import.meta.url), "utf8");
    assert.ok(sampleLocomotion("walk", 0.1, 0).left.contact > 0);
    assert.ok(sampleLocomotion("walk", 0.6, 0).right.contact > 0);
  });
});

describe("v0.61.2 rounder gait", () => {
  it("lifts the swing foot on a faster cadence", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const locomotion = readFileSync(new URL("./locomotion.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("applyGroundedLegPose"), true);
    assert.ok(sampleLocomotion("run", 0.7, 0).left.lift > sampleLocomotion("walk", 0.7, 0).left.lift);
    assert.equal(locomotion.includes("locomotionRadiansPerMeter"), true);
  });
});

describe("v0.61.3 grenade jab", () => {
  it("cocks high, lunges twice as far, and stretches the jab", () => {
    const motor = readFileSync(new URL("./motor.ts", import.meta.url), "utf8");
    assert.equal(motor.includes("jabDist: 0.92"), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("addHangingPose(lead, side"), true);
    assert.equal(engine.includes("twist: 0.16"), true);
  });
});

describe("v0.62.0 run, idle, limp", () => {
  it("doubles run cadence, crawl, limp, and opens APEX on Zeta idle", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes('form === "hop") sp *= 0.96'), true);
    assert.equal(move.includes('form === "crawl") sp *= 0.44'), true);
    assert.equal(engine.includes("locomotionRadiansPerMeter(u.skate)"), true);
    assert.equal(engine.includes("private applyIdleLook"), true);
    assert.equal(engine.includes("5.2 : 4.6"), true);
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const apex = garage.slice(garage.indexOf("gotoApex"));
    assert.equal(apex.includes('applyGarageClip(this.rig, "brace", 0.5, "beta")'), true);
  });
});

describe("v0.62.1 zeta idle bake", () => {
  it("writes any caste lookbook and prefers Zeta idle shots", () => {
    const plugin = readFileSync(new URL("../../scripts/lookbook-plugin.mjs", import.meta.url), "utf8");
    assert.equal(plugin.includes('src/game/lookbook/${kind}.json'), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('from "./lookbook/zeta.json"'), true);
    assert.equal(engine.includes("local.length ? local : baked"), true);
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(garage.includes("void saveProject(this.book)"), true);
  });
});

describe("v0.62.2 idle breathe", () => {
  it("adds a tiny stand breathe after the idle pose", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private applyIdleBreathe"), true);
    assert.equal(engine.includes("s * 0.012"), true);
    assert.equal(engine.includes("this.applyIdleBreathe(u, still)"), true);
  });
});

describe("v0.63.0 combat spine", () => {
  it("plants the walk, holds a whiff, feints the dump, and hits harder", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("1 - Math.exp(-accel * dt)"), true);
    assert.equal(engine.includes("!arm.landed && t > activeEnd"), true);
    assert.equal(engine.includes("this.feintWind(arm)"), true);
    const motor = readFileSync(new URL("./motor.ts", import.meta.url), "utf8");
    assert.equal(motor.includes("jab: 2 * TICK"), true);
    assert.equal(motor.includes("heavy: 12 * TICK"), true);
  });
});

describe("v0.63.1 gait speed", () => {
  it("preserves sprint ratio after v0.66.0 doubles the shared base", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes("return sp * 0.75"), true);
    assert.equal(engine.includes("sprint ? 1.85 : 1"), true);
  });
});

describe("v0.64.0 jab hook and gait", () => {
  it("halves the jab lunge, doubles damage, hooks, and splits walk from run", () => {
    const motor = readFileSync(new URL("./motor.ts", import.meta.url), "utf8");
    assert.equal(motor.includes("jabDist: 0.92"), true);
    assert.equal(motor.includes("hookDist: 0.45"), true);
    assert.equal(motor.includes("jab: 2 * TICK"), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("punch ? 24"), true);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
    assert.equal(engine.includes("sampleLocomotion"), true);
  });
});

describe("v0.66.0 authored locomotion boundary", () => {
  it("uses semantic gait poses and exposes directional workbench evidence", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const rig = readFileSync(new URL("./rig.ts", import.meta.url), "utf8");
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const clips = readFileSync(new URL("./garageClips.ts", import.meta.url), "utf8");
    const overlay = readFileSync(new URL("./GarageView.tsx", import.meta.url), "utf8");
    assert.equal(engine.includes("blendLocomotionToIdle"), true);
    assert.equal(rig.includes("applyGroundedLegPose"), true);
    assert.equal(clips.includes('"strafeL"'), true);
    assert.equal(clips.includes('"pivotR"'), true);
    assert.equal(garage.includes("rebuildGhosts"), true);
    assert.equal(garage.includes("contactMarkers"), true);
    assert.equal(overlay.includes("ANATOMICAL L / +Z FORWARD / R"), true);
    assert.equal(overlay.includes("ACTION OVERRIDE"), true);
  });
});

describe("v0.64.1 camera-free hitstop", () => {
  it("keeps look and follow running while fighters freeze", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private followCamera"), true);
    const present = engine.slice(engine.indexOf("private present(dt: number)"));
    assert.equal(present.includes("this.cameraPlacement"), true);
    assert.equal(engine.includes("if (this.freeze > 0) {\n      this.freeze = Math.max(0, this.freeze - dt);"), false);
  });
});

describe("v0.69.11 pair hitstop", () => {
  it("freezes only the attacker and defender", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private pairStop"), true);
    assert.equal(engine.includes("tickPairStops"), true);
    assert.equal(engine.includes("if (this.freeze > 0) {\n      this.freeze = Math.max(0, this.freeze - dt);"), false);
    assert.equal(engine.includes("this.pairStop?.(from, t, heavy ? 12 / 60 : 2 / 60)"), true);
  });
});

describe("v0.69.12 headed caste AI", () => {
  it("drops the one-attacker token and default orbit", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("controlEpsilonHeaded"), true);
    assert.equal(engine.includes("controlDeltaHeaded"), true);
    assert.equal(engine.includes("controlGammaHeaded"), true);
    assert.equal(engine.includes("controlAlphaHeaded"), true);
    assert.equal(engine.includes("orbitS * 1.22"), false);
    assert.equal(engine.includes("if (this.anyArm(o)) return false;"), false);
    assert.equal(engine.includes("driveTitleGod"), true);
    assert.equal(engine.includes("private controlHeadless"), true);
    assert.equal(engine.includes("if (u.limbs.head.attached) return 0.9"), true);
  });
});

describe("v0.69.14 owner cover cards", () => {
  it("ships 1200x630 og and 1200x264 x-banner", () => {
    const og = readFileSync(new URL("../../public/og.jpg", import.meta.url));
    const ban = readFileSync(new URL("../../public/x-banner.jpg", import.meta.url));
    assert.ok(og.length > 1000);
    assert.ok(ban.length > 500);
  });
});

describe("v0.69.23 restored v0.9.2 jabbers", () => {
  it("mashes and chains instead of locking a slap knockdown", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private slapBusy"), false);
    assert.equal(engine.includes("this.slapBusy(u)"), false);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
    assert.equal(engine.includes("if (arm.kind !== \"idle\" && !this.armRecovering(arm)) return"), true);
    assert.equal(engine.includes("other.t = -0.12"), true);
  });
});

describe("v0.65.1 torso waist handles", () => {
  it("adds a torso move ball and waist twist ring", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(garage.includes('userData.move = "torso"'), true);
    assert.equal(garage.includes('"torso"'), true);
    assert.equal(garage.includes("this.dragMove"), true);
    const clips = readFileSync(new URL("./garageClips.ts", import.meta.url), "utf8");
    assert.equal(clips.includes("mixPos"), true);
  });
});

describe("v0.65.2 75% walk", () => {
  it("keeps the 0.75 walk base after Codex doubled it", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes("return sp * 0.75"), true);
    assert.equal(move.includes("return sp * 1.5"), false);
    assert.equal(move.includes("return sp * 0.42"), false);
    assert.equal(move.includes('form === "stand") sp *= 1.1'), false);
  });
});

describe("v0.67.0 0.58.5 motor on Codex anims", () => {
  it("keeps authored gait and restores ice-slide mash jabs", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("blendLocomotionToIdle"), true);
    assert.equal(engine.includes("1 - Math.exp(-accel * dt)"), true);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
    const move = engine.slice(engine.indexOf("private moveSpeed"), engine.indexOf("private chestY"));
    assert.equal(move.includes("return sp * 0.75"), true);
    assert.equal(move.includes('form === "hop") sp *= 0.96'), true);
    assert.equal(move.includes('form === "crawl") sp *= 0.44'), true);
  });
});

describe("v0.65.0 click jab", () => {
  it("fires a single lunge pose from APEX jabR", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const apex = garage.slice(garage.indexOf("gotoApex"));
    assert.equal(apex.includes('applyGarageClip(this.rig, "brace", 0.5, "beta")'), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
    assert.equal(engine.includes("private applyJabLook"), true);
  });
});

describe("v0.67.1 jab queue", () => {
  it("is dropped for the restored 0.58.5 mash jab", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private punchBuf"), false);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
  });
});

describe("v0.67.2 faster punch", () => {
  it("is dropped; jab duration is the 0.58.5 cock-snap", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("return d * 0.75"), false);
    assert.equal(engine.includes("arm.cool = chained ? 0.08 : 0.36"), true);
  });
});

describe("jab strike compatibility", () => {
  it("uses the restored v0.9.2 cock-snap without the retired lookbook jab override", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(/applyJabberLimbs\(/.test(engine), true);
    assert.equal(/applySlapPose\(u\.rig,\s*side/.test(engine), false);
    assert.ok(engine.indexOf("this.poseSlap(u)") > engine.indexOf("this.applyIdleBreathe(u, still)"));
    assert.equal(engine.includes("this.applyJabLook(u)"), false);
  });
});

describe("v0.68.0 shoulder jab and Alpha hunt", () => {
  it("aims player jabs from the shoulder through the reticle", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private shoulderWorld"), true);
    assert.equal(engine.includes("this.punchAim(p, _fwd, _limb)"), true);
    assert.equal(engine.includes("this.punchAim(attacker, _fwd, _limb)"), true);
  });

  it("spawns Alpha on jabbers and hunts dual busters first", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('dressArmVerb(u.rig.leftFore, pal, -1, "punch")'), true);
    assert.equal(engine.includes("if (lasers === 2) return 50"), true);
    assert.equal(engine.includes("if (lasers === 1 && hammers === 1) return 40"), true);
    assert.equal(engine.includes("if (hammers === 2) return 30"), true);
    assert.equal(engine.includes("return this.dualBuster(e)"), true);
    assert.equal(engine.includes("private controlAlphaHold"), true);
  });
});

describe("v0.68.1 headless Alpha and dump juggle", () => {
  it("keeps Alpha's hunt brain when headless and lets them cook off", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("if (e.kind !== \"alpha\")"), true);
    assert.equal(engine.includes("if (this.isHeadless(e)) return true"), false);
    assert.equal(engine.includes("return this.otherEnemies(e) <= 1"), true);
    assert.equal(engine.includes("if (u.kind === \"delta\" || u.kind === \"gamma\") return 0.9"), true);
  });

  it("runs the dump-flip on the player", () => {
    const motion = readFileSync(new URL("./motion.ts", import.meta.url), "utf8");
    assert.equal(motion.includes("!!u.flipGetup && !isHero(u.kind)"), false);
    const math = readFileSync(new URL("./auditMath.ts", import.meta.url), "utf8");
    assert.equal(math.includes("!u.flipGetup || u.hero"), false);
  });
});

describe("v0.68.2 dump iframes and divine dim", () => {
  it("lets hammer dumps loft through iframes", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("t.iframes > 0 && !heavy"), true);
    assert.equal(engine.includes("isLoft(charge) || from.left.hammer"), true);
  });

  it("halves divine hammer emissive", () => {
    const paint = readFileSync(new URL("./heatPaint.ts", import.meta.url), "utf8");
    assert.equal(paint.includes("(0.85 + glow.i * 1.2) * 0.25"), true);
  });
});

describe("v0.68.3 title orbit camera", () => {
  it("orbits the pit from high up and looks at the center", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.arena.radius * 0.76"), true);
    assert.equal(engine.includes("look.set(0, 1.05, 0)"), true);
    assert.equal(engine.includes("this.camYaw += dt * 0.32"), true);
  });
});

describe("v0.68.4 free title camera", () => {
  it("orbits without lerp, dip, collision, or hitstop grab", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private driveTitleCamera"), true);
    assert.equal(engine.includes("if (this.screen === \"title\") {\n      this.driveTitleCamera(dt);"), true);
  });
});

describe("v0.68.5 title Zeta beam", () => {
  it("aims title busters at laser targets instead of the camera", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('isHero(u.kind) && this.screen === "playing"'), true);
  });
});

describe("v0.68.6 Beta brace shield", () => {
  it("uses the authored APEX door instead of a 15 degree arm roll", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('mesh.rotation.z += side === "right" ? 0.26 : -0.26'), false);
  });
});

describe("v0.68.7 APEX Beta brace", () => {
  it("opens APEX on Beta brace with the lookbook door", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const apex = garage.slice(garage.indexOf("gotoApex"));
    assert.equal(apex.includes('this.setKind("beta")'), true);
    assert.equal(apex.includes('this.clip = "brace"'), true);
    const clips = readFileSync(new URL("./garageClips.ts", import.meta.url), "utf8");
    assert.equal(clips.includes("applyLookbookHold(rig.leftArm, rig.leftFore, hold)"), true);
  });
});

describe("v0.68.11 baked Beta brace", () => {
  it("bakes the APEX door and left shoulder into Beta", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("SHIELD_BRACE"), true);
    assert.equal(robot.includes("SHOULDER_L_BRACE"), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('from "./lookbook/beta.json"'), false);
  });
});

describe("v0.68.12 rest shield", () => {
  it("centers the default door on the wrist, level and flat", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("y: -0.42"), true);
    assert.equal(robot.includes("rx: Math.PI / 2"), true);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('new Set(["shield", "shoulderL"])'), true);
    assert.equal(engine.includes("this.applyShieldDoor(u, brace)"), true);
  });
});

describe("v0.69.3 loading bar", () => {
  it("puts a thin bar on the HTML splash and the title curtain", () => {
    const root = readFileSync(new URL("../routes/__root.tsx", import.meta.url), "utf8");
    assert.equal(root.includes('id="sever-boot"'), true);
    assert.equal(root.includes("sever-boot-fill"), true);
    const view = readFileSync(new URL("./GameView.tsx", import.meta.url), "utf8");
    assert.equal(view.includes("sever-boot-out"), true);
    assert.equal(view.includes("document.getElementById(\"sever-boot\")?.remove()"), false);
    assert.equal(view.includes("start + (100 - start)"), false);
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    assert.equal(css.includes("sever-boot-fill 18s"), false);
    assert.equal(css.includes("width: 88%"), false);
    assert.equal(css.includes("width: 70%"), false);
  });
});

describe("v0.69.4 Beta furnace", () => {
  it("puts three emissive stripes on Beta's back panel", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes('stripe.userData.part = "furnace"'), true);
    assert.equal(robot.includes("0xff4a12"), true);
    assert.equal(robot.includes("[0.135, 0.08, 0.025]"), true);
  });
});
describe("v0.68.8 APEX pan", () => {
  it("right-drags the view on screen axes and left-drags still orbit", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(garage.includes('if (e.button === 2)'), true);
    assert.equal(garage.includes('this.camDrag = "pan"'), true);
    assert.equal(garage.includes("this.pan.addScaledVector(_camUp, dy * s)"), true);
    assert.equal(garage.includes("this.orbit.theta -= dx * 0.008"), true);
  });
});

describe("v0.68.10 APEX grey", () => {
  it("defaults the viewer background to perfect grey", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    assert.equal(garage.includes('bgHex = "#808080"'), true);
    assert.equal(garage.includes('return "#808080"'), true);
  });
});

describe("v0.69.21 loot stay put and knockdown floor", () => {
  it("stamps debris xz and will not walk a severed leg", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private pinDebris(d: Debris)"), true);
    assert.equal(engine.includes("fromStamp ? stampX"), true);
    assert.equal(engine.includes("if (u.limbs.leftLeg.attached) applyWalkLegPose"), true);
    assert.equal(engine.includes("if (u.limbs.rightLeg.attached) applyWalkLegPose"), true);
  });

  it("lifts knockdown poses off the floor", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private plantDowned(u: Unit)"), true);
    assert.equal(engine.includes("this.plantDowned(u)"), true);
    assert.equal(engine.includes("r.pelvis.position.y = 0.58"), true);
  });
});

describe("v0.69.25 hammer dim and strike impact lights", () => {
  it("pops a strike light and a long-throw green beam tip", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.popStrike(_limb)"), true);
    assert.equal(engine.includes("this.tickImpactFlashes(dt)"), true);
    assert.equal(engine.includes("this.popBolt(_look)"), true);
    assert.equal(engine.includes("claimBank(bolt.x, bolt.y, bolt.z, 0.12, 1, 0.22"), true);
    assert.equal(engine.includes("intensity: 18"), true);
    assert.equal(engine.includes("range: 7.5"), true);
  });
});

describe("v0.69.26 Gamma wobble and ram view assist", () => {
  it("wanders combat Gamma aim around chest and skips title Zeta", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("if (!this.titleZeta(e))"), true);
    assert.equal(engine.includes("0.26 * amp * (Math.sin(t * e.laserWobF1 * pace"), true);
    assert.equal(engine.includes("0.18 * amp * Math.sin(t * e.laserWobF1 * 0.85 * pace"), true);
  });

  it("steers the head ram toward enemies in the camera cone", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("setForward(this.camYaw ?? 0, _fwd)"), true);
    assert.equal(engine.includes("const cone = hijack ? 0.22 : 0.42"), true);
    assert.equal(engine.includes("if (!p.ramHit) this.steerRam(p, dt)"), true);
  });
});

describe("v0.69.160d teaching waves", () => {
  it("introduces one additional caste per wave for the first five waves", () => {
    assert.deepEqual(WAVES, [
      ["epsilon"],
      ["epsilon", "delta"],
      ["epsilon", "delta", "gamma"],
      ["epsilon", "delta", "gamma", "beta"],
      ["epsilon", "delta", "gamma", "beta", "alpha"],
    ]);
  });
});

describe("v0.69.58g player loot, air dump, shield sweep", () => {
  it("drops player arms and legs as loot on combat severs", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('const dropLoot = id === "leftArm" || id === "rightArm" || id === "leftLeg" || id === "rightLeg"'), true);
    assert.equal(engine.includes('!isHero(t.kind) && (id === "leftArm"'), false);
    assert.equal(engine.includes("overheatLimb"), true);
    assert.equal(engine.includes("loot: null"), true);
  });
  it("makes every dump the air uppercut", () => {
    const anim = readFileSync(new URL("./anim.ts", import.meta.url), "utf8");
    assert.equal(anim.includes('if (kind === "alpha") return "ground"'), false);
    assert.equal(anim.includes('return "high" as const'), true);
  });
  it("does not start a shield sweep from the attack button", () => {
    assert.ok(GUARD.shoveDur >= 1);
    assert.ok(GUARD.shoveRange >= 3);
    assert.ok(GUARD.sweepDot < 0);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.startShieldSweep(u)"), false);
    assert.equal(engine.includes("arm.planted = down"), true);
    assert.equal(engine.includes("private livingInSweep"), true);
  });
});

describe("v0.69.59g Alpha hunt and half enemy bolts", () => {
  it("fires both busters, hangs back until one enemy remains, and tracks the player", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.holdGammaLaserArm(e, e.left, \"leftArm\", on)"), true);
    assert.equal(engine.includes("this.holdGammaLaserArm(e, e.right, \"rightArm\", on)"), true);
    assert.equal(engine.includes("if (this.unitHasLaser(e) && !this.dualBuster(e))"), false);
    assert.equal(engine.includes("private controlAlphaHold"), true);
    assert.equal(engine.includes("this.headlessSpam(e);"), true);
    assert.equal(engine.includes("e.laserAimX += (tx - e.laserAimX) * k;"), true);
    assert.equal(engine.includes("k * 0.18"), false);
  });
});

describe("v0.69.60g eject boom", () => {
  it("doubles splash damage and spawns a bright additive sphere", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(EJECT.splashDmg, 128);
    assert.equal(engine.includes("this.spawnEjectBoom(h.x, h.z)"), true);
    assert.equal(engine.includes("blending: THREE.AdditiveBlending"), true);
    assert.equal(engine.includes("private tickEjectBooms"), true);
  });
});

describe("v0.69.61g piston punch", () => {
  it("holds a jabber as a heating machine-gun that hit-stops on connect", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(PISTON.sec, 0.14);
    assert.equal(PISTON.dmg, 11);
    assert.ok(PISTON.stop > PISTON.sec);
    assert.equal(engine.includes("arm.piston = true"), true);
    assert.equal(engine.includes("private tickPiston"), true);
    assert.equal(engine.includes("this.resolvePistonHit"), true);
    assert.equal(engine.includes("this.popStrike(_hit)"), true);
    assert.equal(engine.includes("if (victim) this.jabLock(victim, PISTON.stop)"), true);
    assert.equal(engine.includes("arm.kind === \"wind\" || (arm.piston && arm.kind === \"punch\")"), true);
    assert.equal(engine.includes("if (u.hitStop > 0 && !u.left.piston && !u.right.piston) return;"), true);
    assert.equal(engine.includes("if (isPlayer && isHero(u.kind) && this.screen === \"playing\" && verb === \"punch\" && arm.kind === \"punch\" && !this.armIsSword(u, arm))"), true);
  });
});

describe("v0.69.55g original chassis restore", () => {
  it("puts back the v0.69.50g box armor build", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("function prismGeo("), false);
    assert.equal(robot.includes("const upperMesh = mesh(g.box, p.armor, limbR, 0.4, limbR"), true);
    assert.equal(robot.includes('kind === "beta" ? 0.78'), true);
    assert.equal(robot.includes("visor, headS * 0.7, 0.04, 0.06"), true);
  });
});

describe("v0.69.54g Armored Core caste dressing", () => {
  it("is superseded by the original chassis restore", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("mesh(g.stalk, p.dark"), false);
  });
});

describe("v0.69.53g high-poly sloped plates", () => {
  it("is superseded by the original chassis restore", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("function prismGeo("), false);
  });
});

describe("v0.69.52g Gundam caste dressing", () => {
  it("is superseded by the original chassis restore", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("mesh(g.vfin"), false);
  });
});

describe("v0.69.51g sleek tapered chassis", () => {
  it("is superseded by the original chassis restore", () => {
    const robot = readFileSync(new URL("./robot.ts", import.meta.url), "utf8");
    assert.equal(robot.includes("tapFine: new THREE.CylinderGeometry"), false);
    assert.equal(robot.includes('kind === "beta" ? 0.78'), true);
  });
});

describe("v0.69.50g graft pose cache", () => {
  it("refuses restore/blend when the rig tree identity changes", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const pose = readFileSync(new URL("./poseBlend.ts", import.meta.url), "utf8");
    assert.equal(pose.includes("export function poseBonesMatch"), true);
    assert.equal(engine.includes("poseBonesMatch(u.poseBones, refreshPoseBones(u.rig.root, u.poseBones))"), true);
    assert.equal(engine.includes("p.poseReady = false"), true);
  });
});

describe("v0.69.49g player hang and wider stance", () => {
  it("uses the enemy idle hang and a wider player stance", () => {
    const walking = readFileSync(new URL("./walking.ts", import.meta.url), "utf8");
    assert.equal(walking.includes("const arm = () => enemyArmCarriage()"), true);
    assert.equal(walking.includes("player ? 0.08 : 0.02"), true);
    assert.equal(walking.includes("foreForward: right ? 1.86 : 1.72"), false);
  });
});

describe("v0.69.48g imported Codex buster and stability", () => {
  it("keeps nominal cadence with extra jitter, wider spread, and half damage", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const tuning = readFileSync(new URL("./tuning.ts", import.meta.url), "utf8");
    const skate = readFileSync(new URL("./skate.ts", import.meta.url), "utf8");
    assert.equal(tuning.includes("bpm: 864"), true);
    assert.equal(tuning.includes("playerDmg: 25"), true);
    assert.equal(tuning.includes("enemyDmg: 3.125"), true);
    assert.equal(tuning.includes("boltSpeed: 112"), true);
    assert.equal(tuning.includes("boltLen: 1.84"), true);
    assert.equal(tuning.includes("spread: 0.072"), true);
    assert.equal(tuning.includes("intervalJitter: 0.20"), true);
    assert.equal(engine.includes("arm.boltQueued = true"), true);
    assert.equal(engine.includes("this.spawnBolt(u, arm, id)"), true);
    assert.equal(engine.includes("if (arm.armed) noteVerb(\"laser\")"), true);
    assert.equal(engine.includes("this.tickHusks(dt)"), true);
    assert.equal(engine.includes("glow.localToWorld(out.set(0, -0.5, 0))"), true);
    assert.equal(engine.includes("? _look.set(0, 1.3, 0)"), true);
    assert.equal(engine.includes("live >= 7"), false);
    assert.equal(skate.includes("LIGHT_BANK_CAP = 64"), true);
  });
});

describe("v0.69.34g original DoF and wave-mode Mastermind", () => {
  it("Start watches Mastermind beside waves and keeps Stage DoF on", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const start = engine.slice(engine.indexOf("startRun()"), engine.indexOf("startTest()"));
    assert.equal(start.includes("this.mastermind.start(this.camYaw, this.arena.radius)"), false);
    assert.equal(start.includes("this.bossMode = true"), false);
    assert.equal(engine.includes("this.dofPass.enabled = this.dofOn && this.screen !== \"garage\";"), true);
    assert.equal(engine.includes("this.screen !== \"garage\" && !this.bossMode"), false);
    assert.equal(engine.includes("this.screen !== \"garage\" && !this.mastermind?.active"), false);
    assert.equal(engine.includes("if (this.mastermind?.active && this.screen === \"playing\")"), true);
  });
});

describe("v0.69.35g closer chase cam and Mastermind DoF", () => {
  it("keeps Mastermind on his own depth layer", () => {
    const mind = readFileSync(new URL("./mastermind.ts", import.meta.url), "utf8");
    assert.equal(mind.includes("o.layers.set(1)"), true);
  });
});

// .36g flat focus/composite assertions superseded by focusGlobe tests and GPU probe.

describe("v0.69.37g lower chase camera", () => {
  it("is superseded by the 0.69.15 chase restore in v0.69.43g", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("private camLookY = 1.52"), true);
  });
});

describe("v0.69.38g 10-point DoF", () => {
  it("keeps 0-10 effect sliders focused on the player", () => {
    const overlay = readFileSync(new URL("./overlay.tsx", import.meta.url), "utf8");
    const store = readFileSync(new URL("./store.ts", import.meta.url), "utf8");
    assert.equal(overlay.includes("max={10}"), true);
    // ARIA progress percentages are not effect-slider ranges.
    const effects = overlay.slice(overlay.indexOf("function EffectsPanel"),overlay.indexOf("function PauseMenu"));
    assert.match(effects, /max=\{10\}/);
    assert.doesNotMatch(effects, /\smax=\{100\}/);
    assert.equal(store.includes("if (n > 10) return fallback"), true);
  });
});

describe("v0.69.42g Mastermind buried rise and spawn on load", () => {
  it("buries the sit-up start and starts Mastermind when the pit loads", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const mind = readFileSync(new URL("./mastermind.ts", import.meta.url), "utf8");
    const boot = engine.slice(engine.indexOf("private bootPlay"), engine.indexOf("pause()"));
    assert.equal(mind.includes("bury: 27"), true);
    assert.equal(mind.includes("(1-p.rise)*MASTERMIND.bury"), true);
    assert.equal(mind.includes("(1-p.rise)*15"), false);
    assert.equal(engine.includes("this.mastermind ??= new Mastermind(this.scene);"), true);
    assert.equal(engine.includes("this.mastermind.start(this.camYaw, this.arena.radius);"), true);
    assert.equal(boot.includes("this.mastermind?.stop()"), true);
    assert.equal(engine.includes("if (this.wave === MASTERMIND_GLOW_WAVE)"), true);
    assert.equal(engine.includes("!this.bossMode && this.wave >= MASTERMIND_GLOW_WAVE"), true);
  });
});

describe("v0.69.43g 0.69.15 chase camera and folded Mastermind start", () => {
  it("starts Mastermind more folded", () => {
    const mind = readFileSync(new URL("./mastermind.ts", import.meta.url), "utf8");
    assert.equal(mind.includes("Euler(.75,0,0)"), true);
    assert.equal(mind.includes("(1-p.rise)*.55"), true);
    assert.equal(mind.includes("-.85*(1-p.rise)"), true);
  });
});

describe("v0.69.47g slower Mastermind sit-up", () => {
  it("stands for 8 seconds", () => {
    const mind = readFileSync(new URL("./mastermind.ts", import.meta.url), "utf8");
    assert.equal(mind.includes("rise: 8"), true);
    assert.equal(mind.includes("rise: 4,"), false);
  });
});

describe("v0.69.46g Mastermind head stays lowered longer", () => {
  it("unbows the head only after half the sit-up", () => {
    const mind = readFileSync(new URL("./mastermind.ts", import.meta.url), "utf8");
    assert.equal(mind.includes("smooth((rise - 0.5) / 0.5)"), true);
    assert.equal(mind.includes("smooth(p.rise/.8)"), false);
  });
});

describe("v0.69.45g restore 0.69.34g chase, keep current DoF", () => {
  it("uses 0.69.34g chase distances and follow lerp", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const look = readFileSync(new URL("./cameraLook.ts", import.meta.url), "utf8");
    assert.equal(engine.includes(": 3.2 + (settings.impact ? this.camKick * 0.35 : 0)"), true);
    assert.equal(engine.includes("? 2.9"), true);
    assert.equal(engine.includes("? 2.7"), true);
    assert.equal(engine.includes("1 - Math.exp(-5 * dt)"), true);
    assert.equal(engine.includes("this.camFollow.lerp(_desired, k)"), true);
    assert.equal(engine.includes(": 3.35)"), false);
    assert.equal(look.includes("DEFAULT_VIEW_PITCH = -0.10"), true);
  });
  it("keeps current DoF wiring", () => {
    const ps1 = readFileSync(new URL("./ps1.ts", import.meta.url), "utf8");
    assert.equal(ps1.includes("FocusGlobePass"), true);
  });
});

describe("v0.69.62g Mastermind from wave 11, not Test", () => {
  it("hides him on Start and Test, starts the horizon cue at wave 10, keeps title and Boss", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const start = engine.slice(engine.indexOf("startRun()"), engine.indexOf("startTest()"));
    const test = engine.slice(engine.indexOf("startTest()"), engine.indexOf("startBoss()"));
    const boss = engine.slice(engine.indexOf("startBoss()"), engine.indexOf("openGarage()"));
    const boot = engine.slice(engine.indexOf("private bootPlay"), engine.indexOf("pause()"));
    const wave = engine.slice(engine.indexOf("private nextWave"), engine.indexOf("private clearEnemies"));
    const title = engine.slice(engine.indexOf("toTitle()"), engine.indexOf("\n  dispose()"));
    assert.equal(boot.includes("this.mastermind?.stop()"), true);
    assert.equal(start.includes("this.mastermind.start"), false);
    assert.equal(test.includes("this.mastermind.start"), false);
    assert.equal(test.includes("this.mastermind.stop"), false);
    assert.equal(boss.includes("this.mastermind.start(this.camYaw, this.arena.radius)"), true);
    assert.equal(title.includes("this.mastermind.start(this.camYaw, this.arena.radius)"), true);
    assert.equal(wave.includes("if (this.wave === MASTERMIND_GLOW_WAVE)"), true);
    assert.equal(wave.includes("this.mastermind.start(this.camYaw, this.arena.radius)"), true);
    assert.equal(engine.includes("if (!this.mastermind?.active)"), false);
  });
});

describe("v0.69.63g pending mentions pack", () => {
  it("snaps Test spawn to the Start/Boss facing", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const test = engine.slice(engine.indexOf("startTest()"), engine.indexOf("startBoss()"));
    assert.equal(test.includes("this.camYaw = 0.4"), true);
    assert.equal(test.includes("this.camFollowReady = false"), true);
  });
  it("keeps the title orbit moving only forward", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const reset = engine.slice(engine.indexOf("private resetPlayer"), engine.indexOf("private giveTitleJabbers"));
    const title = engine.slice(engine.indexOf("toTitle()"), engine.indexOf("\n  dispose()"));
    assert.equal(reset.includes("this.camYaw = attract ? 2.55 : 0.4"), false);
    assert.equal(reset.includes("if (!attract) this.camYaw = 0.4"), true);
    assert.equal(title.includes("this.camYaw = 2.55"), false);
    assert.equal(engine.includes("this.camYaw += dt * 0.32"), true);
    assert.equal(engine.includes('if (this.screen === "title") {\n      this.camWhipT = 0;'), true);
  });
  it("doubles pancake speed, triples headless Beta backs, and loosens Gamma aim", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes('if (form === "flop") sp *= 1.28'), true);
    assert.equal(engine.includes('if (form === "flop") sp *= 0.64'), false);
    assert.equal(engine.includes("amount *= 3"), true);
    assert.equal(engine.includes('t.kind === "beta"'), true);
    assert.equal(engine.includes('!t.limbs.head.attached'), true);
    // 139g preserves body-target amplitude and deliberately widens head-only aim.
    assert.equal(engine.includes("const amp = onlyHead ? 7.5 : 4"), true);
  });
  it("plays a looping got-hit flinch on jabber-locked enemies", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const playing = engine.slice(engine.indexOf("this.tickGammaAim(dt);"), engine.indexOf("this.tickLaser(dt);"));
    assert.equal(playing.includes("this.animateUnit(this.player, dt, false)"), true);
    assert.equal(playing.includes("if (!this.froze(e)) this.animateUnit(e, dt, false)"), false);
    assert.equal(playing.includes("this.animateUnit(e, dt, false)"), true);
    assert.equal(engine.includes("const lock = (u.stunLock || 0) > 0 && !this.reducedMotion;"), true);
    assert.equal(engine.includes("Math.sin(clock * 28 + u.id)"), true);
    assert.equal(engine.includes("const locked = u.hitStop > 0 && !ownJab;"), true);
    assert.equal(engine.includes("if (e.alive && this.airborne(e)) this.coastAir(e, dt);"), true);
  });
});

describe("v0.69.64g heat, aim, shield, Alpha scrap, spread", () => {
  it("doubles limb fill times and halves jab/kick heat", () => {
    assert.equal(HEAT.armSec, 8);
    assert.equal(HEAT.sprintSec, 8);
    assert.equal(HEAT.headSec, 4.3);
    assert.equal(LASER.playerSec, HEAT.headSec * 2);
    assert.equal(LASER.spread, 0.072);
    const tuning = readFileSync(new URL("./tuning.ts", import.meta.url), "utf8");
    assert.equal(tuning.includes("jabberHeat: 0.04"), true);
    assert.equal(tuning.includes("kickHeat: 0.025"), true);
    assert.equal(tuning.includes("jabberHeat: 0.08"), false);
  });
  it("aims player busters from the muzzle through the crosshair", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const spawn = engine.slice(engine.indexOf("private spawnBolt"), engine.indexOf("private placeBoltMesh"));
    const cannon = engine.slice(engine.indexOf("private cannonAimDir"), engine.indexOf("private cameraAim"));
    // .65c actual camera/target/cover behavior is covered by shield-aim.test.mjs.
    assert.equal(spawn.includes("this.busterAimPoint(u, _hit, _look)"), true);
    assert.equal(spawn.includes("this.barrelDir(u, id, _aimDir)"), true);
    assert.equal(cannon.includes("this.reticleWorld(_look)"), false);
    assert.equal(cannon.includes("this.cameraAim(_aimFrom, out)"), true);
  });
  it("sweeps the shield from the garage hold, dump-hits once, and refuses spam", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const combat = readFileSync(new URL("./combat.ts", import.meta.url), "utf8");
    assert.equal(combat.includes("export function hammerDumpHit"), true);
    assert.equal(engine.includes("const dmg = hammerDumpHit(playerHit)"), true);
    assert.equal(engine.includes("private poseShieldSweep"), true);
    // The level sweep preserves the neutral forearm instead of rolling it.
    assert.equal(engine.includes("mesh.quaternion.premultiply(_rollQ)"), true);
    assert.equal(engine.includes("forward: -0.55 + across * 0.22"), false);
    assert.equal(engine.includes("if (p.shoveT > 0 || this.wantPlayerShove(p))"), false);
    assert.equal(engine.includes("if (p.shoveT > 0)"), true);
    assert.equal(engine.includes("this.tryPlayerAttack()"), true);
  });
  it("scraps enemies with no torso so a ghost Alpha cannot hold the wave", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("if (t.limbs.torso.attached || t.limbs.head.attached) return false"), false);
    assert.equal(engine.includes("if (t.limbs.torso.attached && !lost) return false"), true);
    assert.equal(engine.includes("Math.hypot(t.x, t.z) > this.arena.radius + 8"), true);
  });
});

describe("v0.69.73g shield is a brace", () => {
  it("holds to plant, matches Beta's brace, and shoves the attacker without a dump", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(engine.includes("this.startShieldSweep(u)"), false);
    assert.equal(engine.includes("arm.planted = down"), true);
    assert.equal(engine.includes("p.brace = this.shieldPlanted(p)"), true);
    assert.equal(engine.includes("r.torso.rotation.x = KIND_STATS.beta.hunch + 0.16"), true);
    assert.equal(engine.includes('const wall = (u.brace && !blockMarch) || (u.kind === "beta" && u.shoveT > 0);'), true);
    assert.equal(engine.includes("const left = roll < 0.5;"), true);
    const beta = engine.slice(engine.indexOf("private controlBeta"), engine.indexOf("private otherEnemies"));
    assert.equal(beta.includes("shoveT ="), false);
    const at = engine.indexOf("const shieldHit = this.shieldUp");
    const hit = engine.slice(at, engine.indexOf("setForward(from.yaw, _fwd);", at));
    assert.equal(hit.includes("hammerDumpHit"), false);
    assert.equal(hit.includes("from.vy = Math.max(from.vy, GUARD.shoveVy)"), true);
    assert.equal(hit.includes("!chip"), true);
  });
});

describe("v0.69.74g garage model, upright door, dump preview", () => {
  it("loads the newer lookbook and stands the shield up", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const clips = readFileSync(new URL("./garageClips.ts", import.meta.url), "utf8");
    assert.equal(garage.includes("file ?? local"), false);
    assert.equal(garage.includes("preferLookbook(local, file)"), true);
    assert.equal(garage.includes("preferLookbook(shown, file)"), true);
    assert.equal(garage.includes("this.restoreJoints()"), true);
    assert.equal(engine.includes("bakedLookbook(kind)"), true);
    assert.equal(engine.includes("standShieldTower(o, root)"), true);
    assert.equal(clips.includes("applyAirTuck(rig, uppercutSpin(t) / UPPERCUT_YAW"), true);
    const overlayAt = garage.indexOf("private applyPoseOverlay");
    const overlay = garage.slice(overlayAt, garage.indexOf("clipT01()", overlayAt));
    assert.equal(overlay.includes("applyDumpApexGuide"), false);
    assert.equal(overlay.includes('this.clip === "idle"'), true);
  });
});

describe("v0.69.75g dump snapshot ripples the uppercut", () => {
  it("eases a whole-body dump key and ignores leg-only shots", () => {
    const garage = readFileSync(new URL("./garage.ts", import.meta.url), "utf8");
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const clips = readFileSync(new URL("./garageClips.ts", import.meta.url), "utf8");
    const save = garage.slice(garage.indexOf("saveShot()"), garage.indexOf("deleteShot("));
    assert.equal(save.includes("Idle stand is authored"), true);
    assert.equal(save.includes("dumpLegJoints"), false);
    assert.equal(save.includes("this.poseHeld = true"), true);
    const overlayAt = garage.indexOf("private applyPoseOverlay");
    const overlay = garage.slice(overlayAt, garage.indexOf("clipT01()", overlayAt + 40));
    assert.equal(overlay.includes("applyDumpShotRipple"), true);
    assert.equal(overlay.includes('this.clip === "idle" || this.clip === "dump"'), false);
    const look = engine.slice(engine.indexOf("private applyDumpLook"), engine.indexOf("private idleShots"));
    assert.equal(look.includes("applyDumpShotRipple"), true);
    assert.equal(look.includes("applyDumpApexGuide"), false);
    const tuckAt = engine.indexOf("applyAirTuck(r,");
    assert.ok(engine.indexOf("this.applyDumpLook(u)", tuckAt) > tuckAt);
    assert.equal(clips.includes("export function applyDumpShotRipple"), true);
    assert.equal(clips.includes("export function dumpShotIsBody"), true);
  });
});

describe("v0.69.77g headed Delta uses the player's hammer", () => {
  it("holds one hammer while walking and shares the forced dump threshold with headless Deltas", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const headed = engine.slice(engine.indexOf("private controlDeltaHeaded"), engine.indexOf("private controlGammaHeaded"));
    assert.equal(headed.includes("this.driveArm("), true);
    assert.equal(headed.includes("this.deltaHammerDown("), true);
    assert.equal(headed.includes("startDeltaWind"), false);
    assert.equal(engine.includes('e.kind === "delta" && this.isHeadless(e) ? 2.1'), true);
    assert.equal(engine.includes('u.kind === "delta" && this.isHeadless(u)) u.aiLock'), true);
    assert.equal(engine.includes("const deltaHammer = u.kind === \"delta\" && arm.hammer;"), true);
    assert.equal(engine.includes("lastSecond(arm.heat, HEAT.armSec, 0.5)"), true);
    const feint = engine.slice(engine.indexOf("if (arm.kind === \"wind\")"), engine.indexOf("this.releaseWind(u, arm);"));
    assert.equal(feint.includes('u.kind === "delta" && !this.isHeadless(u)'), true);
  });
});

describe("v0.69.76g one shield on Beta spawn", () => {
  it("rolls a single door, left or right", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const kit = engine.slice(engine.indexOf("private kitBeta"), engine.indexOf("private kitAlpha"));
    assert.equal(kit.includes("const left = roll < 0.5;"), true);
    assert.equal(kit.includes("const right = !left;"), true);
    assert.equal(kit.includes("roll >= 0.8"), false);
    assert.equal(kit.includes("both"), false);
  });
});

describe("v0.69.80g boss eye beams", () => {
  it("fires only in Boss mode and leaves two doors on the floor", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const boss = engine.slice(engine.indexOf("startBoss()"), engine.indexOf("openGarage()"));
    assert.equal(boss.includes("this.spawnBossDoors()"), true);
    assert.equal(boss.includes('arm: "shield"'), true);
    const tick = engine.slice(engine.indexOf("private tickBossBeams"), engine.indexOf("private hurtBossBeam"));
    assert.equal(tick.includes("!this.bossMode"), true);
    // Collision, timing and damage are exercised through the live methods in mastermind-beam-v06982c.test.mjs.
    assert.equal(engine.includes("this.tickBossBeams(dt)"), true);
    const wave = engine.slice(engine.indexOf("private nextWave"), engine.indexOf("private clearEnemies"));
    assert.equal(wave.includes("spawnBossDoors"), false);
    assert.equal(wave.includes("tickBossBeams"), false);
  });
});

describe("v0.69.79g legless Beta dies", () => {
  it("kills an enemy Beta once both legs are gone", () => {
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const kill = engine.slice(engine.indexOf("private killLeglessBeta"), engine.indexOf("private arms("));
    assert.equal(kill.includes('t.kind !== "beta"'), true);
    assert.equal(kill.includes("this.legs(t) > 0"), true);
    assert.equal(kill.includes("this.killUnit("), true);
    const sever = engine.slice(engine.indexOf("SEVERED"), engine.indexOf("private severTorso"));
    assert.equal(sever.includes("this.killLeglessBeta("), true);
  });
});

describe("v0.69.87g sprint, enemy hammers, and boss warmup", () => {
  it("retains sprint and Delta/Alpha bonuses alongside the 119c enemy hammer multiplier", () => {
    assert.equal(HAMMER.dmgMul, 2);
    assert.equal(HAMMER.enemyMul, 1.5);
    assert.equal(HAMMER.enemyDamageMul, 2);
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const tuning = readFileSync(new URL("./tuning.ts", import.meta.url), "utf8");
    assert.equal(tuning.includes("walkSpeedMul: 1.25"), true);
    assert.equal(engine.includes("sprint ? 1.85 : 1"), true);
    assert.equal(engine.includes("sprint && this.legs(e) === 2 ? 1.85 : 1"), true);
    assert.equal(engine.includes("rush ? 1.48 : 1"), true);
    assert.equal(engine.includes("panic ? 1.48 : 0.92"), true);
    const mul = engine.slice(engine.indexOf("private enemyHammerMul"), engine.indexOf("private resolveSpinHit"));
    assert.equal(mul.includes("isPlayer || !hammer"), true);
    assert.equal(mul.includes('u.kind !== "delta" && u.kind !== "alpha"'), true);
    assert.equal(mul.includes("return HAMMER.enemyDamageMul * (dump ? HAMMER.enemyMul * HAMMER.enemyDumpMul : HAMMER.enemyMul)"), true);
    assert.equal(engine.includes("this.enemyHammerMul(attacker, arm.hammer, isPlayer, heavy)"), true);
    assert.equal(engine.includes("this.enemyHammerMul(attacker, hammer, isPlayer)"), true);
    const boot = engine.slice(engine.indexOf("this.renderer.compile"), engine.indexOf("this.renderer.setAnimationLoop"));
    assert.equal(boot.includes("this.bossPass.configure(this.mastermind.group)"), true);
    assert.equal(boot.includes("this.renderScene()"), true);
    const wave = engine.slice(engine.indexOf("private nextWave"), engine.indexOf("private clearEnemies"));
    assert.equal(wave.includes("this.mastermind.start(this.camYaw, this.arena.radius)"), true);
    assert.equal(wave.includes("new Mastermind"), true);
  });
});

describe("v0.69.88g default inputs", () => {
  it("moves look speed to Inputs and restores the new factory", () => {
    const overlay = readFileSync(new URL("./overlay.tsx", import.meta.url), "utf8");
    const camera = readFileSync(new URL("./cameraSettings.ts", import.meta.url), "utf8");
    const engine = readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    assert.equal(overlay.includes("Restore defaults"), true);
    assert.equal(overlay.includes("Original keys"), false);
    assert.equal(overlay.includes("LOOK_CONTROLS"), true);
    assert.equal(camera.includes("Mouse look speed"), true);
    assert.equal(camera.includes("Controller look speed"), true);
    assert.equal(camera.includes('key:"lookSpeed"'), false);
    assert.equal(engine.includes("sample.rateX * this.stickScale"), true);
    assert.equal(engine.includes("this.stickScale = this.cameraSettings.stickLook"), true);
  });
});
