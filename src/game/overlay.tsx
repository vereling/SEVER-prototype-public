import { BootBrand, PrototypeCredit } from "./PrototypeCredit";
import { FOCUS_DEFAULTS, FOCUS_LIMITS, type FocusGlobeSettings } from "./focusGlobe.ts";
import { CAMERA_CONTROLS, CAMERA_DEFAULTS, LOOK_CONTROLS, LOOK_SPEED, type CameraSettings } from "./cameraSettings.ts";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Pause, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { input } from "./input";
import { dualSenseEffects } from "./dualsense";
import { useGameStore } from "./store";
import type { GameEngine } from "./engine";
import type { LimbHud, LimbId } from "./types";
import { armVerb, HUD_LIMB_LABEL, HUD_LIMB_ORDER } from "./types";
import { ACTION_ROWS, labelAction, labelBind, padNames, type ActionId } from "./binds";
import { chamferPath, type Chamfer } from "./hudFrame";
import { MASTERMIND_REVISION, VERSION } from "./version";
import { gameAudio } from "./audio";
import { PadMenu, PadMenuLegend } from "./PadMenu";
import { TEST_PRESETS, TEST_SPAWN, maskFromLimbs, testArmSlot, testCanRemove, testPartChoices } from "./testBody";
import { referencePerformance } from "./performanceCapture";
import { LIGHT_SWITCHES } from "./lightToggles";

interface OverlayProps {
  engine: GameEngine | null;
}

export function Overlay({ engine }: OverlayProps) {
  const s = useGameStore();
  const [touch, setTouch] = useState(false);
  const menu = !s.bootBlack && (s.screen === "title" || s.screen === "paused" || s.screen === "dead" || s.screen === "victory");

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;
    setTouch(coarse);
  }, []);

  if (s.screen === "garage") return null;

  return (
    <div className={cn("pointer-events-none absolute inset-0 text-fg", s.screen === "title" ? "z-auto" : "z-10")}>
      <HudChrome engine={engine} touch={touch} />
      {s.bootBlack && (
        <div className="pointer-events-auto absolute inset-0 z-50 overflow-hidden bg-black">
          <BootBrand />
          <div className="sever-boot-track" role="progressbar" aria-label="Game preparation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.bootLoad * 100)}>
            <i className="sever-boot-fill" style={{ width: `${Math.min(0.99, s.bootLoad) * 100}%` }} />
          </div>
          <p className="sever-boot-stage" role="status">{s.bootStage}</p>
        </div>
      )}
      <PadMenu active={menu}>
      {s.screen === "title" && !s.bootBlack && <Title engine={engine} />}
      {s.screen === "paused" && <PauseMenu engine={engine} />}
      {s.screen === "dead" && (
        <EndCard engine={engine} title="PROCESS TERMINATED" extra="Will you dream?" action="Restart"
          onAction={() => engine?.restartCurrentMode()}
          onSecondary={() => engine?.toTitle()} />
      )}
      {s.screen === "victory" && (
        <EndCard
          engine={engine}
          title={s.boss ? "MASTERMIND DISMANTLED" : "The pit is quiet"}
          action={s.boss ? "Fight again" : "Keep fighting"}
          extra={s.boss ? "You broke the machine with its own hands." : "Wave 6 cleared. Enter to keep fighting, or return to title."}
          onAction={() => s.boss && s.wave === 0 ? engine?.restartCurrentMode() : engine?.continueEndless()}
          onSecondary={() => engine?.toTitle()}
        />
      )}
      </PadMenu>
      {s.floaters.map((f) =>
        Number.isFinite(f.x) && Number.isFinite(f.y) ? (
        <div
          key={f.id}
          className={cn(
            "pointer-events-none absolute whitespace-nowrap font-display font-semibold tracking-wider",
            f.kind === "sever" && "text-[11px] tracking-[0.22em] text-accent",
            f.kind === "kill" && "text-sm tracking-[0.2em] text-danger",
            f.kind === "dmg" && "text-xs tabular-nums tracking-wide text-fg",
          )}
          style={{
            left: f.x,
            top: f.y,
            opacity: f.opacity,
            transform: `translate(-50%, -50%) scale(${Number.isFinite(f.scale) ? f.scale : 1})`,
            textShadow: "0 1px 2px rgba(0,0,0,.9), 0 0 14px rgba(0,0,0,.55)",
          }}
        >
          {f.text}
        </div>
        ) : null,
      )}
          {touch && (s.screen === "playing" || s.screen === "paused") && (
            <TouchPad canSwap={s.canSwap} />
          )}
      <VersionMark touch={touch} playing={s.screen === "playing" || s.screen === "paused"} hidden={s.screen === "title"} showTrack={s.screen === "playing"} />
      <FpsMark fps={s.fps} touch={touch} playing={s.screen === "playing" || s.screen === "paused"} />
    </div>
  );
}

const noRunTrack = () => null;

function NowPlaying() {
  const track = useSyncExternalStore(gameAudio.subscribeRunTrack, gameAudio.getRunTrack, noRunTrack);
  if (!track) return null;
  return (
    <p aria-live="polite" className="max-w-[75vw] rounded bg-black/75 px-2 py-1 text-right text-xs text-fg">
      <span className="mr-1.5 text-muted">Now playing:</span>{track}
    </p>
  );
}

function VersionMark({ touch, playing, hidden, showTrack }: { touch: boolean; playing: boolean; hidden?: boolean; showTrack?: boolean }) {
  const raised = touch && playing;
  if (hidden) return null;
  return (
    <div className={cn(
      "pointer-events-none absolute right-4 z-20 flex flex-col items-end gap-1",
      raised ? "bottom-52" : "bottom-3",
    )}>
      {showTrack && <NowPlaying />}
      <p className="font-display text-[10px] tabular-nums tracking-[0.22em] text-faint/70">v{VERSION}</p>
    </div>
  );
}

function FpsMark({ fps, touch, playing }: { fps: number; touch: boolean; playing: boolean }) {
  const raised = touch && playing;
  return (
    <p
      className={cn(
        "pointer-events-none absolute z-20 font-display text-[11px] tabular-nums tracking-[0.18em] text-faint",
        raised ? "left-4 bottom-52" : "left-4 bottom-3",
      )}
    >
      {fps} FPS
    </p>
  );
}

