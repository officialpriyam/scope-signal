import { useSyncExternalStore } from "react";
import { Play, Pause } from "lucide-react";

const query = "(prefers-reduced-motion: reduce)";
function enabled() {
  const choice = document.documentElement.dataset.motion;
  return choice ? choice === "on" : !window.matchMedia(query).matches;
}
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  window.addEventListener("scope-motion", notify);
  return () => {
    media.removeEventListener("change", notify);
    window.removeEventListener("scope-motion", notify);
  };
}
export function useMotion() {
  return useSyncExternalStore(subscribe, enabled, () => false);
}
export function MotionToggle() {
  const active = useMotion();
  const label = active ? "Pause animations" : "Enable animations";
  return (
    <button
      className="motionToggle"
      type="button"
      title={label}
      aria-label={label}
      onClick={() => {
        const choice = active ? "off" : "on";
        document.documentElement.dataset.motion = choice;
        try {
          window.localStorage.setItem("scope-motion", choice);
        } catch {}
        window.dispatchEvent(new Event("scope-motion"));
      }}
    >
      {active ? <Pause /> : <Play />}
      <span>Animations {active ? "on" : "off"}</span>
    </button>
  );
}
