import { useEffect } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Services from "./pages/Services";
import Docker from "./pages/Docker";
import Databases from "./pages/Databases";
import Settings from "./pages/Settings";
import { SettingsContext } from "./context/SettingsContext";
import { DataProvider, useDataContext } from "./context/DataContext";
import { ToastProvider } from "./context/ToastContext";
import { useSettings } from "./hooks/useSettings";
import "./App.css";

function Sidebar() {
  const { failedServicesCount, stoppedContainersCount } = useDataContext();
  const nav = [
    { to: "/", label: "Dashboard", badge: 0 },
    { to: "/services", label: "Services", badge: failedServicesCount },
    { to: "/docker", label: "Docker", badge: stoppedContainersCount },
    { to: "/databases", label: "Bases de données", badge: 0 },
    { to: "/settings", label: "Paramètres", badge: 0 },
  ];
  return (
    <aside className="w-52 border-r-theme flex flex-col py-4 px-2 gap-1" role="navigation" aria-label="Menu principal">
      <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
        Service Manager
      </p>
      {nav.map(({ to, label, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `px-3 py-2 rounded text-sm transition-colors flex items-center justify-between ${
              isActive
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`
          }
        >
          <span>{label}</span>
          {badge > 0 && (
            <span className="text-[0.6rem] font-bold px-1.5 py-0.5 rounded-full bg-red-500 text-white leading-none">
              {badge}
            </span>
          )}
        </NavLink>
      ))}
    </aside>
  );
}

export default function App() {
  const { settings, update } = useSettings();

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove("light", "dark");
    if (settings.theme !== "system") html.classList.add(settings.theme);
  }, [settings.theme]);

  return (
    <SettingsContext.Provider value={{ settings, update }}>
      <ToastProvider>
      <DataProvider>
        <BrowserRouter>
          <div className="flex h-screen bg-background text-foreground">
            <Sidebar />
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
      </ToastProvider>
    </SettingsContext.Provider>
  );
}