function HudChrome({ engine, touch }: { engine: GameEngine | null; touch: boolean }) {
  const s = useGameStore();
  if (s.screen === "title" || s.screen === "garage" || s.screen === "paused") return null;
  const core = s.playerLimbs?.torso?.attached ? s.playerLimbs.torso : s.playerLimbs?.head;
  if (!core) return null;
  const corePct = core.max > 0 ? Math.max(0, core.hp / core.max) : 0;
  const lifeName = s.playerLimbs?.torso?.attached ? "CHEST" : "HEAD";

  return (
    <>
      <div className="absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
        <div className="border border-accent/60 bg-black/80 px-3 py-2">
          <p className="font-display text-xs tracking-[0.18em] text-muted">
            {s.boss ? "BOSS" : s.test ? "TEST" : `WAVE ${s.wave || "—"}`}
          </p>
          {!s.boss && <p className="mt-1 font-display text-lg font-semibold tabular-nums leading-none">{s.score}</p>}
          {!s.boss && <p className="mt-1 text-xs text-faint">
            {s.kills} kills · {s.severs} severs
          </p>}
        </div>
        <div className="flex flex-col items-center gap-1">
          {s.bossFight && <div className="w-[min(52vw,620px)] border border-red-500/30 bg-black/85 px-4 py-3">
            <div className="mb-2 flex justify-between font-display text-xs tracking-[.3em]"><span>{s.bossFight.chunkMode?"MASTERMIND · HEAD":"MASTERMIND"}</span><span className="shrink-0 tabular-nums tracking-normal">{Math.ceil(s.bossFight.health)} / {s.bossFight.max}</span></div>
            <p className="mb-1 font-display text-[9px] tracking-widest text-white/60">FIGHT REVISION {MASTERMIND_REVISION}</p>
            <div role="progressbar" aria-label={s.bossFight.chunkMode?"Mastermind head health":"Mastermind health"} aria-valuenow={s.bossFight.health} aria-valuemax={s.bossFight.max} className="h-2 bg-white/10"><div className="h-full bg-red-500 transition-[width] duration-200" style={{width:`${s.bossFight.health/s.bossFight.max*100}%`}} /></div>
            <div className="mt-2 flex gap-4">{s.bossFight.arms.map((hp,i)=><div key={i} className="flex-1"><p className="mb-1 text-[9px] tracking-widest text-white/60">{i===0?"LEFT":"RIGHT"} ARM {s.bossFight!.detached===i||hp<=0?" / BROKEN":""}</p><div className="h-1 bg-white/10"><div className="h-full bg-amber-300" style={{width:`${hp/s.bossFight!.armMax*100}%`}} /></div></div>)}</div>
            {s.bossFight.chunkHeld && <p className="mt-2 text-center text-xs text-amber-200">AIM AT HIS HEAD · {[labelAction(input.binds,"leftArm"),labelAction(input.binds,"rightArm")].join(" or ")} TO THROW</p>}
            {s.bossFight.carry!==null && <p className="mt-2 text-center text-xs tabular-nums text-amber-200">STOLEN ARM · {s.bossFight.carry.toFixed(1)}s</p>}
            {s.bossFight.pickup && <div className="mt-2 text-center text-xs text-amber-200">{s.bossFight.pickup.near?<button type="button" className="pointer-events-auto border border-amber-300/60 px-3 py-2 hover:bg-amber-200/15" onClick={()=>engine?.requestBossArmPickup()}>{s.bossFight.pickup.ready?`${s.bossFight!.chunkMode?"PICK UP ARM CHUNK":"TAKE GIANT ARM"} · ${[labelAction(input.binds,"swapLeft"),labelAction(input.binds,"swap")].join(" or ")}`:`ARM SETTLING · TAP OR HOLD ${[labelAction(input.binds,"swapLeft"),labelAction(input.binds,"swap")].join(" or ")}`}</button>:<p className="text-white/70">{s.bossFight.chunkMode?"APPROACH THE ARM CHUNK":"APPROACH ANY PART OF THE FALLEN ARM"} · {[labelAction(input.binds,"swapLeft"),labelAction(input.binds,"swap")].join(" or ")}</p>}</div>}
          </div>}
          {s.message && (
            <p className="font-display text-sm tracking-[0.32em] text-fg drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
              {s.message}
            </p>
          )}
          {s.combo > 1 && !s.message && (
            <p className="font-display text-sm tabular-nums tracking-[0.28em] text-accent drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
              {s.combo}x
            </p>
          )}
          {!s.message && s.combo <= 1 && s.hint && s.screen === "playing" && (
            <p className="text-[11px] tracking-[0.16em] text-muted drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
              {s.hint}
            </p>
          )}
        </div>
        <div className="flex items-start gap-2">
          <div className="border border-accent/60 bg-black/80 px-3 py-2 text-right">
            <p className="text-xs tracking-widest text-muted">{lifeName}</p>
            <p className="font-display text-lg font-semibold tabular-nums leading-none">
              {Math.max(0, Math.round(core.hp))}
            </p>
            <div className="mt-1 h-1 w-20 overflow-hidden bg-surface-2 sm:w-24">
              <div
                className={cn("h-full", corePct < 0.3 ? "bg-danger" : "bg-accent")}
                style={{ width: `${corePct * 100}%` }}
              />
            </div>
          </div>
          {s.screen === "playing" && (
            <button
              type="button"
              className="pointer-events-auto flex size-11 items-center justify-center rounded-md border border-border bg-surface/80"
              onClick={() => engine?.pause()}
              aria-label="Pause"
            >
              <Pause className="size-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      <div className={cn("absolute left-4", touch ? "bottom-44" : "bottom-8")}>
        <div className="relative">
          {s.overheat && s.screen === "playing" && (
            <p className="pointer-events-none absolute bottom-full left-0 z-20 mb-1 whitespace-nowrap font-display text-[44px] font-bold leading-none tracking-[0.12em] text-danger drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              OVERHEATING!
            </p>
          )}
          <LimbBoard title="ZETA" limbs={s.playerLimbs} hot={s.overheatParts} />
        </div>
      </div>
      {s.promptX !== null &&
        s.promptY !== null &&
        Number.isFinite(s.promptX) &&
        Number.isFinite(s.promptY) &&
        s.screen === "playing" && (
        <div
          className="pointer-events-none absolute z-30"
          style={{
            left: s.promptX,
            top: s.promptY,
            transform: "translate(-50%, -120%)",
          }}
        >
          <div className="flex flex-col items-center">
          <span className="flex items-center justify-center rounded-md border border-accent/70 bg-surface/90 px-2 py-1 font-display text-xs font-semibold text-accent shadow-[0_2px_10px_rgba(0,0,0,.55)]">
            LEFT: {labelAction(input.binds, "swapLeft")} · RIGHT: {labelAction(input.binds, "swap")}
          </span>
          {s.promptName && (
            <span className="mt-1 whitespace-nowrap rounded-sm bg-surface/85 px-1.5 py-0.5 font-display text-[10px] font-semibold tracking-wider text-fg/90 shadow-[0_2px_8px_rgba(0,0,0,.5)]">
              {s.promptName}
            </span>
          )}
          </div>
        </div>
      )}
      {s.hasLaser && s.screen === "playing" && (
        <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ top: "41.5%" }}>
          <div className="relative size-5 -translate-y-1/2">
            <span className="absolute top-1/2 left-0 h-px w-1.5 -translate-y-1/2 bg-fg/80" />
            <span className="absolute top-1/2 right-0 h-px w-1.5 -translate-y-1/2 bg-fg/80" />
            <span className="absolute left-1/2 top-0 w-px h-1.5 -translate-x-1/2 bg-fg/80" />
            <span className="absolute left-1/2 bottom-0 w-px h-1.5 -translate-x-1/2 bg-fg/80" />
            <span className="absolute left-1/2 top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
          </div>
        </div>
      )}
    </>
  );
}

