import { useEffect, useState } from "react";
import { DbService, getDatabaseServices, startService, stopService, getServiceLogs } from "../lib/tauri";
import ErrorBanner from "../components/ErrorBanner";
import { useToast } from "../context/ToastContext";

const STATUS_DOT: Record<string, string> = {
  active:     "bg-green-500",
  inactive:   "bg-gray-400",
  failed:     "bg-red-500",
  "not-found": "bg-transparent border border-gray-400",
};

export default function Databases() {
  const { showToast } = useToast();
  const [dbs, setDbs] = useState<DbService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [logs, setLogs] = useState<Record<string, string | null>>({});

  const refresh = async () => {
    try {
      setDbs(await getDatabaseServices());
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const runAction = async (fn: (name: string) => Promise<void>, svc: string, label: string) => {
    setPending((prev) => new Set(prev).add(svc));
    try {
      await fn(svc);
      await refresh();
      showToast(`${label} : ${svc}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setPending((prev) => { const n = new Set(prev); n.delete(svc); return n; });
    }
  };

  const toggleLogs = async (svc: string) => {
    if (svc in logs) {
      setLogs((prev) => { const n = { ...prev }; delete n[svc]; return n; });
      return;
    }
    await fetchLogs(svc);
  };

  const fetchLogs = async (svc: string) => {
    setLogs((prev) => ({ ...prev, [svc]: null }));
    try {
      const content = await getServiceLogs(svc, 100);
      setLogs((prev) => ({ ...prev, [svc]: content }));
    } catch (e) {
      setError(String(e));
      setLogs((prev) => { const n = { ...prev }; delete n[svc]; return n; });
    }
  };

  const installed = dbs.filter((d) => d.status !== "not-found");
  const notInstalled = dbs.filter((d) => d.status === "not-found");

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Bases de données</h1>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <p className="text-muted-foreground">Détection en cours...</p>
      ) : (
        <>
          {installed.length > 0 && (
            <section className="mb-6">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Installées
              </h2>
              <div className="space-y-1">
                {installed.map((d) => {
                  const isLoading = pending.has(d.service);
                  const logsOpen = d.service in logs;
                  return (
                    <div key={d.service} className="rounded-lg border-theme bg-card">
                      <div className="flex items-center gap-3 p-3">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${STATUS_DOT[d.status] ?? "bg-orange-400"}`}
                          role="img"
                          aria-label={`Statut : ${d.status}`}
                          title={d.status}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{d.label}</p>
                          <p className="text-xs text-muted-foreground">{d.service}.service — {d.status}</p>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            className="btn-logs"
                            onClick={() => toggleLogs(d.service)}
                            disabled={isLoading}
                            aria-expanded={logsOpen}
                            aria-label={logsOpen ? "Fermer les logs" : "Voir les logs"}
                          >
                            {logsOpen ? "▲ Logs" : "▼ Logs"}
                          </button>
                          <button
                            className={`btn-action ${d.active ? "btn-stop" : "btn-start"}`}
                            disabled={isLoading}
                            onClick={() => runAction(d.active ? stopService : startService, d.service, d.active ? "Arrêté" : "Démarré")}
                            aria-label={d.active ? `Arrêter ${d.label}` : `Démarrer ${d.label}`}
                          >
                            {isLoading ? <span className="spinner" aria-hidden="true" /> : d.active ? "Stop" : "Start"}
                          </button>
                        </div>
                      </div>
                      {logsOpen && (
                        <div>
                          <div className="flex items-center justify-end gap-2 px-3 py-1" style={{ borderTop: "1px solid var(--border)" }}>
                            <button className="btn-logs text-xs" onClick={() => fetchLogs(d.service)}
                              disabled={logs[d.service] === null} aria-label="Rafraîchir les logs">
                              ↺ Rafraîchir
                            </button>
                          </div>
                          <pre className="log-panel" role="log" aria-label={`Logs de ${d.service}`}>
                            {logs[d.service] === null ? "Chargement des logs…" : logs[d.service] || "Aucun log disponible."}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {notInstalled.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Non installées
              </h2>
              <div className="space-y-1">
                {notInstalled.map((d) => (
                  <div key={d.service} className="flex items-center gap-3 rounded-lg border-theme bg-card p-3 opacity-50">
                    <span className="h-2.5 w-2.5 rounded-full border border-gray-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{d.label}</p>
                      <p className="text-xs text-muted-foreground">{d.service}.service</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {dbs.length === 0 && (
            <p className="text-muted-foreground">Aucun service de base de données détecté.</p>
          )}
        </>
      )}
    </div>
  );
}
