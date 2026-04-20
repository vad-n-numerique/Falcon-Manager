import { invoke } from "@tauri-apps/api/core";

export interface Service {
  name: string;
  description: string;
  status: string;
  enabled: boolean;
}

export interface SystemResources {
  cpu_percent: number;
  mem_used_mb: number;
  mem_total_mb: number;
  disk: DiskInfo[];
  net_rx_bps: number;
  net_tx_bps: number;
}

export interface DiskInfo {
  filesystem: string;
  size: string;
  used: string;
  avail: string;
  use_percent: string;
  mount: string;
}

export interface Container {
  id: string;
  name: string;
  image: string;
  status: string;
  state: string;
  ports: string;
}

export interface DbService {
  label: string;
  service: string;
  status: string;
  active: boolean;
}

export const listServices = () => invoke<Service[]>("list_services");
export const startService = (name: string) => invoke<void>("start_service", { name });
export const stopService = (name: string) => invoke<void>("stop_service", { name });
export const restartService = (name: string) => invoke<void>("restart_service", { name });
export const enableService = (name: string) => invoke<void>("enable_service", { name });
export const disableService = (name: string) => invoke<void>("disable_service", { name });

export const getServiceLogs = (name: string, lines?: number) =>
  invoke<string>("get_service_logs", { name, lines });

export const getSystemResources = () => invoke<SystemResources>("get_system_resources");

export const listContainers = () => invoke<Container[]>("list_containers");
export const getContainerLogs = (id: string) => invoke<string>("get_container_logs", { id });
export const startContainer = (id: string) => invoke<void>("start_container", { id });
export const stopContainer = (id: string) => invoke<void>("stop_container", { id });
export const restartContainer = (id: string) => invoke<void>("restart_container", { id });
export const removeContainer = (id: string) => invoke<void>("remove_container", { id });

export const getDatabaseServices = () => invoke<DbService[]>("get_database_services");
