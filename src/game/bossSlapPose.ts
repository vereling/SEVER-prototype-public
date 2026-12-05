import type { BossPhase } from "./bossEncounter.ts";
import { slapCurve } from "./bossSlapMotion.ts";

const smooth=(x:number)=>{const u=Math.max(0,Math.min(1,x));return u*u*u*(10+u*(-15+6*u));};

/** Seconds measured from engagement. Long high hold; weight leads the fist. */
export function bossSlapPose(phase:BossPhase,time:number,u:number,beat:{wind:number;lock:number;slam:number}) {
  const wind=beat.wind, prep=wind+beat.lock, contact=prep+beat.slam;
  const high=1.82, late=wind-.54, fall=prep+beat.slam*.56;
  const stroke=phase==="wind"?time:phase==="lock"?wind+time:phase==="slam"?prep+time:contact;
  const approaching=phase==="wind"||phase==="lock"||phase==="slam";
  const attack=approaching||phase==="exposed"||phase==="withdraw";
  const approach=approaching?slapCurve(stroke,[0,.72,high,late,wind,prep,fall,contact],
    [0,.01,.07,.20,.32,.67,.96,1]):phase==="withdraw"?1-smooth((u-.30)/.70):attack?1:0;
  // Lift at the hips before the torso folds over the board. Retreat uses
  // the same extension curve in reverse rather than dropping between poses.
  const stand=approaching?slapCurve(stroke,[0,.72,high,late,wind,prep,fall,contact],
    [0,.01,.20,.41,.72,.97,1,1]):approach;
  const coil=slapCurve(stroke,[0,.70,high,late,wind,prep,fall,contact],[0,.50,1,.99,.96,.68,.12,0]);
  const gather=phase==="wind"?slapCurve(stroke,[0,.51,1.05,1.6],[0,1,.27,0]):0;
  const settle=phase==="exposed"?slapCurve(time,[0,.11,.28,.52,.90],[0,1,.32,.10,0]):0;
  // Weight hits in two channels: a shoulder-led coil, then a short
  // downward follow-through while the hand is already pinned to the mark.
  const torque=approaching?slapCurve(stroke,[0,.32,.80,high,late,wind,prep,fall,contact],
    [0,.12,1,.36,.28,.12,0,0,0]):0;
  const impact=phase==="exposed"?slapCurve(time,[0,.09,.19,.34,.57,.84],[0,.88,1,-.16,.08,0]):0;
  const gaze=approaching?slapCurve(stroke,[0,.72,high,late,wind,prep,contact],[0,.19,.29,.38,.61,.90,.96]):
    phase==="exposed"?.96:phase==="withdraw"?.96*(1-smooth(u)):0;
  return { wind,prep,contact,high,late,fall,stroke,attack,approaching,approach,stand,coil,gather,settle,torque,impact,gaze };
}
