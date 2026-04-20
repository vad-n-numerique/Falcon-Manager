import { useEffect, useRef, useState } from "react";
import {
  startService,
  stopService,
  restartService,
  enableService,
  disableService,
  getServiceLogs,
} from "../lib/tauri";
import { useDataContext } from "../context/DataContext";
import { useSettingsContext } from "../context/SettingsContext";
import { useDebounce } from "../hooks/useDebounce";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { getKnownService, categoryColor, ServiceCategory } from "../lib/knownServices";
import ErrorBanner from "../components/ErrorBanner";
import { useToast } from "../context/ToastContext";

const ITEMS_PER_PAGE = 50;

type StatusFilter = "all" | "active" | "inactive" | "failed" | "favorites";
type SortKey = "name-asc" | "name-desc" | "active-first" | "failed-first" | "category";

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: "Tous",
  active: "Actifs",
  inactive: "Inactifs",
  failed: "Erreurs",
  favorites: "★ Favoris",
};

const SORT_LABELS: Record<SortKey, string> = {
  "name-asc":     "Nom A → Z",
  "name-desc":    "Nom Z → A",
  "active-first": "Actifs en premier",
  "failed-first": "Erreurs en premier",
  "category":     "Par catégorie",
};

const STATUS_ORDER: Record<string, number> = { active: 0, failed: 1, inactive: 2 };

const STATUS_DOT: Record<string, string> = {
  active:   "bg-green-500",
  inactive: "bg-gray-400",
  failed:   "bg-red-500",
};

const CATEGORIES: Array<{ value: ServiceCategory | "all"; label: string }> = [
  { value: "all",       label: "Toutes catégories" },
  { value: "web",       label: "Web" },
  { value: "database",  label: "Base de données" },
  { value: "cache",     label: "Cache" },
  { value: "container", label: "Container" },
  { value: "vcs",       label: "VCS" },
  { value: "system",    label: "Système" },
  { value: "other",     label: "Autre" },
];