function mixRgb(a: number[], b: number[], t: number) {
  const x = Math.min(1, Math.max(0, t));
  return a.map((n, i) => Math.round(n + (b[i] - n) * x));
}

function limbTone(t: number) {
  const x = Math.min(1, Math.max(0, t));
  const teal = [126, 200, 196];
  const yellow = [232, 196, 72];
  const red = [196, 92, 74];
  const rgb = x >= 0.5 ? mixRgb(yellow, teal, (x - 0.5) * 2) : mixRgb(red, yellow, x * 2);
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`;
}

function LimbBoard({
  title,
  limbs,
  hot,
}: {
  title: string;
  limbs: Record<LimbId, LimbHud>;
  hot?: LimbId[];
}) {
  return (
    <div className="rounded-none border border-accent/60 bg-black/85 p-3">
      <p className="mb-2 font-display text-[10px] tracking-[0.22em] text-muted">{title}</p>
      <Schematic limbs={limbs} hot={hot} />
    </div>
  );
}

function Schematic({ limbs, hot }: { limbs: Record<LimbId, LimbHud>; hot?: LimbId[] }) {
  const burning = new Set(hot ?? []);
  const fill = (id: LimbId) => {
    const l = limbs[id];
    if (!l?.attached) return "var(--color-border)";
    const hp = l.max > 0 ? l.hp / l.max : 0;
    const heat = Math.min(1, Math.max(0, l.heat ?? 0));
    return limbTone(hp * (1 - heat));
  };
  const op = (id: LimbId) => {
    const l = limbs[id];
    if (!l?.attached) return 0.22;
    return 0.92;
  };
  const alarm = (id: LimbId) => (burning.has(id) ? "sever-alarm" : undefined);
  return (
    <svg viewBox="0 0 48 72" className="h-[144px] w-24" aria-hidden="true">
      <rect x="18" y="4" width="12" height="10" rx="2" fill={fill("head")} opacity={op("head")} className={alarm("head")} />
      <rect x="14" y="16" width="20" height="22" rx="3" fill={fill("torso")} opacity={op("torso")} className={alarm("torso")} />
      <rect x="2" y="18" width="10" height="22" rx="2" fill={fill("rightArm")} opacity={op("rightArm")} className={alarm("rightArm")} />
      <rect x="36" y="18" width="10" height="22" rx="2" fill={fill("leftArm")} opacity={op("leftArm")} className={alarm("leftArm")} />
      <text x="7" y="31" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="5" fontFamily="ui-sans-serif">
        L
      </text>
      <text x="41" y="31" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="5" fontFamily="ui-sans-serif">
        R
      </text>
      <rect x="14" y="40" width="8" height="26" rx="2" fill={fill("rightLeg")} opacity={op("rightLeg")} className={alarm("rightLeg")} />
      <rect x="26" y="40" width="8" height="26" rx="2" fill={fill("leftLeg")} opacity={op("leftLeg")} className={alarm("leftLeg")} />
    </svg>
  );
}

function HudFrame({
  children,
  className,
  cut = 12,
  kind = "tlbr",
  active,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  cut?: number;
  kind?: Chamfer;
  active?: boolean;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const d = chamferPath(box.w, box.h, cut, kind);
  const fill = active
    ? "color-mix(in srgb, var(--color-accent) 16%, transparent)"
    : "color-mix(in srgb, var(--color-bg) 78%, transparent)";
  const stroke = active
    ? "color-mix(in srgb, var(--color-accent) 82%, white)"
    : "color-mix(in srgb, var(--color-accent) 45%, transparent)";
  return (
    <div ref={ref} data-sever-frame="" data-sever-active={active || undefined} className={cn("relative", className)}>
      <svg
        className="pointer-events-none absolute inset-0 overflow-visible"
        width={box.w}
        height={box.h}
        aria-hidden
      >
        {d ? (
          <path d={d} fill={fill} stroke={stroke} strokeWidth={1} strokeLinejoin="miter" strokeMiterlimit={8} />
        ) : null}
      </svg>
      {onClick ? (
        <button type="button" onClick={onClick} className="relative z-10 block w-full text-left">
          {children}
        </button>
      ) : (
        <div className="relative z-10">{children}</div>
      )}
    </div>
  );
}

function HudStage({ kicker, children, live = false }: { kicker: string; children: ReactNode; live?: boolean }) {
  return (
    <section className={cn("sever-menu-stage", live && "sever-menu-stage-live")} aria-label={kicker}>
      <header className="title-telemetry sever-menu-telemetry">
        <p>— {kicker} —</p>
        <p>ZETA <span>v{VERSION}</span></p>
      </header>
      {children}
      <footer className="sever-menu-footer">
        <p>ZETA ROBOTICS // TRAINING SIMULATION</p>
        <PadMenuLegend />
      </footer>
    </section>
  );
}

function MenuRow({ label, hint, active, onClick, back }: {
  label: string; hint?: string; active?: boolean; onClick: () => void; back?: boolean;
}) {
  return (
    <button type="button" data-pad-back={back || undefined} data-pad-default={active || undefined}
      className={cn("title-action sever-menu-action", active && "title-action-primary")} onClick={onClick}>
      <span className="title-action-marker" aria-hidden="true">{back ? "‹" : active ? ">" : "—"}</span>
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    </button>
  );
}

function PsSymbol({ name }: { name: string }) {
  if (name === "Cross") return "×";
  if (name === "Circle") return "○";
  if (name === "Square") return "□";
  if (name === "Triangle") return "△";
  return name;
}

const serverPadFlavor = () => "both" as const;
const serverDualSenseStatus = () => "off" as const;

function PadIcons({ button }: { button: number }) {
  const flavor = useSyncExternalStore(input.subscribePadFlavor, input.padFlavor, serverPadFlavor);
  const names = padNames(button);
  if (!names) return <span>{button}</span>;
  const [xbox, ps] = names;
  const stick = (name: string) => name === "LS" || name === "RS" || name === "L3" || name === "R3";
  const mark = (brand: "xbox" | "ps", name: string) => (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center border border-current px-0.5 font-display text-[8px] leading-none",
        stick(name) || brand === "xbox" ? "rounded-full" : "rounded-[3px]",
      )}
      title={brand === "xbox" ? `Xbox ${name}` : `PlayStation ${name}`}
    >
      {brand === "ps" ? <PsSymbol name={name} /> : name}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={flavor === "ps" ? `PlayStation ${ps}` :
      flavor === "xbox" ? `Xbox ${xbox}` : `Xbox ${xbox}, PlayStation ${ps}`}>
      {flavor !== "ps" && mark("xbox", xbox)}
      {flavor !== "xbox" && mark("ps", ps)}
    </span>
  );
}

function BindMarks({ id }: { id: ActionId }) {
  const list = input.binds[id] ?? [];
  if (!list.length) return <span>—</span>;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center justify-end gap-1">
      {list.map((bind, index) => (
        <span key={`${bind.kind}-${index}`} className="inline-flex items-center gap-1">
          {index > 0 && <span className="text-faint">/</span>}
          {bind.kind === "pad" ? <PadIcons button={bind.button} /> : labelBind(bind)}
        </span>
      ))}
    </span>
  );
}

function ControlChip({ keys, label }: { keys: ReactNode; label: string }) {
  return (
    <div className="min-w-0">
      <HudFrame kind="trbl" cut={6} className="inline-block max-w-full">
        <span className="inline-flex px-2.5 py-1 font-display text-[10px] tracking-[0.16em] text-fg">{keys}</span>
      </HudFrame>
      <p className="mt-1.5 text-[11px] leading-snug text-muted">{label}</p>
    </div>
  );
}

function Title({ engine }: OverlayProps) {
  const best = useGameStore((s) => s.best);
  const crashLine = useGameStore((s) => s.crashLine);
  const [page, setPage] = useState<"home" | "inputs" | "sound">("home");
  if (page === "inputs") return <InputsPanel engine={engine} onBack={() => setPage("home")} />;
  if (page === "sound") return <SoundPanel onBack={() => setPage("home")} />;
  const items=[
    {label:"Start",hint:"Begin training",act:()=>engine?.startRun()},
    {label:"Test",hint:"Sandbox mode",act:()=>engine?.startTest()},
    {label:"Boss",hint:`Mastermind // ${MASTERMIND_REVISION}`,act:()=>engine?.startBoss()},
    {label:"Garage",hint:"Robot customization",act:()=>engine?.openGarage()},
    {label:"Inputs",hint:"View controls",act:()=>setPage("inputs")},
    {label:"Sound",hint:"Effects and music",act:()=>setPage("sound")},
  ];
  return (
    <section className="sever-title" aria-label="SEVER main menu">
      <header className="title-telemetry">
        <p>— ARENA SIM // TRAINING PROTOCOL —</p>
        <p>ZETA <span>v{VERSION}</span></p>
      </header>
      <div className="sever-title-brand">
        <h1 className="title-logo" aria-label="SEVER"><span className="sr-only">SEVER</span></h1>
        <PrototypeCredit />
      </div>
      <div className="title-content">
        <div className="title-left">
          <nav className="title-navigation" aria-label="Main menu">
            {items.map((item,i)=><button key={item.label} className={`title-action ${i===0?"title-action-primary":""}`} onClick={item.act}>
              <span className="title-action-marker" aria-hidden="true">{i===0?">":"—"}</span>
              <span><strong>{item.label}</strong><small>{item.hint}</small></span>
            </button>)}
          </nav>
          {crashLine && <p className="title-crash" role="alert">{crashLine}</p>}
        </div>
        <aside className="title-right" aria-label="Controls and score">
          <div className="title-controls title-panel">
            <h2>CONTROLS</h2>
            <div className="title-control-grid">
              <ControlChip keys={<BindMarks id="leftArm" />} label="Left arm action" />
              <ControlChip keys={<BindMarks id="rightArm" />} label="Right arm action" />
              <ControlChip keys={<BindMarks id="swapLeft" />} label="Swap left-side part" />
              <ControlChip keys={<BindMarks id="swap" />} label="Swap right-side part" />
              <ControlChip keys={<BindMarks id="eject" />} label="Hold to eject (body explodes)" />
              <ControlChip keys={<BindMarks id="sprint" />} label="Sprint" />
              <ControlChip keys={<BindMarks id="roll" />} label="Roll (Dive when sprinting)" />
            </div>
          </div>
          <div className="title-score title-panel">
            <Trophy size={22} strokeWidth={1.5} aria-hidden="true" />
            <div><p>BEST SCORE</p></div>
            <strong>{best}</strong>
          </div>
        </aside>
      </div>
      <p className="title-gpu-note">
        For best performance, enable hardware acceleration in your browser settings.
      </p>
    </section>
  );
}

