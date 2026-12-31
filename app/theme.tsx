import { Sun, Moon } from "lucide-react";
export function Theme() {
  return (
    <button
      className="themeSwitch"
      aria-label="Toggle light and dark mode"
      title="Toggle light and dark mode"
      type="button"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try {
          localStorage.setItem("scope-theme", next);
        } catch {}
      }}
    >
      <Sun />
      <Moon />
    </button>
  );
}
