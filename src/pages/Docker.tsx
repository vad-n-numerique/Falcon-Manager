import { useEffect, useRef, useState } from "react";
import { startContainer, stopContainer, restartContainer, removeContainer, getContainerLogs } from "../lib/tauri";
import { useDataContext } from "../context/DataContext";
import { useDebounce } from "../hooks/useDebounce";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import ErrorBanner from "../components/ErrorBanner";
import { useToast } from "../context/ToastContext";

type StateFilter = "all" | "running" | "stopped";

export default function Docker() {
  const { containers, containersLoading, containersError, refreshContainers } = useDataContext();
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [logs, setLogs] = useState<Record<string, string | null>>({});
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const searchRef = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    "/": (e) => { e.preventDefault(); searchRef.current?.focus(); },
    "r": (e) => { if (!(e.target as HTMLElement).matches("input,textarea")) refreshContainers(); },
    "R": (e) => { if (!(e.target as HTMLElement).matches("input,textarea")) refreshContainers(); },
  });

  useEffect(() => {
    refreshContainers();
    const onVisible = () => { if (!document.hidden) refreshContainers(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const activeError = error ?? containersError;

  const runAction = async (fn: (id: string) => Promise<void>, id: string, label: string) => {
    setPending((prev) => new Set(prev).add(id));
    try {
      await fn(id);
      await refreshContainers();
      setError(null);
      showToast(`${label} : ${id.slice(0, 12)}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setPending((prev) => { const n = new Set(prev); n.delete(id); return n; });
    }
  };

  const toggleLogs = async (id: string) => {
    if (id in logs) {
      setLogs((prev) => { const n = { ...prev }; delete n[id]; return n; });
      return;
    }
    await fetchLogs(id);
  };

  const fetchLogs = async (id: string) => {
    setLogs((prev) => ({ ...prev, [id]: null }));
    try {
      const content = await getContainerLogs(id);
      setLogs((prev) => ({ ...prev, [id]: content }));
    } catch (e) {
      setError(String(e));
      setLogs((prev) => { const n = { ...prev }; delete n[id]; return n; });
    }
  };

  const filtered = containers.filter((c) => {
    if (stateFilter === "running" && c.state !== "running") return false;
    if (stateFilter === "stopped" && c.state === "running") return false;
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      if (!c.name.toLowerCase().includes(q) && !c.image.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Docker</h1>

      {activeError && <ErrorBanner message={activeError} onDismiss={() => setError(null)} />}

      <input
        ref={searchRef}
        className="mb-3 w-full px-3 py-2 rounded border-theme bg-background text-sm"
        placeholder="Rechercher un conteneur… (/ pour cibler, R pour rafraîchir)"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Rechercher un conteneur"
      />

      <div className="filter-bar mb-3">
        <div className="filter-group" role="group" aria-label="Filtre par état">
          {(["all", "running", "stopped"] as StateFilter[]).map((s) => (
            <button
              key={s}
              className={`filter-pill ${stateFilter === s ? "filter-pill-active" : ""}`}
              onClick={() => setStateFilter(s)}
              aria-pressed={stateFilter === s}
            >
              {s === "all" ? "Tous" : s === "running" ? "En cours" : "Arrêtés"}
            </button>
          ))}
        </div>
      </div>

      {containersLoading && containers.length === 0 ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground">Aucun conteneur trouvé.</p>
      ) : (
        <div className="space-y-1">
          {filtered.map((c) => {
            const isLoading = pending.has(c.id);
            const logsOpen = c.id in logs;
            return (
              <div key={c.id} className="rounded-lg border-theme bg-card">
                <div className="flex items-center gap-3 p-3">
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${c.state === "running" ? "bg-green-500" : "bg-gray-400"}`}
                    role="img"
                    aria-label={`État : ${c.state}`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.image} — {c.status}
                      {c.ports && <span className="ml-2 text-xs opacity-70">[{c.ports}]</span>}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0" role="group" aria-label={`Actions pour ${c.name}`}>
                    <button className="btn-logs" onClick={() => toggleLogs(c.id)} disabled={isLoading}
                      aria-expanded={logsOpen} aria-label={logsOpen ? "Fermer les logs" : "Voir les logs"}>
                      {logsOpen ? "▲ Logs" : "▼ Logs"}
                    </button>
                    <button
                      className={`btn-action ${c.state === "running" ? "btn-stop" : "btn-start"}`}
                      onClick={() => runAction(c.state === "running" ? stopContainer : startContainer, c.id, c.state === "running" ? "Arrêté" : "Démarré")}
                      disabled={isLoading}
                      aria-label={c.state === "running" ? `Arrêter ${c.name}` : `Démarrer ${c.name}`}
                    >
                      {isLoading ? <span className="spinner" aria-hidden="true" /> : c.state === "running" ? "Stop" : "Start"}
                    </button>
                    <button className="btn-action btn-restart"
                      onClick={() => runAction(restartContainer, c.id, "Redémarré")}
                      disabled={isLoading} aria-label={`Redémarrer ${c.name}`}>
                      {isLoading ? <span className="spinner" aria-hidden="true" /> : "Restart"}
                    </button>
                    {confirmRemove === c.id ? (
                      <>
                        <span className="text-xs flex items-center text-red-500 font-medium">Confirmer ?</span>
                        <button className="btn-action btn-stop" onClick={() => { setConfirmRemove(null); runAction(removeContainer, c.id, "Supprimé"); }}
                          aria-label="Confirmer la suppression">Oui</button>
                        <button className="btn-action btn-remove" onClick={() => setConfirmRemove(null)}
                          aria-label="Annuler la suppression">Non</button>
                      </>
                    ) : (
                      <button className="btn-action btn-remove" onClick={() => setConfirmRemove(c.id)}
                        disabled={isLoading} aria-label={`Supprimer ${c.name}`}>
                        {isLoading ? <span className="spinner" aria-hidden="true" /> : "Remove"}
                      </button>
                    )}
                  </div>
                </div>
                {logsOpen && (
                  <div>
                    <div className="flex items-center justify-end gap-2 px-3 py-1" style={{ borderTop: "1px solid var(--border)" }}>
                      <button className="btn-logs text-xs" onClick={() => fetchLogs(c.id)}
                        disabled={logs[c.id] === null} aria-label="Rafraîchir les logs">
                        ↺ Rafraîchir
                      </button>
                    </div>
                    <pre className="log-panel" role="log" aria-label={`Logs de ${c.name}`}>
                      {logs[c.id] === null ? "Chargement des logs…" : logs[c.id] || "Aucun log disponible."}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
