import type { BossPhase } from "./bossEncounter.ts";
import { slapCurve } from "./bossSlapMotion.ts";

/** Heavy impact travels through chest, neck, then the free arm.
 * Simulation time owns it, so hitstop/pause freeze every channel together. */
export const BOSS_REACTION_SECONDS=1.45;
export function bossArmReaction(age:number) {
  if(age<0||age>=BOSS_REACTION_SECONDS)return {chest:0,head:0,arm:0};
  return {
    chest:slapCurve(age,[0,.115,.25,.45,.71,1.12,1.45],[0,1,.91,.55,-.14,.045,0]),
    head:slapCurve(age,[0,.065,.205,.35,.57,.84,1.45],[0,.09,1,.90,.36,-.12,0]),
    arm:slapCurve(age,[0,.10,.27,.62,1.02,1.45],[0,.08,1,.38,-.06,0]),
  };
}


/** The sever recoil is a flinch, not another hit. Loose recovery carries
 * separately-phrased hips, neck and surviving arm, not synchronized rocking. */
export function bossArmLossPose(phase:BossPhase,time:number,elapsed:number,loose:number) {
  const snapped=phase==="stagger"?slapCurve(time,[0,.15,.38,.83,1.32,1.8],[0,1,.78,.32,.10,0]):0;
  const sway=loose*(.67*Math.sin(elapsed*2.55+.34)+.33*Math.sin(elapsed*4.21+1.14));
  const drift=loose*Math.sin(elapsed*1.73-.71);
  return {back:2.8*snapped+.45*loose,sway:.46*sway,chestUp:.29*snapped+.02*drift,
    weave:.065*drift,lean:.10*sway,chinUp:.23*snapped+.10*loose+.038*drift,
    armRoll:.13*sway,armPitch:.081*drift};
}
