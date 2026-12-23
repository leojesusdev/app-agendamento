"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "agendabarber_theme";
const EVENT_NAME = "agendabarber-theme-change";

export function applyGlobalTheme(theme: "dark" | "light") {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("admin-light", theme === "light");
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: theme }));
}

export default function ThemeToggle({
  className = "",
}: {
  className?: string;
}) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const isLight =
      document.documentElement.classList.contains("admin-light") ||
      window.localStorage.getItem(STORAGE_KEY) === "light";
    const initial: "dark" | "light" = isLight ? "light" : "dark";
    setTheme(initial);
    document.documentElement.classList.toggle("admin-light", initial === "light");

    const onSync = (e: Event) => {
      const next = (e as CustomEvent<"dark" | "light">).detail;
      if (next === "dark" || next === "light") {
        setTheme(next);
      }
    };
    window.addEventListener(EVENT_NAME, onSync);
    return () => window.removeEventListener(EVENT_NAME, onSync);
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyGlobalTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
      title={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
      className={`min-h-[44px] min-w-[44px] rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] flex items-center justify-center transition shrink-0 ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="w-4 h-4 text-[var(--md-primary)]" />
      ) : (
        <Moon className="w-4 h-4 text-[var(--md-primary)]" />
      )}
    </button>
  );
}
