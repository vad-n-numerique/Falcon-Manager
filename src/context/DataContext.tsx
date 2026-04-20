import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Container, Service, SystemResources, listContainers, listServices, getSystemResources } from "../lib/tauri";
import { useSettingsContext } from "./SettingsContext";

const MAX_HISTORY = 30;

export interface ResourcePoint {
  t: string;
  cpu: number;
  ram: number;
  rx_kbps: number;
  tx_kbps: number;
}

interface DataContextType {
  services: Service[];
  servicesLoading: boolean;
  servicesError: string | null;
  refreshServices: () => Promise<void>;
  failedServicesCount: number;

  containers: Container[];
  containersLoading: boolean;
  containersError: string | null;
  refreshContainers: () => Promise<void>;
  stoppedContainersCount: number;

  resources: SystemResources | null;
  resourcesError: string | null;
  history: ResourcePoint[];
}

const DataContext = createContext<DataContextType>({
  services: [], servicesLoading: false, servicesError: null, refreshServices: async () => {}, failedServicesCount: 0,
  containers: [], containersLoading: false, containersError: null, refreshContainers: async () => {}, stoppedContainersCount: 0,
  resources: null, resourcesError: null, history: [],
});

export function DataProvider({ children }: { children: React.ReactNode }) {
  // Services
  const [services, setServices] = useState<Service[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const fetchingServices = useRef(false);

  // Containers
  const [containers, setContainers] = useState<Container[]>([]);
  const [containersLoading, setContainersLoading] = useState(false);
  const [containersError, setContainersError] = useState<string | null>(null);
  const fetchingContainers = useRef(false);

  // Resources (polling global, indépendant de la page affichée)
  const [resources, setResources] = useState<SystemResources | null>(null);
  const [resourcesError, setResourcesError] = useState<string | null>(null);
  const [history, setHistory] = useState<ResourcePoint[]>([]);
  const fetchingResources = useRef(false);
  const prevCpuRef = useRef(0);
  const prevRamRef = useRef(0);

  const { settings } = useSettingsContext();
  const cpuThresholdRef = useRef(settings.cpuAlertThreshold);
  const ramThresholdRef = useRef(settings.ramAlertThreshold);
  cpuThresholdRef.current = settings.cpuAlertThreshold;
  ramThresholdRef.current = settings.ramAlertThreshold;

  const refreshServices = useCallback(async () => {
    if (fetchingServices.current) return;
    fetchingServices.current = true;
    setServicesLoading(true);
    try {
      setServices(await listServices());
      setServicesError(null);
    } catch (e) {
      setServicesError(String(e));
    } finally {
      setServicesLoading(false);
      fetchingServices.current = false;
    }
  }, []);

  const refreshContainers = useCallback(async () => {
    if (fetchingContainers.current) return;
    fetchingContainers.current = true;
    setContainersLoading(true);
    try {
      setContainers(await listContainers());
      setContainersError(null);
    } catch (e) {
      setContainersError(String(e));
    } finally {
      setContainersLoading(false);
      fetchingContainers.current = false;
    }
  }, []);

  // Polling des ressources au niveau global — tourne en permanence
  useEffect(() => {
    const poll = async () => {
      if (fetchingResources.current) return;
      fetchingResources.current = true;
      try {
        const data = await getSystemResources();
        setResources(data);
        setResourcesError(null);

        const now = new Date();
        const t = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
        const ram = data.mem_total_mb > 0
          ? Math.round((data.mem_used_mb / data.mem_total_mb) * 100)
          : 0;
        const rx_kbps = Math.round(data.net_rx_bps / 1024);
        const tx_kbps = Math.round(data.net_tx_bps / 1024);
        setHistory((prev) => [...prev.slice(-MAX_HISTORY + 1), { t, cpu: Math.round(data.cpu_percent), ram, rx_kbps, tx_kbps }]);

        const cpuThreshold = cpuThresholdRef.current;
        const ramThreshold = ramThresholdRef.current;
        if (data.cpu_percent > cpuThreshold && prevCpuRef.current <= cpuThreshold) {
          const { invoke } = await import("@tauri-apps/api/core");
          invoke("send_notification", {
            title: "CPU élevé",
            body: `Utilisation CPU : ${data.cpu_percent.toFixed(1)}%`,
          }).catch(() => {});
        }
        if (ram > ramThreshold && prevRamRef.current <= ramThreshold) {
          const { invoke } = await import("@tauri-apps/api/core");
          invoke("send_notification", {
            title: "RAM élevée",
            body: `Utilisation RAM : ${ram}%`,
          }).catch(() => {});
        }
        prevCpuRef.current = data.cpu_percent;
        prevRamRef.current = ram;
      } catch (e) {
        setResourcesError(String(e));
      } finally {
        fetchingResources.current = false;
      }
    };

    poll();
    const id = setInterval(poll, settings.refreshInterval);
    return () => clearInterval(id);
  }, [settings.refreshInterval]);

  const failedServicesCount = services.filter((s) => s.status === "failed").length;
  const stoppedContainersCount = containers.filter((c) => c.state === "exited").length;

  return (
    <DataContext.Provider value={{
      services, servicesLoading, servicesError, refreshServices, failedServicesCount,
      containers, containersLoading, containersError, refreshContainers, stoppedContainersCount,
      resources, resourcesError, history,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export const useDataContext = () => useContext(DataContext);