function SoundPanel({ onBack }: { onBack: () => void }) {
  const [mix, setMix] = useState(() => gameAudio.getMix());
  const slide = (bus: "effects" | "music", value: number) => {
    if (bus === "effects") gameAudio.setEffects(value);
    else gameAudio.setMusic(value);
    setMix(gameAudio.getMix());
  };
  const row = (bus: "effects" | "music", label: string, hint: string) => (
    <HudFrame cut={10} key={bus}>
      <label className="flex flex-col gap-1.5 px-3 py-2.5">
        <span className="flex justify-between font-display text-xs tracking-wide text-muted">
          {label}
          <span className="tabular-nums text-fg">{mix[bus]}</span>
        </span>
        <input
          aria-label={label}
          type="range"
          min={0}
          max={100}
          step={1}
          value={mix[bus]}
          onChange={(e) => slide(bus, Number(e.target.value))}
          className="w-full accent-accent"
        />
        <span className="text-xs text-muted">{hint}</span>
      </label>
    </HudFrame>
  );
  return (
    <HudStage kicker="ARENA SIM // SOUND">
      <div className="sever-menu-content">
        <div className="sever-menu-panel">
          <h2 className="font-display text-2xl font-semibold tracking-[0.18em]">SOUND</h2>
          <p className="mt-1 text-sm text-muted">100 is the current mix.</p>
          <div className="mt-4 grid gap-1.5">
            {row("effects", "Effects", "Hits, breaks, and the rest of the pit.")}
            {row("music", "Music", "The run track. Title, Test, and Boss stay quiet.")}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <MenuRow label="Back" hint="Return" back onClick={onBack} />
          </div>
        </div>
      </div>
    </HudStage>
  );
}

