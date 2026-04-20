import { createContext, useContext } from "react";
import { Settings } from "../hooks/useSettings";

interface SettingsContextType {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export const SettingsContext = createContext<SettingsContextType>({
  settings: { theme: "system", refreshInterval: 2000, favorites: [], cpuAlertThreshold: 90, ramAlertThreshold: 90 },
  update: () => {},
});

export const useSettingsContext = () => useContext(SettingsContext);