export default function Services() {
  const { services, servicesLoading, servicesError, refreshServices } = useDataContext();
  const { settings, update: updateSettings } = useSettingsContext();
  const { showToast } = useToast();
  const [search, setSearch]           = useState("");
  const debouncedSearch               = useDebounce(search, 200);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | "all">("all");
  const [enabledOnly, setEnabledOnly] = useState(false);
  const [sortKey, setSortKey]         = useState<SortKey>("name-asc");
  const [page, setPage]               = useState(0);
  const [error, setError]             = useState<string | null>(null);
  const [pending, setPending]         = useState<Set<string>>(new Set());
  const [logs, setLogs]               = useState<Record<string, string | null>>({});
  const searchRef                     = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    "/": (e) => { e.preventDefault(); searchRef.current?.focus(); },
    "r": (e) => { if (!(e.target as HTMLElement).matches("input,textarea")) refreshServices(); },
    "R": (e) => { if (!(e.target as HTMLElement).matches("input,textarea")) refreshServices(); },
  });

  useEffect(() => {
    refreshServices();
    const onVisible = () => { if (!document.hidden) refreshServices(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Remettre à la page 0 dès qu'un filtre ou le tri change
  useEffect(() => { setPage(0); }, [debouncedSearch, statusFilter, categoryFilter, enabledOnly, sortKey]);

  const activeError = error ?? servicesError;

  // ── Filtrage ───────────────────────────────────────────────────────────
  const filtered = services.filter((s) => {
    if (statusFilter === "favorites" && !settings.favorites.includes(s.name)) return false;
    if (statusFilter !== "all" && statusFilter !== "favorites" && s.status !== statusFilter) return false;
    if (enabledOnly && !s.enabled) return false;

    if (categoryFilter !== "all") {
      const known = getKnownService(s.name);
      if (!known || known.category !== categoryFilter) return false;
    }

    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      const known = getKnownService(s.name);
      const label = known?.label.toLowerCase() ?? "";
      if (
        !s.name.toLowerCase().includes(q) &&
        !s.description.toLowerCase().includes(q) &&
        !label.includes(q)
      ) return false;
    }

    return true;
  });

  // ── Tri ────────────────────────────────────────────────────────────────
  const sorted = [...filtered].sort((a, b) => {
    switch (sortKey) {
      case "name-asc":     return a.name.localeCompare(b.name);
      case "name-desc":    return b.name.localeCompare(a.name);
      case "active-first": return (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      case "failed-first": {
        const fa = a.status === "failed" ? 0 : a.status === "active" ? 1 : 2;
        const fb = b.status === "failed" ? 0 : b.status === "active" ? 1 : 2;
        return fa - fb;
      }
      case "category": {
        const ca = getKnownService(a.name)?.category ?? "zzz";
        const cb = getKnownService(b.name)?.category ?? "zzz";
        return ca.localeCompare(cb) || a.name.localeCompare(b.name);
      }
    }
  });

  const totalPages = Math.ceil(sorted.length / ITEMS_PER_PAGE);
  const paginated  = sorted.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE);

  // ── Actions ────────────────────────────────────────────────────────────
  const runAction = async (fn: (name: string) => Promise<void>, name: string, label: string) => {
    setPending((prev) => new Set(prev).add(name));
    try {
      await fn(name);
      await refreshServices();
      setError(null);
      showToast(`${label} : ${name}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setPending((prev) => { const n = new Set(prev); n.delete(name); return n; });
    }
  };

  const toggleLogs = async (name: string) => {
    if (name in logs) {
      setLogs((prev) => { const n = { ...prev }; delete n[name]; return n; });
      return;
    }
    await fetchLogs(name);
  };

  const fetchLogs = async (name: string) => {
    setLogs((prev) => ({ ...prev, [name]: null }));
    try {
      const content = await getServiceLogs(name, 200);
      setLogs((prev) => ({ ...prev, [name]: content }));
    } catch (e) {
      setError(String(e));
      setLogs((prev) => { const n = { ...prev }; delete n[name]; return n; });
    }
  };

  const toggleFavorite = (name: string) => {
    const favs = settings.favorites.includes(name)
      ? settings.favorites.filter((f) => f !== name)
      : [...settings.favorites, name];
    updateSettings({ favorites: favs });
  };

  const hasActiveFilters =
    statusFilter !== "all" || categoryFilter !== "all" || enabledOnly;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Services systemd</h1>

      {activeError && <ErrorBanner message={activeError} onDismiss={() => setError(null)} />}

      {/* Barre de recherche */}
      <input
        ref={searchRef}
        className="mb-3 w-full px-3 py-2 rounded border-theme bg-background text-sm"
        placeholder="Rechercher un service… (/ pour cibler, R pour rafraîchir)"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Rechercher un service"
      />

      {/* Barre de filtres & tri */}
      <div className="filter-bar">
        {/* Filtre statut */}
        <div className="filter-group" role="group" aria-label="Filtre par statut">
          {(Object.keys(STATUS_LABELS) as StatusFilter[]).map((s) => (
            <button
              key={s}
              className={`filter-pill ${statusFilter === s ? "filter-pill-active" : ""}`}
              onClick={() => setStatusFilter(s)}
              aria-pressed={statusFilter === s}
            >
              {s !== "all" && (
                <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${STATUS_DOT[s]}`} />
              )}
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        {/* Filtre catégorie */}
        <select
          className="filter-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ServiceCategory | "all")}
          aria-label="Filtre par catégorie"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>

        {/* Activés seulement */}
        <label className="filter-toggle" aria-label="Afficher uniquement les services activés au démarrage">
          <input
            type="checkbox"
            checked={enabledOnly}
            onChange={(e) => setEnabledOnly(e.target.checked)}
            className="mr-1.5"
          />
          <span className="text-xs">Activés seulement</span>
        </label>

        {/* Tri */}
        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-xs text-muted-foreground">Trier :</span>
          <select
            className="filter-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Ordre de tri"
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>{SORT_LABELS[k]}</option>
            ))}
          </select>
        </div>

        {/* Réinitialiser les filtres */}
        {hasActiveFilters && (
          <button
            className="filter-reset"
            onClick={() => { setStatusFilter("all"); setCategoryFilter("all"); setEnabledOnly(false); }}
            aria-label="Réinitialiser les filtres"
          >
            ✕ Réinitialiser
          </button>
        )}
      </div>

      {servicesLoading && services.length === 0 ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : sorted.length === 0 ? (
        <p className="text-muted-foreground">Aucun service trouvé.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-3">
            {sorted.length} service{sorted.length > 1 ? "s" : ""}
            {hasActiveFilters && ` (filtrés sur ${services.length})`}
            {totalPages > 1 && ` — page ${page + 1} / ${totalPages}`}
          </p>

          <div className="space-y-1">
            {paginated.map((s) => {
              const isLoading = pending.has(s.name);
              const logsOpen  = s.name in logs;
              const known     = getKnownService(s.name);
              return (
                <div key={s.name} className="rounded-lg border-theme bg-card">
                  <div className="flex items-center gap-3 p-3">
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${STATUS_DOT[s.status] ?? "bg-orange-400"}`}
                      role="img"
                      aria-label={`Statut : ${s.status}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {known ? (
                          <>
                            <span className={`font-semibold ${categoryColor(known.category)}`}>{known.label}</span>
                            <span className="text-muted-foreground ml-1 font-normal">({s.name})</span>
                          </>
                        ) : s.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{s.description}</p>
                    </div>

                    {s.enabled && <span className="badge-enabled">activé</span>}

                    <button
                      className="text-base leading-none shrink-0"
                      style={{ color: settings.favorites.includes(s.name) ? "#eab308" : "var(--muted-foreground)", background: "none" }}
                      onClick={() => toggleFavorite(s.name)}
                      aria-label={settings.favorites.includes(s.name) ? `Retirer ${s.name} des favoris` : `Ajouter ${s.name} aux favoris`}
                      title={settings.favorites.includes(s.name) ? "Retirer des favoris" : "Ajouter aux favoris"}
                    >
                      {settings.favorites.includes(s.name) ? "★" : "☆"}
                    </button>

                    <div className="flex gap-1 shrink-0" role="group" aria-label={`Actions pour ${s.name}`}>
                      <button className="btn-logs" onClick={() => toggleLogs(s.name)} disabled={isLoading}
                        aria-expanded={logsOpen} aria-label={logsOpen ? "Fermer les logs" : "Voir les logs"}>
                        {logsOpen ? "▲ Logs" : "▼ Logs"}
                      </button>
                      <button
                        className={`btn-action ${s.status === "active" ? "btn-stop" : "btn-start"}`}
                        onClick={() => runAction(s.status === "active" ? stopService : startService, s.name, s.status === "active" ? "Arrêté" : "Démarré")}
                        disabled={isLoading}
                        aria-label={s.status === "active" ? `Arrêter ${s.name}` : `Démarrer ${s.name}`}
                      >
                        {isLoading ? <span className="spinner" aria-hidden="true" /> : s.status === "active" ? "Stop" : "Start"}
                      </button>
                      <button className="btn-action btn-restart" onClick={() => runAction(restartService, s.name, "Redémarré")}
                        disabled={isLoading} aria-label={`Redémarrer ${s.name}`}>
                        {isLoading ? <span className="spinner" aria-hidden="true" /> : "Restart"}
                      </button>
                      <button
                        className={`btn-action ${s.enabled ? "btn-stop" : "btn-start"}`}
                        onClick={() => runAction(s.enabled ? disableService : enableService, s.name, s.enabled ? "Désactivé" : "Activé")}
                        disabled={isLoading}
                        aria-label={s.enabled ? `Désactiver ${s.name}` : `Activer ${s.name}`}>
                        {s.enabled ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>

                  {logsOpen && (
                    <div>
                      <div className="flex items-center justify-end gap-2 px-3 py-1" style={{ borderTop: "1px solid var(--border)" }}>
                        <button className="btn-logs text-xs" onClick={() => fetchLogs(s.name)}
                          disabled={logs[s.name] === null} aria-label="Rafraîchir les logs">
                          ↺ Rafraîchir
                        </button>
                      </div>
                      <pre className="log-panel" role="log" aria-label={`Logs de ${s.name}`}>
                        {logs[s.name] === null ? "Chargement des logs…" : logs[s.name] || "Aucun log disponible."}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-4 mt-4 pt-3 border-t border-theme" aria-label="Pagination">
              <button className="btn-page" onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0} aria-label="Page précédente">← Précédent</button>
              <span className="text-sm text-muted-foreground" aria-live="polite">{page + 1} / {totalPages}</span>
              <button className="btn-page" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page === totalPages - 1} aria-label="Page suivante">Suivant →</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
