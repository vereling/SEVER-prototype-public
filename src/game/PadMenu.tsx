import { useEffect, useRef, type ReactNode } from "react";
import { readControllerPads, type ControllerPad } from "./dualsense";
import { input } from "./input";
import { MENU_BUTTONS, PAD_DOWN, PAD_LEFT, PAD_RIGHT, PAD_UP, menuCommand, menuIndex, sliderStep } from "./padMenu";

const controlSelector = [
  "button:not(:disabled)", "input[type=range]:not(:disabled)",
  "input[type=checkbox]:not(:disabled)", "select:not(:disabled)",
].join(",");

function sample() {
  const down = new Set<number>();
  let pad: ControllerPad | undefined;
  for (const candidate of readControllerPads() ?? []) {
    if (!candidate) continue;
    let used = false;
    for (const k of MENU_BUTTONS) {
      const button = candidate.buttons[k];
      if (!button?.pressed && (button?.value ?? 0) < 0.5) continue;
      down.add(k);
      used = true;
    }
    if (used) pad = candidate;
  }
  return { down, pad };
}

function liveControls(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(controlSelector)].filter(el =>
    el.getClientRects().length > 0 && !el.closest('[hidden],[inert],[aria-hidden="true"]') &&
    el.getAttribute("aria-disabled") !== "true" && !el.hasAttribute("data-pad-skip"));
}

function adjust(control: HTMLElement, dir: number) {
  if (control instanceof HTMLSelectElement) {
    const index = Math.max(0, Math.min(control.options.length - 1, control.selectedIndex + dir));
    if (index !== control.selectedIndex && !control.options[index]?.disabled) {
      control.selectedIndex = index;
      control.dispatchEvent(new Event("change", { bubbles: true }));
    }
  } else if (control instanceof HTMLInputElement && control.type === "range") {
    const next = sliderStep(control.valueAsNumber, Number(control.min), Number(control.max), Number(control.step), dir);
    if (next === control.valueAsNumber) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(control, String(next));
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

/** Shared X/○ menu routing, independent of remappable in-arena actions. */
export function PadMenu({ active, children }: { active: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    // A held Cross from the last screen must not select anything on this one.
    let previous = sample().down;
    let restoreFocus = (readControllerPads() ?? []).some(Boolean);
    let selected: HTMLElement | undefined;
    let held = -1;
    let repeatAt = 0;
    let frame = 0;
    const clearFocus = () => {
      if (selected) delete selected.dataset.pad;
      selected = undefined;
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const host = root.current;
      if (!host) return;
      const { down, pad } = sample();
      const edge = (button: number) => down.has(button) && !previous.has(button);
      const command = menuCommand(down, previous);
      const directional = [PAD_UP, PAD_DOWN, PAD_LEFT, PAD_RIGHT].find(k => down.has(k)) ?? -1;
      let move = -1;
      if (directional < 0) held = -1;
      else if (edge(directional) || (directional === held && now >= repeatAt)) {
        repeatAt = now + (directional === held ? 95 : 300);
        held = directional;
        move = directional;
      }
      previous = down;
      if ((!command && move < 0 && !restoreFocus) || document.hidden || !document.hasFocus()) return;
      // Input capture has first refusal during a deliberate rebind. Circle cancels
      // capture in Input.sample on that edge; the button cannot also leave the page.
      if (input.listening || input.consumePadBindCancel()) return;
      restoreFocus = false;
      const items = liveControls(host);
      if (!items.length) { clearFocus(); return; }
      if (command === "back") {
        const back = items.find(el => el.hasAttribute("data-pad-back"));
        if (back) { input.menuFeedback("select", pad); back.click(); restoreFocus = true; }
        return;
      }
      const focused = items.find(el => el === document.activeElement);
      const defaultItem = items.find(el => el.hasAttribute("data-pad-default")) ?? items[0]!;
      const existing = selected && items.includes(selected) ? selected : undefined;
      let current = focused ?? existing ?? defaultItem;
      const goesAcross = move === PAD_LEFT || move === PAD_RIGHT;
      const adjusts = current instanceof HTMLSelectElement
        || (current instanceof HTMLInputElement && current.type === "range");
      if (move >= 0) {
        if (goesAcross && adjusts) adjust(current, move === PAD_LEFT ? -1 : 1);
        else current = items[menuIndex(items.indexOf(current), items.length, move === PAD_UP || move === PAD_LEFT ? -1 : 1)]!;
        input.menuFeedback("menu", pad);
      }
      if (selected !== current) {
        clearFocus();
        selected = current;
      }
      current.dataset.pad = "1";
      current.focus({ preventScroll: true });
      if (move >= 0 || command) current.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (command === "confirm") {
        if (!adjusts || current instanceof HTMLButtonElement || (current instanceof HTMLInputElement && current.type === "checkbox")) {
          current.click();
          restoreFocus = true;
          input.menuFeedback("select", pad);
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); clearFocus(); };
  }, [active]);
  return <div ref={root} className="contents">{children}</div>;
}

export function PadMenuLegend({ canGoBack = true }: { canGoBack?: boolean }) {
  return <p className="sever-menu-legend" aria-label={canGoBack ? "Cross Confirm, Circle Back" : "Cross Confirm"}>
    <span><b aria-hidden="true">×</b> Confirm</span>
    {canGoBack && <span><b aria-hidden="true">○</b> Back</span>}
  </p>;
}
