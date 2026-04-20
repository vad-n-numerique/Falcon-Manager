import { useEffect, useState } from "react";
import { startContainer, stopContainer, removeContainer, getContainerLogs } from "../lib/tauri";
import { useDataContext } from "../context/DataContext";
import ErrorBanner from "../components/ErrorBanner";

export default function Docker() {
  const { containers, containersLoading, containersError, refreshContainers } = useDataContext();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [logs, setLogs] = useState<Record<string, string | null>>({});

  useEffect(() => { refreshContainers(); }, []);

  const activeError = error ?? containersError;

  const runAction = async (fn: (id: string) => Promise<void>, id: string) => {
    setPending((prev) => new Set(prev).add(id));
    try {
      await fn(id);
      await refreshContainers();
      setError(null);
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
    setLogs((prev) => ({ ...prev, [id]: null }));
    try {
      const content = await getContainerLogs(id);
      setLogs((prev) => ({ ...prev, [id]: content }));
    } catch (e) {
      setError(String(e));
      setLogs((prev) => { const n = { ...prev }; delete n[id]; return n; });
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Docker</h1>

      {activeError && <ErrorBanner message={activeError} onDismiss={() => setError(null)} />}

      {containersLoading && containers.length === 0 ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : containers.length === 0 ? (
        <p className="text-muted-foreground">Aucun conteneur trouvé.</p>
      ) : (
        <div className="space-y-1">
          {containers.map((c) => {
            const isLoading = pending.has(c.id);
            const logsOpen = c.id in logs;
            return (
              <div key={c.id} className="rounded-lg border-theme bg-card">
                <div className="flex items-center gap-3 p-3">
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${c.state === "running" ? "bg-green-500" : "bg-gray-400"}`}
                    title={c.state}
                    role="img"
                    aria-label={`État : ${c.state}`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{c.image} — {c.status}</p>
                  </div>
                  <div className="flex gap-1 shrink-0" role="group" aria-label={`Actions pour ${c.name}`}>
                    <button className="btn-logs" onClick={() => toggleLogs(c.id)} disabled={isLoading}
                      aria-expanded={logsOpen} aria-label={logsOpen ? "Fermer les logs" : "Voir les logs"}>
                      {logsOpen ? "▲ Logs" : "▼ Logs"}
                    </button>
                    <button
                      className={`btn-action ${c.state === "running" ? "btn-stop" : "btn-start"}`}
                      onClick={() => runAction(c.state === "running" ? stopContainer : startContainer, c.id)}
                      disabled={isLoading}
                      aria-label={c.state === "running" ? `Arrêter ${c.name}` : `Démarrer ${c.name}`}
                    >
                      {isLoading ? <span className="spinner" aria-hidden="true" /> : c.state === "running" ? "Stop" : "Start"}
                    </button>
                    <button className="btn-action btn-remove" onClick={() => runAction(removeContainer, c.id)}
                      disabled={isLoading} aria-label={`Supprimer ${c.name}`}>
                      {isLoading ? <span className="spinner" aria-hidden="true" /> : "Remove"}
                    </button>
                  </div>
                </div>
                {logsOpen && (
                  <pre className="log-panel" role="log" aria-label={`Logs de ${c.name}`}>
                    {logs[c.id] === null ? "Chargement des logs…" : logs[c.id] || "Aucun log disponible."}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
