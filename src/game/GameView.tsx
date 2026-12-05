import { Component, useEffect, useLayoutEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { GameEngine } from "./engine";
import { Overlay } from "./overlay";
import { Garage } from "./GarageView";
import { crash as reportCrash } from "./session";
import { useGameStore } from "./store";
import { cn } from "@/lib/utils";

class OverlayGuard extends Component<{ engine: GameEngine | null; children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: Error, info: ErrorInfo) {
    reportCrash(err, "overlay");
    console.error(err, info);
  }
  render() {
    if (this.state.failed) return null;
    return <Overlay engine={this.props.engine} />;
  }
}

export function GameView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [bootError, setBootError] = useState(false);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const screen = useGameStore((s) => s.screen);
  const [garageKept, setGarageKept] = useState(false);

  useEffect(() => {
    if (screen === "garage") setGarageKept(true);
  }, [screen]);

  useLayoutEffect(() => {
    useGameStore.getState().setHud({ screen: "title", bootBlack: true, bootLoad: 0, bootStage: "Preparing game" });
    const boot = document.getElementById("sever-boot");
    const fill = document.getElementById("sever-boot-fill");
    const progress = document.getElementById("sever-boot-progress");
    const stage = document.getElementById("sever-boot-stage");
    if (!boot || !fill) return;
    let removal: number | undefined;
    boot.classList.remove("sever-boot-out");
    const apply = (load: number, done: boolean, label: string) => {
      // The engine only advances this after a real preparation stage completes.
      const pct = (done ? 1 : Math.min(0.99, Math.max(0, load))) * 100;
      fill.style.width = `${pct}%`;
      progress?.setAttribute("aria-valuenow", String(Math.round(pct)));
      if (stage) stage.textContent = label;
      if (!done) {
        if (removal !== undefined) window.clearTimeout(removal);
        removal = undefined;
        boot.classList.remove("sever-boot-out");
        return;
      }
      if (removal !== undefined) return;
      boot.classList.add("sever-boot-out");
      removal = window.setTimeout(() => boot.remove(), 220);
    };
    const state = useGameStore.getState();
    apply(state.bootLoad, !state.bootBlack, state.bootStage);
    const unsubscribe = useGameStore.subscribe((s) => apply(s.bootLoad, !s.bootBlack, s.bootStage));
    return () => { unsubscribe(); if (removal !== undefined) window.clearTimeout(removal); };
  }, [attempt]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    let eng: GameEngine | undefined;
    setEngine(null);
    setBootError(false);
    const fail = (err: unknown) => {
      if (!active) return;
      reportCrash(err, "preparation");
      console.error(err);
      useGameStore.getState().setHud({ bootBlack: true, bootStage: "Preparation failed" });
      setBootError(true);
    };
    try {
      eng = new GameEngine(canvas);
      const current = eng;
      void current.ready.then(() => {
        if (!active) return;
        window.__sever = current;
        setEngine(current);
      }).catch(fail);
    } catch (err) { fail(err); }
    return () => {
      active = false;
      eng?.dispose();
      if (window.__sever === eng) delete window.__sever;
    };
  }, [attempt]);

  return (
    <main className="game-root relative h-dvh w-full overflow-hidden bg-bg">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        className={cn(
          "absolute inset-0 size-full touch-none outline-none",
          screen === "garage" && "invisible pointer-events-none",
        )}
        onContextMenu={(e) => e.preventDefault()}
      />
      {screen !== "garage" && <OverlayGuard engine={engine} />}
      {bootError && (
        <div className="sever-boot-error" role="alert">
          <p>Game preparation failed. Check WebGL support, then try again.</p>
          <button type="button" className="min-h-11 rounded border border-fg px-6 py-2" onClick={() => setAttempt((n) => n + 1)}>Retry preparation</button>
        </div>
      )}
      {garageKept && (
        <div className={cn("absolute inset-0 z-30", screen !== "garage" && "hidden pointer-events-none")}>
          <Garage active={screen === "garage"} onClose={() => engine?.toTitle()} />
        </div>
      )}
    </main>
  );
}
