import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useDataContext } from "../context/DataContext";
import ErrorBanner from "../components/ErrorBanner";

export default function Dashboard() {
  const { resources, resourcesError, history } = useDataContext();

  const ramPct = resources && resources.mem_total_mb > 0
    ? Math.round((resources.mem_used_mb / resources.mem_total_mb) * 100)
    : 0;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

      {resourcesError && <ErrorBanner message={resourcesError} onDismiss={() => {}} />}

      {resources ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg p-4 border-theme bg-card">
              <p className="text-sm text-muted-foreground">CPU</p>
              <p className="text-3xl font-semibold">{resources.cpu_percent.toFixed(1)}%</p>
            </div>
            <div className="rounded-lg p-4 border-theme bg-card">
              <p className="text-sm text-muted-foreground">RAM</p>
              <p className="text-3xl font-semibold">
                {ramPct}%{" "}
                <span className="text-base text-muted-foreground">
                  {resources.mem_used_mb} / {resources.mem_total_mb} MB
                </span>
              </p>
            </div>
          </div>

          {history.length > 1 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <ChartCard title="CPU (%)" dataKey="cpu" data={history} color="#2563eb" />
                <ChartCard title="RAM (%)" dataKey="ram" data={history} color="#16a34a" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <ChartCard title="Réseau ↓ (KB/s)" dataKey="rx_kbps" data={history} color="#0891b2" freeScale />
                <ChartCard title="Réseau ↑ (KB/s)" dataKey="tx_kbps" data={history} color="#7c3aed" freeScale />
              </div>
            </>
          )}

          <div className="rounded-lg p-4 border-theme bg-card">
            <p className="text-sm text-muted-foreground mb-2">Réseau (débit)</p>
            <p className="text-sm">↓ {formatBps(resources.net_rx_bps)} reçus/s</p>
            <p className="text-sm">↑ {formatBps(resources.net_tx_bps)} envoyés/s</p>
          </div>

          {resources.disk.filter((d) => d.filesystem.startsWith("/dev/")).length > 0 && (
            <div className="rounded-lg p-4 border-theme bg-card">
              <p className="text-sm text-muted-foreground mb-2">Disques</p>
              {resources.disk
                .filter((d) => d.filesystem.startsWith("/dev/"))
                .map((d) => (
                  <div key={d.mount} className="flex justify-between text-sm py-0.5">
                    <span className="text-muted-foreground">{d.mount}</span>
                    <span>
                      {d.used} / {d.size}{" "}
                      <span className="text-muted-foreground">({d.use_percent})</span>
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : (
        !resourcesError && <p className="text-muted-foreground">Chargement...</p>
      )}
    </div>
  );
}

function formatBps(bps: number): string {
  if (bps >= 1024 * 1024) return `${(bps / 1024 / 1024).toFixed(1)} MB`;
  if (bps >= 1024) return `${(bps / 1024).toFixed(0)} KB`;
  return `${bps} B`;
}

function ChartCard({
  title, dataKey, data, color, freeScale,
}: {
  title: string;
  dataKey: "cpu" | "ram" | "rx_kbps" | "tx_kbps";
  data: { t: string; cpu: number; ram: number; rx_kbps: number; tx_kbps: number }[];
  color: string;
  freeScale?: boolean;
}) {
  const isPercent = !freeScale;
  return (
    <div className="rounded-lg p-4 border-theme bg-card">
      <p className="text-sm text-muted-foreground mb-3">{title}</p>
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={data} margin={{ top: 0, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="t" tick={{ fontSize: 9 }} interval="preserveStartEnd" stroke="var(--muted-foreground)" />
          <YAxis domain={isPercent ? [0, 100] : ["auto", "auto"]} tick={{ fontSize: 9 }} stroke="var(--muted-foreground)" />
          <Tooltip
            contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 11 }}
            formatter={(v) => [isPercent ? `${v}%` : `${v} KB/s`, title]}
          />
          <Line type="monotone" dataKey={dataKey} stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
