import { useCallback, useState } from "react";

export interface Settings {
  theme: "light" | "dark" | "system";
  refreshInterval: number;
  favorites: string[];
  cpuAlertThreshold: number;
  ramAlertThreshold: number;
}

const DEFAULT: Settings = {
  theme: "system",
  refreshInterval: 2000,
  favorites: [],
  cpuAlertThreshold: 90,
  ramAlertThreshold: 90,
};

function load(): Settings {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem("sm_settings") ?? "{}") };
  } catch {
    return DEFAULT;
  }
}

function persist(s: Settings) {
  localStorage.setItem("sm_settings", JSON.stringify(s));
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      persist(next);
      return next;
    });
  }, []);

  return { settings, update };
}
