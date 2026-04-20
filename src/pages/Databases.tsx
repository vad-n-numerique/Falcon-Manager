import { useEffect, useState } from "react";
import { DbService, getDatabaseServices, startService, stopService } from "../lib/tauri";
import ErrorBanner from "../components/ErrorBanner";

export default function Databases() {
  const [dbs, setDbs] = useState<DbService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());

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

  useEffect(() => { refresh(); }, []);

  const runAction = async (fn: (name: string) => Promise<void>, svc: string) => {
    setPending((prev) => new Set(prev).add(svc));
    try {
      await fn(svc);
      await refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setPending((prev) => { const n = new Set(prev); n.delete(svc); return n; });
    }
  };

  const active = dbs.filter((d) => d.active);
  const inactive = dbs.filter((d) => !d.active);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Bases de données</h1>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <p className="text-muted-foreground">Détection en cours...</p>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mb-6">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Actives
              </h2>
              <div className="space-y-1">
                {active.map((d) => (
                  <DbRow key={d.service} db={d} pending={pending} onAction={runAction} />
                ))}
              </div>
            </section>
          )}

          {inactive.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Inactives / Non installées
              </h2>
              <div className="space-y-1">
                {inactive.map((d) => (
                  <DbRow key={d.service} db={d} pending={pending} onAction={runAction} />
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

function DbRow({
  db,
  pending,
  onAction,
}: {
  db: DbService;
  pending: Set<string>;
  onAction: (fn: (name: string) => Promise<void>, svc: string) => Promise<void>;
}) {
  const isLoading = pending.has(db.service);
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
      <span
        className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${db.active ? "bg-green-500" : "bg-gray-400"}`}
        title={db.active ? "actif" : "inactif"}
      />
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">{db.label}</p>
        <p className="text-xs text-muted-foreground">{db.service}.service</p>
      </div>
      <div className="flex gap-1 flex-shrink-0">
        {db.active ? (
          <button
            className="btn-action btn-stop"
            disabled={isLoading}
            onClick={() => onAction(stopService, db.service)}
            aria-label={`Arrêter ${db.label}`}
          >
            {isLoading ? <span className="spinner" /> : "Stop"}
          </button>
        ) : (
          <button
            className="btn-action btn-start"
            disabled={isLoading}
            onClick={() => onAction(startService, db.service)}
            aria-label={`Démarrer ${db.label}`}
          >
            {isLoading ? <span className="spinner" /> : "Start"}
          </button>
        )}
      </div>
    </div>
  );
}
