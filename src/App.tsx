import { useEffect } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Services from "./pages/Services";
import Docker from "./pages/Docker";
import Databases from "./pages/Databases";
import Settings from "./pages/Settings";
import { SettingsContext } from "./context/SettingsContext";
import { DataProvider } from "./context/DataContext";
import { useSettings } from "./hooks/useSettings";
import "./App.css";

const nav = [
  { to: "/", label: "Dashboard" },
  { to: "/services", label: "Services" },
  { to: "/docker", label: "Docker" },
  { to: "/databases", label: "Bases de données" },
  { to: "/settings", label: "Paramètres" },
];

export default function App() {
  const { settings, update } = useSettings();

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove("light", "dark");
    if (settings.theme !== "system") html.classList.add(settings.theme);
  }, [settings.theme]);

  return (
    <SettingsContext.Provider value={{ settings, update }}>
      <DataProvider>
        <BrowserRouter>
          <div className="flex h-screen bg-background text-foreground">
            <aside className="w-52 border-r-theme flex flex-col py-4 px-2 gap-1" role="navigation" aria-label="Menu principal">
              <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Service Manager
              </p>
              {nav.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded text-sm transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted text-muted-foreground hover:text-foreground"
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </aside>
            <main className="flex-1 overflow-auto" role="main">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/services" element={<Services />} />
                <Route path="/docker" element={<Docker />} />
                <Route path="/databases" element={<Databases />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </DataProvider>
    </SettingsContext.Provider>
  );
}
