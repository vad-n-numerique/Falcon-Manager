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

      {settings.favorites.length > 0 && (
        <div className="settings-card">
          <h2 className="settings-section-title">Favoris</h2>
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
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-6">
        Les paramètres sont sauvegardés automatiquement dans le stockage local.
      </p>
    </div>
  );
}
