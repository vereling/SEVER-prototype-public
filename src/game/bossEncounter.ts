import { Vector3, MathUtils } from "three";
import { bossCycle, MASTERMIND_ATTACK_RATE } from "./bossBeam.ts";
import { BOSS_REACTION_SECONDS } from "./bossReaction.ts";
// The arena grate surface, and the closed palm's measured support depth.
export const BOSS_DECK_Y=.035;
export const BOSS_FIST_HEIGHT=BOSS_DECK_Y+.94766546*3.2;
// Keep the shorter overhead hold and the readable lock, impact and grounded
// windows. Rest and withdrawal are tighter to maintain pressure.
export const BOSS_REST_SECONDS=.75;
/** Quiet seated beat before the unchanged anticipation starts. Authored seconds. */
export const BOSS_PRE_ATTACK_HOLD=BOSS_REST_SECONDS;
export const BOSS_FAR_RIM_MARGIN=4.7;
export const BOSS_TELEGRAPH_EXTRA_SECONDS=1;
export const BOSS_SLAP_TIMING={wind:3.83,lock:.375,slam:7/12,exposed:19/3,withdraw:2.15} as const;

/** Boss-only clock and ownership. Rendering never advances this state. */
export const BOSS_FIGHT = { health: 1200, armHealth: 270, swingDamage: 52.5, swing: 2.05,
  swingOpen: .40, swingContact: .62, swingClose: .80, pickup: 6, carry: 9.5, slamRadius: 3.1, fistRadius: 2.55,
  enemyCap: 5, heal: 24, consumeLimit: 20, pickupReach: 5.5, pickupBuffer: 2.2,
  chunkDamage: 300, gammaHeadDamage: 12, armRepair: 135, chunkFeedHeal: 4 } as const;
// The cue starts with the bow/opening. All three beats total twenty seconds.
export const BOSS_CONSUME_TIMING = {open:3.2,feed:BOSS_FIGHT.consumeLimit-3.2-2.6,close:2.6} as const;
export type BossPhase = "reveal" | "rest" | "wind" | "lock" | "slam" | "exposed" | "withdraw"
  | "beam" | "stagger" | "pickup" | "armed" | "reclaim" | "consumeOpen" | "consume" | "consumeClose" | "defeat";
