export type BossImpactKind = "slam" | "ignition";
export const BOSS_IMPACT_RATE = 48000;
const TAU = 2 * Math.PI;
const exp = Math.exp;
const attack = (t: number, dt: number) => Math.min(1, t / dt);
const decay = (t: number, dt: number) => exp(-Math.max(0, t) / dt);

/** Authored mono foley rendered during audio prep, not in a combat frame. Each
 * event gets one short buffer and one spatial lease, not a burst of node allocations. */
export function renderBossImpact(kind: BossImpactKind) {
  const floor = kind === "slam";
  const duration = floor ? .74 : .41;
  const out = new Float32Array(Math.round(duration * BOSS_IMPACT_RATE));
  const pole = (hz: number) => 1 - exp(-TAU * hz / BOSS_IMPACT_RATE);
  const lowPole = pole(floor ? 155 : 260), middlePole = pole(floor ? 1450 : 2850), highPole = pole(6500);
  let seed = floor ? 0x54a2eb59 : 0x416d197e;
  let low = 0, middle = 0, high = 0, phase = 0, sparkPhase = 0, peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / BOSS_IMPACT_RATE;
    // Shared noise split into pressure, surface tear, and attack bands.
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const noise = (seed >>> 0) / 2147483648 - 1;
    low += lowPole * (noise - low);
    middle += middlePole * (noise - middle);
    high += highPole * (noise - high);
    const crack = high - middle;
    const rip = middle - low;
    phase += TAU / BOSS_IMPACT_RATE * (floor ? 48 + 70 * decay(t,.044) : 49 + 89 * decay(t,.031));
    let dry: number;
    if (floor) {
      // Separated contact crack, falling mass, and floor/structural resonance.
      const contact = (2.1 * crack + 2.4 * rip) * decay(t,.046);
      // The swept harmonics sound like a single massive hit, even on small
      // speakers that cannot reproduce the sub. The plate keeps its own modes.
      const mass = (1.03 * Math.sin(phase) + .83 * Math.sin(phase * 2.03) +
        .47 * Math.sin(phase * 3.12)) * decay(t,.157);
      const plate = (.69 * Math.sin(TAU * 143 * t) + .23 * Math.sin(TAU * 229 * t) + 1.4 * low) * decay(t,.169);
      // A small offset resembles a second piece of chassis ringing after impact.
      const rebound = t - .028;
      const debris = rebound > 0 ? attack(rebound,.005) * decay(rebound,.114) *
        (1.9 * rip + .44 * Math.sin(TAU * 311 * rebound) + .18 * Math.sin(TAU * 587 * rebound)) : 0;
      dry = contact + attack(t,.004) * mass + attack(t,.011) * plate + debris;
    } else {
      // Faster bright snap, then a falling electrical arc with moving sidebands,
      // differentiated from the slam by a much shorter pressure tail.
      const snap = (2.6 * crack + 1.9 * rip) * decay(t,.027);
      const kick = (.63 * Math.sin(phase) + 1.45 * low) * decay(t,.074);
      sparkPhase += TAU / BOSS_IMPACT_RATE * (175 + 840 * decay(t,.038));
      const ion = (.48 * Math.sin(sparkPhase + 1.15 * Math.sin(sparkPhase * 2.34)) +
        .17 * Math.sin(sparkPhase * 2.02) + .85 * rip) * decay(t,.089);
      dry = snap + attack(t,.003) * kick + attack(t,.004) * ion;
    }
    // Soft saturation makes the initial hit feel big without a single tall
    // spike; a zero-ended window prevents the procedural tail from clicking.
    const end = Math.min(1, (out.length - 1 - i) / (BOSS_IMPACT_RATE * .063));
    out[i] = Math.tanh(dry * (floor ? 1.71 : 1.28)) * attack(t,floor ? .0010 : .0013) * end * end;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const scale = (floor ? .90 : .68) / peak;
  for (let i = 0; i < out.length; i++) out[i] *= scale;
  return out;
}