function ControllerEffectsSettings() {
  const status = useSyncExternalStore(dualSenseEffects.subscribe, dualSenseEffects.getSnapshot, serverDualSenseStatus);
  const directInput = useSyncExternalStore(dualSenseEffects.subscribe, dualSenseEffects.hasDirectInput, () => false);
  const triggerOutput = useSyncExternalStore(dualSenseEffects.subscribe, dualSenseEffects.hasTriggerOutput, () => false);
  const [supported, setSupported] = useState(false);
  const [rumble, setRumble] = useState(input.controllerRumble);
  useEffect(() => {
    setSupported(dualSenseEffects.supported());
    input.restoreControllerRumble();
    setRumble(input.controllerRumble());
  }, []);
  return (
    <div className="mt-4 grid gap-2 border border-current/20 p-3 text-xs text-muted">
      <h3 className="font-display tracking-widest text-fg">CONTROLLER FEEDBACK</h3>
      <label className="grid gap-1">
        <span>Vibration strength: {rumble === 0 ? "Off" : `${Math.round(rumble * 100)}%`}</span>
        <input type="range" aria-label="Vibration strength" min={0} max={1} step={0.05} value={rumble} onChange={(e) => {
          const strength = Number(e.target.value);
          input.setControllerRumble(strength);
          setRumble(strength);
        }} />
      </label>
      <button type="button" disabled={rumble === 0} className="text-left text-accent underline"
        onClick={() => input.testControllerRumble()}>Test vibration</button>
      <button type="button" aria-disabled={!supported || status === "connecting"} className="text-left text-accent underline"
        onClick={(event) => {
          // The browser device picker requires a trusted click/key, not a gamepad-generated DOM click.
          if (!supported || status === "connecting" || (status !== "ready" && !event.nativeEvent.isTrusted)) return;
          if (status === "ready") void dualSenseEffects.disconnect();
          else void dualSenseEffects.connect();
        }}>{status === "ready" ? "Disconnect DualSense" : "Connect DualSense over Bluetooth"}</button>
      <p role="status">{!supported ? "Direct Bluetooth feedback needs desktop Chrome or Edge. Other browsers can use standard vibration when available."
        : status === "ready"
          ? directInput
            ? (triggerOutput ? "Direct Bluetooth input detected. Vibration and adaptive trigger output available." : "Direct Bluetooth input detected. Direct feedback unavailable.")
            : "DualSense selected. Move a stick to check direct Bluetooth input."
        : status === "connecting" ? "Choose your Bluetooth DualSense in the browser."
        : status === "disconnected" ? "Controller disconnected. Reconnect to restore direct feedback."
        : status === "unavailable" ? "No compatible Bluetooth controller accepted. Normal controls still work."
        : "Pair your DualSense over Bluetooth, then click above with a mouse or keyboard. No cable required."}</p>
    </div>
  );
}

