import { useSettingsContext } from "../context/SettingsContext";

const INTERVALS = [
  { label: "1 seconde", value: 1000 },
  { label: "2 secondes", value: 2000 },
  { label: "5 secondes", value: 5000 },
  { label: "10 secondes", value: 10000 },
];

export default function Settings() {
  const { settings, update } = useSettingsContext();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Paramètres</h1>

      <div className="settings-card">
        <h2 className="settings-section-title">Apparence</h2>
        <div className="settings-row">
          <label className="settings-label" htmlFor="theme">Thème</label>
          <select
            id="theme"
            className="settings-select"
            value={settings.theme}
            onChange={(e) => update({ theme: e.target.value as "light" | "dark" | "system" })}
          >
            <option value="system">Système (automatique)</option>
            <option value="light">Clair</option>
            <option value="dark">Sombre</option>
          </select>
        </div>
      </div>

      <div className="settings-card">
        <h2 className="settings-section-title">Performances</h2>
        <div className="settings-row">
          <label className="settings-label" htmlFor="interval">
            Intervalle de rafraîchissement
          </label>
          <select
            id="interval"
            className="settings-select"
            value={settings.refreshInterval}
            onChange={(e) => update({ refreshInterval: Number(e.target.value) })}
          >
            {INTERVALS.map((i) => (
              <option key={i.value} value={i.value}>{i.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="settings-card">
        <h2 className="settings-section-title">Notifications</h2>
        <div className="settings-row mb-3">
          <label className="settings-label" htmlFor="cpu-threshold">
            Alerte CPU (%)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="cpu-threshold"
              type="range" min={50} max={100} step={5}
              value={settings.cpuAlertThreshold}
              onChange={(e) => update({ cpuAlertThreshold: Number(e.target.value) })}
              className="w-32"
              style={{ border: "none", padding: 0, background: "transparent" }}
            />
            <span className="text-sm w-10 text-right">{settings.cpuAlertThreshold}%</span>
          </div>
        </div>
        <div className="settings-row">
          <label className="settings-label" htmlFor="ram-threshold">
            Alerte RAM (%)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="ram-threshold"
              type="range" min={50} max={100} step={5}
              value={settings.ramAlertThreshold}
              onChange={(e) => update({ ramAlertThreshold: Number(e.target.value) })}
              className="w-32"
              style={{ border: "none", padding: 0, background: "transparent" }}
            />
            <span className="text-sm w-10 text-right">{settings.ramAlertThreshold}%</span>
          </div>
        </div>
      </div>

      <div className="settings-card">
        <h2 className="settings-section-title">Favoris</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Ajoutez des favoris depuis la page Services en cliquant sur l'étoile ☆ à côté d'un service.
          Utilisez ensuite le filtre <strong>★ Favoris</strong> pour les retrouver rapidement.
        </p>
        {settings.favorites.length > 0 ? (
          <div className="space-y-1">
            {settings.favorites.map((f) => (
              <div key={f} className="flex items-center justify-between text-sm">
                <span>{f}</span>
                <button
                  className="btn-action btn-stop"
                  onClick={() =>
                    update({ favorites: settings.favorites.filter((x) => x !== f) })
                  }
                  aria-label={`Retirer ${f} des favoris`}
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground mt-6">
        Les paramètres sont sauvegardés automatiquement dans le stockage local.
      </p>
    </div>
  );
}
