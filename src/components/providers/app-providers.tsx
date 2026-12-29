"use client";

import { MotionConfig } from "motion/react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";

export type ThemeMode = "light" | "dark";
export type AccentPreset = "navy" | "maroon" | "emerald" | "indigo";

interface ThemeContextValue {
  theme: ThemeMode;
  accent: AccentPreset;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentPreset) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const useAppTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useAppTheme must be used within AppProviders");
  }
  return ctx;
};

export const AppProviders = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [accent, setAccentState] = useState<AccentPreset>("navy");

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("simpes_theme") as ThemeMode | null;
    const savedAccent = window.localStorage.getItem("simpes_accent") as AccentPreset | null;
    if (savedTheme === "light" || savedTheme === "dark") setThemeState(savedTheme);
    if (savedAccent && ["navy", "maroon", "emerald", "indigo"].includes(savedAccent)) {
      setAccentState(savedAccent);
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-accent", accent);
    window.localStorage.setItem("simpes_theme", theme);
    window.localStorage.setItem("simpes_accent", accent);
  }, [theme, accent]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const toggleTheme = () => setThemeState((prev) => (prev === "light" ? "dark" : "light"));

  return (
    <ThemeContext.Provider
      value={{
        theme,
        accent,
        setTheme: setThemeState,
        setAccent: setAccentState,
        toggleTheme,
      }}
    >
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster position="top-center" theme={theme} richColors closeButton />
      </MotionConfig>
    </ThemeContext.Provider>
  );
};