export type BossEvent = "slam" | "break" | "swing" | "reclaim" | "reattach" | "reinforce" | "victory";
export type BossChunk = { side: number; tier: 1|2; position: Vector3 };
export class BossEncounter {
  constructor(readonly chunkCombat=false) {}
  private chunks: BossChunk[] = [];
  phase: BossPhase = "reveal";
  time = 0;
  health: number = BOSS_FIGHT.health;
  arms: number[] = [BOSS_FIGHT.armHealth, BOSS_FIGHT.armHealth];
  detached = -1;
  carried = false;
  retreatClock = 0;
  swingTime = -1;
  swingSpent = false;
  impactTime = -1;
  impactSide = 1;
  carriedOnce = false;
  carryLeft: number = BOSS_FIGHT.carry;
  attack = 0;
  sides = [0];
  targets = [new Vector3(), new Vector3()];
  drop = new Vector3();
  events: BossEvent[] = [];
  private swingRequest = false;
  get nextAttackIsSlap() {
    const attack=this.attack+1;
    return attack%3!==0&&attack%5!==0&&(!this.chunkCombat||this.arms.some(hp=>hp>0));
  }
  private slapSides(attack:number) {
    const preferred=attack%4===0||(this.health<600&&attack%2===0)?[0,1]:[attack%2];
    if(!this.chunkCombat)return preferred;
    const available=preferred.filter(side=>this.arms[side]>0);
    return available.length?available:[0,1].filter(side=>this.arms[side]>0);
  }
  armStage(side:number):0|1|2 {
    return this.arms[side]<=0?2:this.arms[side]<=BOSS_FIGHT.armHealth/2?1:0;
  }
  drainChunks() {
    const chunks=this.chunks;
    this.chunks=[];
    return chunks;
  }
  enter(phase: BossPhase) {
    const retreats=(p:BossPhase)=>p==="stagger"||p==="pickup"||p==="armed";
    if (phase!==this.phase) {
      if (retreats(this.phase) && (retreats(phase)||phase==="reclaim"||phase==="defeat")) this.retreatClock+=this.time;
      else this.retreatClock=0;
    }
    this.phase = phase; this.time = 0;
  }
  get vulnerable() { return this.phase === "exposed" && this.detached < 0; }
  get feeding() { return this.phase === "consume"; }
  get consumeElapsed() {
    return this.phase==="consumeOpen"?this.time:this.phase==="consume"?BOSS_CONSUME_TIMING.open+this.time:
      this.phase==="consumeClose"?BOSS_CONSUME_TIMING.open+BOSS_CONSUME_TIMING.feed+this.time:null;
  }
  get canPickup() { return !this.chunkCombat&&(this.phase==="pickup"||this.phase==="armed"); }
  get striking() { return !this.chunkCombat&&this.phase==="armed"&&this.carried&&this.swingTime>=BOSS_FIGHT.swingOpen&&this.swingTime<=BOSS_FIGHT.swingClose; }
  get reward() { return !this.chunkCombat&&["stagger", "pickup", "armed", "reclaim"].includes(this.phase); }
  get duration() {
    const times: Record<BossPhase, number> = { reveal: 19, rest: BOSS_REST_SECONDS + BOSS_PRE_ATTACK_HOLD, ...BOSS_SLAP_TIMING,
      lock: BOSS_SLAP_TIMING.lock+BOSS_TELEGRAPH_EXTRA_SECONDS*MASTERMIND_ATTACK_RATE,
      beam: bossCycle(), stagger: 1.8, pickup: BOSS_FIGHT.pickup,
      armed: BOSS_FIGHT.carry, reclaim: 3.4, consumeOpen: BOSS_CONSUME_TIMING.open, consume: BOSS_CONSUME_TIMING.feed,
      consumeClose: BOSS_CONSUME_TIMING.close, defeat: 6 };
    return times[this.phase];
  }
  /** Slap curves and lock targets stay in their original authored timeline. */
  get attackClockRate() {
    switch (this.phase) {
      case "rest": return (BOSS_REST_SECONDS + BOSS_PRE_ATTACK_HOLD) / .30;
      case "wind": case "lock": case "slam": case "exposed": case "withdraw":
        return MASTERMIND_ATTACK_RATE;
      default: return 1; // Beam's own durations are already compressed.
    }
  }
  get u() { return MathUtils.clamp(this.time / this.duration, 0, 1); }
  advanceConsume(dt:number) {
    const consume=this.consumeElapsed;
    if(consume!==null){
      // The authored voice stays at playbackRate=1, including slow motion and
      // long frames. Map absolute cue time so a hitch can cross multiple shutters.
      const step=Math.max(0,Number.isFinite(dt)?dt:0);
      if(this.chunkCombat&&this.impactTime>=0){
        this.impactTime+=step;
        if(this.impactTime>=BOSS_REACTION_SECONDS)this.impactTime=-1;
      }
      const elapsed=consume+step;
      const open=BOSS_CONSUME_TIMING.open,close=open+BOSS_CONSUME_TIMING.feed;
      if(elapsed+1e-9>=BOSS_FIGHT.consumeLimit){this.enter("rest");return true;}
      const phase:BossPhase=elapsed<open?"consumeOpen":elapsed<close?"consume":"consumeClose";
      if(this.phase!==phase)this.enter(phase);
      this.time=elapsed-(phase==="consumeOpen"?0:phase==="consume"?open:close);
      return true;
    }
    return false;
  }
  tick(dt: number, player: Vector3, front: Vector3, radius: number, food = 0, carriers = 0) {
    if(this.advanceConsume(dt))return;
    dt = MathUtils.clamp(dt, 0, .1);
    if (dt === 0) return;
    this.time += dt * this.attackClockRate;
    if(this.impactTime>=0){this.impactTime+=dt;if(this.impactTime>=BOSS_REACTION_SECONDS)this.impactTime=-1;}
    if (this.swingTime >= 0) {
      const before = this.swingTime;
      this.swingTime += dt;
      if (before < BOSS_FIGHT.swingContact && this.swingTime >= BOSS_FIGHT.swingContact) this.events.push("swing");
      if (this.swingTime >= BOSS_FIGHT.swing) this.swingTime = -1;
    }
    if (this.phase === "wind" || this.phase === "rest") {
      if(this.phase==="rest"&&this.nextAttackIsSlap)this.sides=this.slapSides(this.attack+1);
      // The standing lunge reaches nearly to the far rim; marked fists stop tracking at lock.
      const along = MathUtils.clamp(player.dot(front), -radius + BOSS_FAR_RIM_MARGIN, radius - 5);
      const right = new Vector3(front.z, 0, -front.x);
      const across = MathUtils.clamp(player.dot(right), -8, 8);
      for (let i = 0; i < 2; i++) {
        const offset = this.sides.length === 2 ? (i === 0 ? 4.2 : -4.2) : 0;
        this.targets[i].copy(front).multiplyScalar(along).addScaledVector(right, MathUtils.clamp(across + offset, i === 0 ? -2 : -10, i === 0 ? 10 : 2));
        if (this.targets[i].length() > radius - 3.5) this.targets[i].setLength(radius - 3.5);
        this.targets[i].y = BOSS_FIST_HEIGHT;
      }
    }
    if (this.phase === "armed") {
      this.carryLeft -= dt;
      // Finish the last committed swing before retrieval; never accept another after expiry.
      if (this.carryLeft <= 0 && this.swingTime < 0) { this.enter("reclaim"); this.events.push("reclaim"); }
      return;
    }
    if (this.time + 1e-9 < this.duration) return;
    // Preserve fractional frames between authored attack beats. Resetting each
    // phase to zero would progressively delay the reference video's contact.
    const overshoot=Math.max(0,this.time-this.duration);
    const elapsedExtra=overshoot/this.attackClockRate;
    const nextSlap=(phase:BossPhase)=>{this.enter(phase);this.time=elapsedExtra*this.attackClockRate;};
    switch (this.phase) {
      case "reveal": this.enter("rest"); break;
      case "rest": {
        this.attack++;
        if (this.attack % 5 === 0) { this.enter("consumeOpen"); this.events.push("reinforce"); }
        else if (this.attack % 3 === 0 || (this.chunkCombat&&!this.arms.some(hp=>hp>0))) nextSlap("beam");
        else { this.sides = this.slapSides(this.attack); nextSlap("wind"); }
        break;
      }
      case "wind": nextSlap("lock"); break;
      case "lock": nextSlap("slam"); break;
      case "slam": nextSlap("exposed"); this.events.push("slam"); break;
      case "exposed": nextSlap("withdraw"); break;
      case "withdraw": case "beam": nextSlap("rest"); break;
      case "consumeClose": nextSlap("rest"); break;
      case "stagger": this.enter("pickup"); break;
      case "pickup": this.enter("reclaim"); this.events.push("reclaim"); break;
      case "reclaim":
        this.arms[this.detached] = BOSS_FIGHT.armHealth;
        this.detached = -1; this.carried = false; this.swingTime = -1; this.enter("rest"); this.events.push("reattach"); break;
      case "consumeOpen": nextSlap("consume"); break;
      case "consume": nextSlap("consumeClose"); break;
      case "defeat": if (!this.swingRequest) { this.swingRequest = true; this.events.push("victory"); } break;
    }
  }
  hitFist(side: number, damage: number) {
    if (!this.vulnerable || !this.sides.includes(side) || !Number.isFinite(damage) || damage <= 0) return false;
    if(this.chunkCombat){
      if(!(this.arms[side]>0))return false;
      const was=this.armStage(side);
      this.arms[side]=Math.max(0,this.arms[side]-damage);
      const next=this.armStage(side);
      // Even a single crushing blow crosses and drops both tiers. Leave the
      // locked hand planted until its current strike finishes; only future
      // attacks are filtered through the live arm roster.
      for(const tier of [1,2] as const)if(was<tier&&next>=tier)
        this.chunks.push({side,tier,position:this.targets[side].clone()});
      return true;
    }
    this.arms[side] = Math.max(0, this.arms[side] - damage);
    if (this.arms[side] === 0) {
      this.detached = side; this.drop.copy(this.targets[side]).setY(0);
      this.drop.y = .9;
      this.carried = false; this.carriedOnce = false; this.carryLeft = BOSS_FIGHT.carry;
      this.swingTime = -1; this.enter("stagger"); this.events.push("break");
    }
    return true;
  }
  pickup(player: Vector3, visiblePoint = this.drop) {
    if (!this.canPickup || this.carried || Math.hypot(player.x-visiblePoint.x,player.z-visiblePoint.z) > BOSS_FIGHT.pickupReach) return false;
    this.carried = true; this.carriedOnce = true; if(this.phase!=="armed")this.enter("armed"); return true;
  }
  dropArm(player: Vector3) {
    if (!this.carried || this.phase === "defeat") return;
    this.carried = false; this.swingTime = -1; this.drop.copy(player); this.drop.y = .9;
  }
  swing() {
    if (this.chunkCombat || this.phase !== "armed" || !this.carried || this.carryLeft <= 0 || this.swingTime >= 0) return false;
    this.swingTime = 0; this.swingSpent = false; return true;
  }
  hitBody(hasContact: boolean, direction = 1) {
    if (!this.striking || this.swingSpent) return false;
    this.swingSpent = true;
    if (!hasContact) return false;
    this.impactTime=0;this.impactSide=direction<0?-1:1;
    this.health = Math.max(0, this.health - BOSS_FIGHT.swingDamage);
    // Finish the visible physical follow-through; defeat disables striking.
    if (this.health === 0) this.enter("defeat");
    return true;
  }
  hitHead(damage:number,direction=1,recoil=true) {
    if(!this.chunkCombat||this.phase==="reveal"||this.phase==="defeat"||
        !Number.isFinite(damage)||damage<=0||this.health<=0)return false;
    if(recoil||this.health<=damage){this.impactTime=0;this.impactSide=direction<0?-1:1;}
    this.health=Math.max(0,this.health-damage);
    if(this.health===0)this.enter("defeat");
    return true;
  }
  deposit() {
    if(!this.feeding)return;
    if(!this.chunkCombat){
      this.health=Math.min(BOSS_FIGHT.health,this.health+BOSS_FIGHT.heal);
      return;
    }
    this.health=Math.min(BOSS_FIGHT.health,this.health+BOSS_FIGHT.chunkFeedHeal);
    // Repair the weaker arm. A stable side order breaks ties.
    const side=this.arms[0]<=this.arms[1]?0:1;
    this.arms[side]=Math.min(BOSS_FIGHT.armHealth,this.arms[side]+BOSS_FIGHT.armRepair);
  }
  drain() { const events = this.events; this.events = []; return events; }
  get hint() {
    const hints: Record<BossPhase, string> = { reveal: "MASTER MIND", rest: "Watch his hands", wind: "OVERHEAD — move clear of the marks",
      lock: "COMMITTED — DODGE", slam: "IMPACT", exposed: "BREAK THE GROUNDED HANDS", withdraw: "He is lifting his hands",
      beam: "EYES — brace or move", stagger: "ARM SEVERED", pickup: "Q / E — take the fallen arm", armed: this.carried ? "LMB / RMB — swing  ·  Q / E — drop" : "Q / E — recover the arm",
      reclaim: "HE WANTS IT BACK", consumeOpen: "THE FURNACE OPENS", consume: "STOP THE CARRIERS — deny his repair", consumeClose: "FURNACE CLOSING", defeat: "MASTERMIND DISMANTLED" };
    if(this.chunkCombat&&this.phase==="exposed")return "BREAK THE HANDS — THROW CHUNKS AT HIS HEAD";
    return hints[this.phase];
  }
}

