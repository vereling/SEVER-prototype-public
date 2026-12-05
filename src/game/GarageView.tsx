import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { GarageSession } from "./garage";
import { CASTE_LIST, PART_LABEL, degToRad, radToDeg, type Euler3, type Xf } from "./lookbook";
import { CLIP_LABEL, CLIP_SECONDS, GARAGE_CLIPS } from "./garageClips";
import { PadMenu, PadMenuLegend } from "./PadMenu";
import { VERSION } from "./version";

class GarageGuard extends Component<{ children: ReactNode; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error(err, info);
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="sever-menu-stage">
          <p className="font-display text-sm tracking-wide">Garage hitch</p>
          <button type="button" data-pad-back data-pad-default className="title-action sever-menu-action" onClick={this.props.onClose}>
            Title
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Garage({ onClose, active }: { onClose: () => void; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessRef = useRef<GarageSession | null>(null);
  const [, setTick] = useState(0);
  const [customBackground, setCustomBackground] = useState(false);
  const redraw = () => setTick((n) => n + 1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sess = new GarageSession(canvas);
    sess.onChange = redraw;
    sessRef.current = sess;
    redraw();
    void sess.boot();
    return () => {
      sess.onChange = null;
      sess.dispose();
      sessRef.current = null;
    };
  }, []);

  useEffect(() => {
    sessRef.current?.setActive(active);
  }, [active]);

  const sess = sessRef.current;
  const xf = sess?.selectedXf() ?? null;
  const hold = sess?.currentHold();
  const locomotion = sess?.locomotionDiagnostics();
  const backgroundRgb = [1, 3, 5].map(offset => parseInt((sess?.bgHex ?? "#808080").slice(offset, offset + 2), 16) || 0);
  const changeBackground = (channel: number, value: number) => {
    const hex = backgroundRgb.map((before, i) => (i === channel ? value : before).toString(16).padStart(2, "0")).join("");
    sess?.setBg(`#${hex}`);
    redraw();
  };
  const parts = sess?.layer === "pose" ? (sess?.jointIds() ?? []) : (sess?.partIds() ?? []);

  return (
    <PadMenu active={active}>
    <GarageGuard onClose={onClose}>
    <div className="absolute inset-0 z-30 bg-bg">
      <canvas ref={canvasRef} className="absolute inset-0 size-full touch-none" />
      <div className="sever-garage-interface pointer-events-none absolute inset-0 flex flex-col">
        <div className="title-telemetry sever-menu-telemetry">
          <p>— ARENA SIM // GARAGE —</p><p>ZETA <span>v{VERSION}</span></p>
        </div>
        <header className="sever-garage-header sever-menu-panel pointer-events-auto flex flex-wrap items-center gap-2">
          <div>
            <h2 className="font-display text-lg tracking-[0.22em] text-fg">GARAGE</h2>
            <p className="font-display text-sm tracking-wide">{sess?.kind.toUpperCase() ?? "…"} · editor</p>
            <p className="text-[10px] text-faint">Shift+click pin · Ctrl+Z · blue knees · red elbows · grey twist</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {CASTE_LIST.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  sess?.setKind(kind);
                  redraw();
                }}
                className={cn(
                  "h-10 px-2 font-display text-[10px] tracking-[0.14em]",
                  sess?.kind === kind ? "bg-fg text-bg" : "border border-border text-muted",
                )}
              >
                {kind.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="h-10 bg-accent px-3 font-display text-[10px] tracking-[0.18em] text-bg"
            onClick={() => {
              sess?.gotoApex();
              redraw();
            }}
          >
            APEX
          </button>
          <label className="flex h-10 items-center gap-2 border border-border px-2">
            <span className="font-display text-[10px] tracking-wide text-muted">BG PRESETS</span>
            <select aria-label="Background preset" className="bg-bg px-1 text-xs text-fg" value={["#1c2428", "#808080", "#c0c8ca"].includes(sess?.bgHex ?? "") ? sess?.bgHex : ""} onChange={e => {
              if (e.target.value) sess?.setBg(e.target.value);
              redraw();
            }}>
              <option value="">Custom</option><option value="#1c2428">Dark</option><option value="#808080">Neutral</option><option value="#c0c8ca">Light</option>
            </select>
          </label>
          <label className="flex h-10 items-center gap-2 border border-border px-2">
            <span className="font-display text-[10px] tracking-[0.14em] text-muted">BG</span>
            <input
              type="color"
              value={sess?.bgHex ?? "#808080"}
              onChange={(e) => {
                sess?.setBg(e.target.value);
                redraw();
              }}
              className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
              aria-label="Background color"
            />
          </label>
          <MenuBtn label={customBackground ? "Hide color sliders" : "Custom color sliders"} onClick={() => setCustomBackground(open => !open)} />
          <p className="text-xs text-faint">{sess?.status ?? "Booting"}</p>
        </header>

        <div className="sever-garage-body">
          <aside className="sever-garage-parts sever-menu-panel pointer-events-auto shrink-0 overflow-y-auto">
            <p className="mb-2 px-1 font-display text-[10px] tracking-[0.18em] text-muted">
              {sess?.layer === "pose" ? "JOINTS" : "PARTS"}
            </p>
            {parts.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => sess?.select(id)}
                className={cn(
                  "mb-1 flex h-11 w-full items-center rounded-md px-2 text-left font-display text-xs tracking-wide",
                  sess?.selected === id ? "bg-fg text-bg" : "bg-surface-2 text-fg",
                )}
              >
                {PART_LABEL[id] ?? id}
              </button>
            ))}
          </aside>

          <aside className="sever-garage-tools sever-menu-panel pointer-events-auto shrink-0 overflow-y-auto">
            {customBackground && <div className="mb-3 border border-border p-2">
              {["Red", "Green", "Blue"].map((label, channel) => <Num key={label} label={label}
                value={backgroundRgb[channel] ?? 0} min={0} max={255} step={1} onChange={value => changeBackground(channel, value)} />)}
            </div>}
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-md border border-border bg-surface-2 p-1">
              {(["model", "pose", "anim"] as const).map((layer) => (
                <button
                  key={layer}
                  type="button"
                  onClick={() => {
                    if (sess) {
                      sess.layer = layer;
                      sess.select(null);
                    }
                    redraw();
                  }}
                  className={cn(
                    "h-11 rounded-sm font-display text-xs tracking-[0.16em]",
                    sess?.layer === layer ? "bg-fg text-bg" : "text-muted",
                  )}
                >
                  {layer.toUpperCase()}
                </button>
              ))}
            </div>

            <p className="mb-1 font-display text-[10px] tracking-[0.16em] text-muted">VIEW · ANATOMICAL L / +Z FORWARD / R</p>
            <div className="mb-3 grid grid-cols-3 gap-1">
              {(["front", "side", "three-quarter"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => sess?.setCameraView(view)}
                  className={cn(
                    "h-9 bg-surface-2 font-display text-[9px] tracking-wide text-muted",
                    sess?.cameraView === view && "bg-fg text-bg",
                  )}
                >
                  {view === "three-quarter" ? "3/4" : view.toUpperCase()}
                </button>
              ))}
            </div>

            <p className="mb-1 font-display text-[10px] tracking-[0.16em] text-muted">CLIP</p>
            <div className="mb-3 grid grid-cols-2 gap-1">
              {GARAGE_CLIPS.map((clip) => (
                <button
                  key={clip}
                  type="button"
                  onClick={() => {
                    sess?.setClip(clip);
                    redraw();
                  }}
                  className={cn(
                    "h-9 rounded-sm font-display text-[10px] tracking-wide",
                    sess?.clip === clip ? "bg-fg text-bg" : "bg-surface-2 text-muted",
                  )}
                >
                  {CLIP_LABEL[clip]}
                </button>
              ))}
            </div>
            <div className="mb-3 flex gap-1">
              {([0.25, 0.5, 1, 2] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={cn(
                    "h-9 flex-1 font-display text-[10px] tracking-wide",
                    sess?.playRate === rate ? "bg-fg text-bg" : "bg-surface-2 text-muted",
                  )}
                  onClick={() => {
                    if (sess) sess.playRate = rate;
                    redraw();
                  }}
                >
                  {rate}×
                </button>
              ))}
            </div>
            <div className="mb-3 flex gap-1">
              <MenuBtn
                label={sess?.playing ? "Pause" : "Play"}
                onClick={() => {
                  if (sess) sess.playing = !sess.playing;
                  redraw();
                }}
              />
              <MenuBtn
                label={sess?.looping ? "Loop on" : "Loop off"}
                onClick={() => {
                  if (sess) sess.looping = !sess.looping;
                  redraw();
                }}
              />
              <MenuBtn
                label="Snapshot"
                primary
                onClick={() => {
                  sess?.saveShot();
                  redraw();
                }}
              />
            </div>
            {sess?.clip === "dump" && (
              <p className="mb-3 text-[10px] leading-snug text-faint">Dump: leaping uppercut. APEX is the jump peak. A snapshot eases through the swing, then the uppercut finishes.</p>
            )}
            {locomotion && (
              <div className="mb-3 border border-border bg-black/45 p-2 text-[10px] leading-relaxed text-muted">
                <p className="font-display tracking-[0.14em] text-fg">{locomotion.writer}</p>
                <p>L {locomotion.leftMoment.toUpperCase()} · CONTACT {Math.round(locomotion.leftContact * 100)}%</p>
                <p>R {locomotion.rightMoment.toUpperCase()} · CONTACT {Math.round(locomotion.rightContact * 100)}%</p>
                <p className="text-faint">LEGS / PELVIS / TORSO / HEAD: LOCOMOTION</p>
                <p className="text-faint">ARMS: LOCOMOTION BASE → ACTION OVERRIDE</p>
              </div>
            )}
            {sess && sess.clipShots().length > 0 && (
              <div className="mb-3">
                <p className="mb-1 font-display text-[10px] tracking-[0.16em] text-muted">SHOTS</p>
                {sess.clipShots().map((shot) => (
                  <div key={shot.id} className="mb-1 flex gap-1">
                    <button
                      type="button"
                      className="h-9 flex-1 bg-surface-2 font-display text-[10px] tracking-wide"
                      onClick={() => {
                        sess.jumpShot(shot);
                        redraw();
                      }}
                    >
                      t {shot.t.toFixed(2)}
                    </button>
                    <button
                      type="button"
                      className="h-9 w-9 bg-surface-2 text-muted"
                      onClick={() => {
                        sess.deleteShot(shot.id);
                        redraw();
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            {sess && (
              <Num
                label="SCRUB"
                value={sess.clipT}
                step={0.01}
                min={0}
                max={CLIP_SECONDS[sess.clip]}
                onChange={(n) => {
                  sess.setClipT(n);
                  redraw();
                }}
              />
            )}

            {sess?.layer === "model" && xf && sess.selected && (
              <ShapePanel
                name={PART_LABEL[sess.selected] ?? sess.selected}
                xf={xf}
                onChange={(patch) => sess.setSelectedXf(patch)}
              />
            )}
            {sess?.layer === "pose" && xf && sess.selected && (
              <ShapePanel
                name={sess.selected}
                xf={xf}
                onChange={(patch) => sess.setSelectedXf(patch)}
              />
            )}
            {sess?.layer === "pose" && hold && sess.kind === "beta" && (
              <HoldPanel hold={hold} onChange={(which, patch) => sess.setHold(which, patch)} />
            )}
          </aside>
        </div>

        <footer className="sever-garage-footer sever-menu-panel pointer-events-auto flex flex-wrap items-center gap-2">
          <MenuBtn
            label="Save"
            primary
            onClick={() => {
              void sess?.save();
            }}
          />
          <MenuBtn
            label="Load project"
            onClick={() => {
              void sess?.loadFile();
            }}
          />
          <MenuBtn
            label="Reset"
            onClick={() => {
              sess?.reset();
            }}
          />
          <MenuBtn label="Title" back onClick={onClose} />
          <PadMenuLegend />
        </footer>
      </div>
    </div>
    </GarageGuard>
    </PadMenu>
  );
}

function MenuBtn({ label, onClick, primary, back }: {
  label: string; onClick: () => void; primary?: boolean; back?: boolean;
}) {
  return (
    <button
      type="button"
      data-pad-back={back || undefined}
      onClick={onClick}
      className={cn("sever-garage-action", primary && "sever-garage-action-primary")}
    >
      {label}
    </button>
  );
}

function ShapePanel({ name, xf, onChange }: { name: string; xf: Xf; onChange: (patch: Partial<Xf>) => void }) {
  return (
    <div>
      <p className="mb-2 font-display text-sm tracking-wide">{name}</p>
      <Num label="X" value={xf.x} step={0.005} onChange={(x) => onChange({ x })} />
      <Num label="Y" value={xf.y} step={0.005} onChange={(y) => onChange({ y })} />
      <Num label="Z" value={xf.z} step={0.005} onChange={(z) => onChange({ z })} />
      <Num label="SX" value={xf.sx} step={0.005} min={0.05} max={4} onChange={(sx) => onChange({ sx })} />
      <Num label="SY" value={xf.sy} step={0.005} min={0.05} max={4} onChange={(sy) => onChange({ sy })} />
      <Num label="SZ" value={xf.sz} step={0.005} min={0.05} max={4} onChange={(sz) => onChange({ sz })} />
      <Num label="RX°" value={radToDeg(xf.rx)} step={0.25} min={-180} max={180} onChange={(d) => onChange({ rx: degToRad(d) })} />
      <Num label="RY°" value={radToDeg(xf.ry)} step={0.25} min={-180} max={180} onChange={(d) => onChange({ ry: degToRad(d) })} />
      <Num label="RZ°" value={radToDeg(xf.rz)} step={0.25} min={-180} max={180} onChange={(d) => onChange({ rz: degToRad(d) })} />
    </div>
  );
}

function HoldPanel({
  hold,
  onChange,
}: {
  hold: { arm: Euler3; fore: Euler3 };
  onChange: (which: "arm" | "fore", patch: Partial<Euler3>) => void;
}) {
  return (
    <div>
      <div className="mb-3">
        <p className="font-display text-[10px] tracking-[0.16em] text-muted">SHIELD HOLD</p>
      </div>
      <p className="mb-1 font-display text-[10px] tracking-[0.16em] text-muted">ARM</p>
      <Num label="RX°" value={radToDeg(hold.arm.rx)} step={1} min={-180} max={180} onChange={(d) => onChange("arm", { rx: degToRad(d) })} />
      <Num label="RY°" value={radToDeg(hold.arm.ry)} step={1} min={-180} max={180} onChange={(d) => onChange("arm", { ry: degToRad(d) })} />
      <Num label="RZ°" value={radToDeg(hold.arm.rz)} step={1} min={-180} max={180} onChange={(d) => onChange("arm", { rz: degToRad(d) })} />
      <p className="mt-3 mb-1 font-display text-[10px] tracking-[0.16em] text-muted">FOREARM</p>
      <Num label="RX°" value={radToDeg(hold.fore.rx)} step={1} min={-180} max={180} onChange={(d) => onChange("fore", { rx: degToRad(d) })} />
      <Num label="RY°" value={radToDeg(hold.fore.ry)} step={1} min={-180} max={180} onChange={(d) => onChange("fore", { ry: degToRad(d) })} />
      <Num label="RZ°" value={radToDeg(hold.fore.rz)} step={1} min={-180} max={180} onChange={(d) => onChange("fore", { rz: degToRad(d) })} />
    </div>
  );
}

function Num({
  label,
  value,
  onChange,
  step,
  min = -4,
  max = 4,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  step: number;
  min?: number;
  max?: number;
}) {
  return (
    <label className="mb-2 flex items-center gap-2">
      <span className="w-10 shrink-0 font-display text-[10px] tracking-wide text-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
      />
      <span className="w-14 text-right font-mono text-xs tabular-nums text-fg">
        {value.toFixed(step < 0.01 ? 3 : step < 1 ? 2 : 0)}
      </span>
    </label>
  );
}