function InputsPanel({ engine, onBack }: OverlayProps & { onBack: () => void }) {
  const [, bump] = useState(0);
  const [look, setLook] = useState(() => engine?.getCameraSettings() ?? { ...CAMERA_DEFAULTS });
  useEffect(() => {
    input.uiBlock = true;
    const id = window.setInterval(() => bump((n) => n + 1), 80);
    return () => {
      window.clearInterval(id);
      input.uiBlock = false;
      input.listen(null);
    };
  }, []);
  const restore = () => {
    input.restoreStock();
    bump((n) => n + 1);
  };
  return (
    <HudStage kicker="ARENA SIM // INPUT PROTOCOL">
      <div className="sever-menu-content">
        <div className="sever-menu-panel">
          <button type="button" className="text-[10px] uppercase tracking-[0.16em] text-faint hover:text-fg" onClick={restore}>
            Restore defaults
          </button>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[0.18em]">INPUTS</h2>
          <p className="mt-1 text-sm text-muted">
            {input.listening ? "Press a key, mouse button, or pad button. Circle cancels rebinding." : "Select a row to rebind. That mapping becomes the new default."}
          </p>
          <ControllerEffectsSettings />
          <div className="mt-4 grid gap-1.5">
            {LOOK_CONTROLS.map((row) => (
              <HudFrame cut={10} key={row.key}>
                <label className="flex flex-col gap-1.5 px-3 py-2.5">
                  <span className="flex justify-between font-display text-xs tracking-wide text-muted">
                    {row.label}
                    <span className="tabular-nums text-fg">{Number(look[row.key].toFixed(2))}×</span>
                  </span>
                  <input
                    aria-label={row.label}
                    type="range"
                    min={LOOK_SPEED.min}
                    max={LOOK_SPEED.max}
                    step={LOOK_SPEED.step}
                    value={look[row.key]}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      engine?.setLookSpeeds({ [row.key]: value });
                      setLook(engine?.getCameraSettings() ?? { ...look, [row.key]: value });
                    }}
                    className="w-full accent-accent"
                  />
                  <span className="text-xs text-muted">{row.hint}</span>
                </label>
              </HudFrame>
            ))}
          </div>
          <div className="mt-4 grid gap-1.5">
            {ACTION_ROWS.map((row) => (
              <HudFrame
                key={row.id}
                kind="trbl"
                cut={10}
                active={input.listening === row.id}
                onClick={() => input.listen(row.id)}
              >
                <span className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 font-display text-xs tracking-wide text-fg">
                  <span>{row.label}</span>
                  <span className="text-muted">{input.listening === row.id ? "…" : <BindMarks id={row.id} />}</span>
                </span>
              </HudFrame>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <MenuRow label="Back" hint="Return" back onClick={onBack} />
          </div>
        </div>
      </div>
    </HudStage>
  );
}

function EffectsPanel({ engine, onBack }: OverlayProps & { onBack: () => void }) {
  const reference = typeof window !== "undefined" && referencePerformance(window.location.search);
  const flags = useGameStore((s) => s.lightFlags);
  const dof = useGameStore((s) => s.dof);
  const motionAmount = useGameStore((s) => s.motionAmount);
  const focus = useGameStore((s) => s.focusGlobe);
  const smaa = useGameStore((s) => s.smaa);
  const comic = useGameStore((s) => s.comic);
  const fps = useGameStore((s) => s.fps);
  return (
    <HudStage kicker="ARENA SIM // EFFECTS" live>
      <div className="sever-menu-content">
        <section className="sever-menu-panel" aria-label="Effects settings">
          <h2 className="font-display text-2xl font-semibold tracking-[0.18em]">EFFECTS</h2>
          <p className="mt-1 text-sm text-muted">Changes show live. {fps} FPS</p>
          <button className="mt-3 w-full border border-current/20 p-2 text-xs" onClick={() => {
            const url = new URL(window.location.href);
            if (reference) url.searchParams.delete("performance");
            else url.searchParams.set("performance", "reference");
            window.location.assign(url.href);
          }}>
            Renderer: {reference ? "REFERENCE" : "OPTIMIZED"} · switch and restart
          </button>
          <p className="mt-1 text-xs text-muted">Comparison restarts the game. Reference restores 64 lights and the old resolution governor, not the entire old build. Optimized uses 24 priority lights; glows remain.</p>
          <p className="mt-4 font-display text-[10px] tracking-[0.18em] text-muted">CAMERA</p>
          <div className="mt-2 flex flex-col gap-1.5">
            <HudFrame kind="trbl" cut={10} active={dof} onClick={() => engine?.toggleDof()}>
              <span className="flex h-11 items-center justify-between px-3 font-display text-xs tracking-wide text-fg">
                <span>Focus globe</span>
                <span className="text-muted">{dof ? "ON" : "OFF"}</span>
              </span>
            </HudFrame>
            <HudFrame kind="trbl" cut={10} active={smaa} onClick={() => engine?.toggleSmaa()}>
              <span className="flex h-11 items-center justify-between px-3 font-display text-xs tracking-wide text-fg">
                <span>SMAA</span>
                <span className="text-muted">{smaa ? "ON" : "OFF"}</span>
              </span>
            </HudFrame>
            <HudFrame kind="trbl" cut={10} active={comic} onClick={() => engine?.toggleComic()}>
              <span className="flex h-11 items-center justify-between px-3 font-display text-xs tracking-wide text-fg">
                <span>Ink</span>
                <span className="text-muted">{comic ? "ON" : "OFF"}</span>
              </span>
            </HudFrame>
            <p className="px-1 py-2 text-xs text-muted">Clear around you, gradually softer beyond. Mastermind stays blurred.</p>
            {([
              ["size", "Focus area size", "How much of the arena around you stays clear."],
              ["softness", "Transition softness", "Higher spreads the change over a wider distance."],
              ["blur", "Background blur", "Higher makes distant details softer."],
            ] as [keyof FocusGlobeSettings, string, string][]).map(([key, label, hint]) => (
              <HudFrame cut={10} key={key}>
                <label className="flex flex-col gap-1.5 px-4 py-3">
                  <span className="flex justify-between font-display text-xs tracking-wide text-muted">
                    {label}<span className="tabular-nums text-fg">{focus[key]}</span>
                  </span>
                  <input aria-label={label} type="range" min={FOCUS_LIMITS[key][0]} max={FOCUS_LIMITS[key][1]}
                    step={key === "size" ? .5 : 1} value={focus[key]} disabled={!dof}
                    onChange={(e) => engine?.setFocusGlobe({ [key]: Number(e.target.value) })}
                    className="w-full accent-accent" />
                  <span className="text-xs text-muted">{hint}</span>
                </label>
              </HudFrame>
            ))}
            <MenuRow label="Reset focus" hint="Balanced soft globe" onClick={() => engine?.setFocusGlobe(FOCUS_DEFAULTS)} />
          </div>
          <HudFrame cut={10} className="mt-4">
            <label className="flex flex-col gap-1.5 px-4 py-3">
              <span className="flex justify-between font-display text-xs tracking-[0.22em] text-muted">
                Attack trails <span className="tabular-nums text-fg">{motionAmount === 0 ? "Off" : `${motionAmount}/10`}</span>
              </span>
              <input aria-label="Attack trails" type="range" min={0} max={10} step={1} value={motionAmount}
                onChange={(e) => engine?.setMotionAmount(Number(e.target.value))} className="w-full accent-accent" />
              <span className="text-xs text-muted">Fast strikes and flying parts. Disabled with reduced motion.</span>
            </label>
          </HudFrame>
          <p className="mt-5 font-display text-[10px] tracking-[0.18em] text-muted">LIGHTS</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {LIGHT_SWITCHES.map((row) => (
              <HudFrame
                key={row.id}
                kind="trbl"
                cut={10}
                active={flags[row.id] !== false}
                onClick={() => engine?.toggleLight(row.id)}
              >
                <span className="flex h-11 items-center justify-between px-3 font-display text-xs tracking-wide text-fg">
                  <span>{row.label}</span>
                  <span className="text-muted">{flags[row.id] !== false ? "ON" : "OFF"}</span>
                </span>
              </HudFrame>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <MenuRow label="All lamps on" hint="Every lamp" onClick={() => engine?.setAllLights(true)} />
            <MenuRow label="All lamps off" hint="Black pit" onClick={() => engine?.setAllLights(false)} />
            <MenuRow label="Back" hint="Return" back onClick={onBack} />
          </div>
        </section>
      </div>
    </HudStage>
  );
}

function CameraPanel({engine, onBack}: OverlayProps & {onBack: () => void}) {
  const [settings, setSettings] = useState(() => engine?.getCameraSettings() ?? {...CAMERA_DEFAULTS});
  const [status, setStatus] = useState("Save to make this your default camera in every mode.");
  const change = (patch: Partial<CameraSettings>) => {
    engine?.setCameraSettings(patch);
    setSettings(engine?.getCameraSettings() ?? settings);
    setStatus("Previewing changes — not saved yet.");
  };
  return <HudStage kicker="ARENA SIM // CAMERA" live>
    <div className="sever-menu-content">
      <section aria-label="Camera settings" className="sever-menu-panel">
        <h2 className="font-display text-2xl font-semibold tracking-widest">CAMERA</h2>
        <p className="mt-1 text-sm text-muted">Tune the live view. Gameplay stays paused.</p>
        <div className="mt-3 flex flex-col gap-3">
          {CAMERA_CONTROLS.map(({key,label,hint,min,max,step,unit}) => <HudFrame cut={10} key={key}>
            <div className="flex flex-col gap-2 px-4 py-3">
              <label htmlFor={`camera-${key}`} className="flex items-center justify-between gap-2 font-display text-xs text-fg">
                {label}<span className="tabular-nums text-muted">{Number(settings[key].toFixed(2))}{unit}</span>
              </label>
              <input id={`camera-${key}`} aria-label={label} type="range" min={min} max={max} step={step}
                value={settings[key]} onChange={e => change({[key]:Number(e.target.value)})} className="w-full accent-accent" />
              <span className="text-xs text-muted">{hint}</span>
            </div>
          </HudFrame>)}
          <button type="button" aria-pressed={settings.impact} className="min-h-11 shrink-0 border border-border px-3 text-sm text-fg"
            onClick={() => change({impact:!settings.impact})}>Impact motion: {settings.impact ? "On" : "Off"}</button>
          <p className="text-xs text-muted">Impact motion adds shake, zoom kicks and landing dip.</p>
        </div>
        <div className="mt-3 flex shrink-0 flex-col gap-2 border-t border-border pt-3">
          <p role="status" className="text-xs text-muted">{status}</p>
          <button type="button" className="min-h-11 border border-accent bg-accent/15 px-3 font-display text-sm text-fg" onClick={() => setStatus(engine?.saveCameraDefault()
            ? "Saved. This is now your default camera." : "Could not save in this browser. Your live preview still works.")}>Save as default</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="min-h-11 border border-border px-2 text-xs text-fg" onClick={() => {
              engine?.restoreCameraDefault(); setSettings(engine?.getCameraSettings() ?? {...CAMERA_DEFAULTS}); setStatus("Saved camera restored.");
            }}>Revert to saved</button>
            <button type="button" className="min-h-11 border border-border px-2 text-xs text-fg" onClick={() => {
              engine?.resetCameraFactory(); setSettings(engine?.getCameraSettings() ?? {...CAMERA_DEFAULTS}); setStatus("Factory camera previewed. Save to keep it.");
            }}>Factory defaults</button>
          </div>
          <MenuRow label="Back" hint="Return" back onClick={onBack} />
        </div>
      </section>
    </div>
  </HudStage>;
}

function TestLoadout({ engine }: OverlayProps) {
  const limbs = useGameStore((s) => s.playerLimbs);
  const [slot, setSlot] = useState<LimbId>("rightArm");
  const [pick, setPick] = useState<string | null>(null);
  const options = testPartChoices(slot);
  const current = limbs[slot];
  const currentChoice = options.find((part) => part.source === current.source &&
    (!testArmSlot(slot) || part.arm === armVerb(part.source, current.arm)));
  const key = pick ?? currentChoice?.key ?? options[0].key;
  const keep = maskFromLimbs(limbs);
  const canRemove = testCanRemove(keep, slot);
  const needsChest = slot !== "head" && slot !== "torso" && !keep.torso;
  const explanation = needsChest ? "Install a chest before fitting arms or legs." :
    slot === "torso" && keep.torso && !canRemove ? "For head-only, use the Head preset. Replacing the chest keeps your arms." :
    slot === "head" && keep.head && !canRemove ? "Install a chest before removing Roger’s head." :
    "Installing supplies a fresh part. Removing leaves the other slots alone.";
  const action = "border border-accent/35 px-3 py-2 min-h-10 font-display text-xs text-fg hover:border-accent disabled:opacity-40";

  return (
    <HudFrame cut={14} className="p-4">
      <h3 className="font-display text-[11px] tracking-[0.28em] text-muted">LOADOUT LAB</h3>
      <p className="mt-1 text-xs text-faint">Choose a slot. Only that part changes.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Loadout slots">
        {HUD_LIMB_ORDER.map((id) => {
          const limb = limbs[id];
          const choice = testPartChoices(id).find(part => part.source === limb.source &&
            (!testArmSlot(id) || part.arm === armVerb(part.source, limb.arm)));
          return (
            <button type="button" key={id} onClick={() => { setSlot(id); setPick(null); }} aria-pressed={id === slot}
              data-sever-frame="" data-sever-active={id === slot || undefined} className="min-h-12 min-w-0 px-2 py-1.5">
              <span className="block font-display text-[11px] text-fg">{HUD_LIMB_LABEL[id]}</span>
              <span className="block text-[11px] text-muted">{limb.attached ? choice?.label ?? limb.source?.toUpperCase() ?? "Equipped" : "Empty"}</span>
              {limb.attached && <span className="block text-[10px] tabular-nums text-faint">{Math.ceil(limb.hp)} / {Math.ceil(limb.max)} HP</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {HUD_LIMB_LABEL[slot]} part
          <select value={key} onChange={(e) => setPick(e.target.value)}
            className="h-10 w-full min-w-0 border border-accent/35 bg-black px-2 text-xs text-fg">
            {options.map(part => <option key={part.key} value={part.key}>{part.label}</option>)}
          </select>
        </label>
        <button type="button" className={action} disabled={needsChest} onClick={() => engine?.equipTestPart(slot, key)}>
          {keep[slot] ? "Replace" : "Install"}
        </button>
        <button type="button" className={action} disabled={!canRemove} onClick={() => engine?.removeTestLimb(slot)}>Remove</button>
      </div>
      <p className="mt-2 min-h-8 text-xs text-faint">{explanation}</p>
      <div className="mt-2 flex flex-wrap gap-2 border-t border-accent/20 pt-3">
        <button type="button" className={action} onClick={() => engine?.repairTestLoadout()}>Repair installed</button>
        <button type="button" className={action} onClick={() => { engine?.resetTestLoadout(); setPick(null); }}>Restore stock Zeta</button>
      </div>
      <h4 className="mt-4 font-display text-[11px] tracking-[0.2em] text-muted">BODY FORMS // 1–7</h4>
      <p className="mt-1 text-xs text-faint">Change which slots are filled. Equipped parts that stay on keep their condition.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TEST_PRESETS.map((p) => (
          <button type="button" key={p.id} className={action} onClick={() => engine?.applyTestPreset(p.id)}>
            <span className="mr-1 text-muted">{p.id}</span>{p.name}
          </button>
        ))}
      </div>
    </HudFrame>
  );
}

function PauseMenu({ engine }: OverlayProps) {
  const muted = useGameStore((s) => s.muted);
  const shake = useGameStore((s) => s.shake);
  const test = useGameStore((s) => s.test);
  const boss = useGameStore((s) => s.boss);
  const wave = useGameStore((s) => s.wave);
  const invincible = useGameStore((s) => s.invincible);
  const [page, setPage] = useState<"pause" | "inputs" | "effects" | "camera" | "sound">("pause");
  if (page === "inputs") return <InputsPanel engine={engine} onBack={() => setPage("pause")} />;
  if (page === "sound") return <SoundPanel onBack={() => setPage("pause")} />;
  if (page === "effects") return <EffectsPanel engine={engine} onBack={() => setPage("pause")} />;
  if (page === "camera") return <CameraPanel engine={engine} onBack={() => setPage("pause")} />;
  return (
    <HudStage kicker={boss ? "BOSS // MASTERMIND" : test ? "ARENA SIM // TEST PROTOCOL" : "ARENA SIM // PAUSED"}>
      <div className={cn("sever-menu-content", test && "sever-menu-test")}>
        <section className={cn("sever-menu-panel", test && "sever-test-pause")}>
          <h2 className="font-display text-4xl font-semibold tracking-[-0.04em]">{boss ? "MASTERMIND" : test ? "TEST" : "PAUSED"}</h2>
          <p className="mt-2 text-sm text-muted">{boss ? "Break his fists. Steal his strength." : test ? "Build a loadout, spawn a caste, then resume." : "The pit waits."}</p>
          <div className="mt-6 flex flex-col gap-2">
            <MenuRow
              label="Resume"
              hint="Return to pit"
              active
              back
              onClick={() => engine?.resume()}
            />
            {boss && <MenuRow label={wave === 0 ? "Restart fight" : "Restart run"} hint="From the beginning" onClick={() => engine?.restartCurrentMode()} />}
            <MenuRow label="Sound" hint="Effects and music" onClick={() => setPage("sound")} />
            <MenuRow label="Inputs" hint="View controls" onClick={() => setPage("inputs")} />
            <MenuRow label="Effects" hint="DoF, ink, lamps" onClick={() => setPage("effects")} />
            <MenuRow label="Camera" hint="Position, lens, saved defaults" onClick={() => setPage("camera")} />
            <MenuRow label={muted ? "Unmute" : "Mute"} hint="Audio" onClick={() => engine?.toggleMute()} />
            <MenuRow
              label={shake ? "Shake on" : "Shake off"}
              hint="Camera"
              onClick={() => engine?.toggleShake()}
            />
            <MenuRow label="Title" hint="Leave pit" onClick={() => engine?.toTitle()} />
          </div>
        </section>
        {test && <div className="sever-menu-panel sever-test-lab flex flex-col gap-4">
          <TestLoadout engine={engine} />
            <HudFrame cut={14} className="p-5">
              <p className="font-display text-[11px] tracking-[0.28em] text-muted">SPAWN ONE</p>
              <p className="mt-1 text-xs text-faint">Drops in front of you. Stack as many as you want.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TEST_SPAWN.map((kind) => (
                  <HudFrame key={kind} kind="trbl" cut={10} onClick={() => engine?.spawnTestEnemy(kind)}>
                    <span className="flex h-11 items-center justify-center px-2 font-display text-xs tracking-wide text-fg">
                      {kind.toUpperCase()}
                    </span>
                  </HudFrame>
                ))}
              </div>
              <HudFrame kind="trbl" cut={10} active={invincible} className="mt-3" onClick={() => engine?.toggleTestInvincible()}>
                <span className="flex h-11 w-full items-center justify-center px-4 font-display text-sm tracking-wide">
                  {invincible ? "Invincible on" : "Invincible off"}
                </span>
              </HudFrame>
            </HudFrame>
        </div>}
      </div>
    </HudStage>
  );
}

function EndCard({
  engine,
  title,
  action,
  extra,
  onAction,
  onSecondary,
}: OverlayProps & {
  title: string;
  action: string;
  extra?: string;
  onAction?: () => void;
  onSecondary?: () => void;
}) {
  const s = useGameStore();
  return (
    <HudStage kicker="ARENA SIM // AFTER ACTION">
      <div className="sever-menu-content">
        <section className="sever-menu-panel">
          <h2 className="font-display text-2xl font-semibold tracking-wide">{title}</h2>
          {extra && <p className="mt-1 text-sm text-muted">{extra}</p>}
          <p className="mt-4 font-display text-3xl tabular-nums">{s.score}</p>
          <p className="text-xs tracking-wider text-faint">
            {s.kills} kills · {s.severs} limbs · best {s.best}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <MenuRow label={action} hint="Confirm" active onClick={() => (onAction ? onAction() : engine?.restartCurrentMode())} />
            <MenuRow label="Title" hint="Leave pit" back onClick={() => (onSecondary ? onSecondary() : engine?.toTitle())} />
          </div>
        </section>
      </div>
    </HudStage>
  );
}

function TouchPad({ canSwap }: { canSwap: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48">
      <Stick />
      <div className="pointer-events-auto absolute right-4 bottom-6 flex items-end gap-3">
        <div className="flex flex-col gap-3">
          {canSwap && <RoundBtn label="Swap L" onTap={() => input.setUse(true, "left")} onRelease={() => input.setUse(false, "left")} />}
          {canSwap && (
            <RoundBtn
              label="Swap R"
              onTap={() => input.setUse(true)}
              onRelease={() => input.setUse(false)}
            />
          )}
          <RoundBtn
            label="Eject"
            onTap={() => input.setLaser(true)}
            onRelease={() => input.setLaser(false)}
          />
          <RoundBtn
            label="Sprint"
            onTap={() => input.setSprint(true)}
            onRelease={() => input.setSprint(false)}
          />
          <RoundBtn label="Roll" onTap={() => input.tapDodge()} />
        </div>
        <div className="flex flex-col gap-3">
          <RoundBtn
            label="Right"
            onTap={() => input.setHeavy(true)}
            onRelease={() => input.setHeavy(false)}
          />
          <RoundBtn
            label="Left"
            primary
            onTap={() => input.setLeft(true)}
            onRelease={() => input.setLeft(false)}
          />
        </div>
      </div>
    </div>
  );
}

function RoundBtn({
  label,
  onTap,
  onRelease,
  primary,
}: {
  label: string;
  onTap: () => void;
  onRelease?: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onTap();
      }}
      onPointerUp={() => onRelease?.()}
      onPointerCancel={() => onRelease?.()}
      onPointerLeave={() => onRelease?.()}
      className={cn(
        "flex size-16 items-center justify-center rounded-full border font-display text-[11px] tracking-wider",
        primary ? "border-fg bg-fg text-bg" : "border-border bg-surface/80 text-fg",
      )}
    >
      {label}
    </button>
  );
}

function Stick() {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pid = useRef<number | null>(null);

  const end = () => {
    pid.current = null;
    setKnob({ x: 0, y: 0 });
    input.setTouchMove(0, 0);
  };

  const move = (e: ReactPointerEvent) => {
    const el = ref.current;
    if (!el || pid.current !== e.pointerId) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let x = e.clientX - cx;
    let y = e.clientY - cy;
    const max = r.width * 0.38;
    const m = Math.hypot(x, y);
    if (m > max) {
      x = (x / m) * max;
      y = (y / m) * max;
    }
    setKnob({ x, y });
    input.setTouchMove(x / max, -y / max);
  };

  return (
    <div
      ref={ref}
      className="pointer-events-auto absolute bottom-6 left-4 size-32 rounded-full border border-border bg-surface/50"
      onPointerDown={(e) => {
        pid.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute top-1/2 left-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg/80"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
