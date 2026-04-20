use serde::Serialize;
use std::fs;
use std::process::Command;
use std::sync::Mutex;

#[derive(Serialize)]
pub struct SystemResources {
    pub cpu_percent: f64,
    pub mem_used_mb: u64,
    pub mem_total_mb: u64,
    pub disk: Vec<DiskInfo>,
    pub net_rx_bytes: u64,
    pub net_tx_bytes: u64,
}

#[derive(Serialize)]
pub struct DiskInfo {
    pub filesystem: String,
    pub size: String,
    pub used: String,
    pub avail: String,
    pub use_percent: String,
    pub mount: String,
}

struct CpuSnapshot {
    idle: u64,
    total: u64,
}

static PREV_CPU: Mutex<Option<CpuSnapshot>> = Mutex::new(None);

#[tauri::command]
pub fn get_system_resources() -> Result<SystemResources, String> {
    let cpu_percent = read_cpu_percent();
    let (mem_used_mb, mem_total_mb) = read_mem()?;
    let disk = read_disk();
    let (net_rx_bytes, net_tx_bytes) = read_net()?;

    Ok(SystemResources {
        cpu_percent,
        mem_used_mb,
        mem_total_mb,
        disk,
        net_rx_bytes,
        net_tx_bytes,
    })
}

fn read_cpu_snapshot() -> Option<CpuSnapshot> {
    let content = fs::read_to_string("/proc/stat").ok()?;
    let line = content.lines().next()?;
    let vals: Vec<u64> = line
        .split_whitespace()
        .skip(1)
        .filter_map(|v| v.parse().ok())
        .collect();
    if vals.len() < 4 {
        return None;
    }
    let idle = vals[3] + vals.get(4).copied().unwrap_or(0);
    let total: u64 = vals.iter().sum();
    Some(CpuSnapshot { idle, total })
}

fn read_cpu_percent() -> f64 {
    let current = match read_cpu_snapshot() {
        Some(s) => s,
        None => return 0.0,
    };
    let mut prev_guard = PREV_CPU.lock().unwrap();
    let percent = match prev_guard.as_ref() {
        Some(prev) => {
            let delta_total = current.total.saturating_sub(prev.total);
            let delta_idle = current.idle.saturating_sub(prev.idle);
            if delta_total == 0 {
                0.0
            } else {
                (1.0 - delta_idle as f64 / delta_total as f64) * 100.0
            }
        }
        None => 0.0,
    };
    *prev_guard = Some(CpuSnapshot { idle: current.idle, total: current.total });
    percent.clamp(0.0, 100.0)
}

fn read_mem() -> Result<(u64, u64), String> {
    let content = fs::read_to_string("/proc/meminfo")
        .map_err(|e| format!("Impossible de lire /proc/meminfo : {}", e))?;
    let mut total = 0u64;
    let mut available = 0u64;
    for line in content.lines() {
        if line.starts_with("MemTotal:") {
            total = parse_meminfo_kb(line);
        } else if line.starts_with("MemAvailable:") {
            available = parse_meminfo_kb(line);
        }
    }
    if total == 0 {
        return Err("MemTotal introuvable dans /proc/meminfo".into());
    }
    Ok((total.saturating_sub(available) / 1024, total / 1024))
}

fn parse_meminfo_kb(line: &str) -> u64 {
    line.split_whitespace()
        .nth(1)
        .and_then(|v| v.parse().ok())
        .unwrap_or(0)
}

fn read_disk() -> Vec<DiskInfo> {
    let output = match Command::new("df")
        .args(["-h", "--output=source,size,used,avail,pcent,target"])
        .output()
    {
        Ok(o) => o,
        Err(_) => return vec![],
    };
    let stdout = String::from_utf8_lossy(&output.stdout);
    stdout
        .lines()
        .skip(1)
        .filter_map(|line| {
            let mut p = line.split_whitespace();
            Some(DiskInfo {
                filesystem:  p.next()?.to_string(),
                size:        p.next()?.to_string(),
                used:        p.next()?.to_string(),
                avail:       p.next()?.to_string(),
                use_percent: p.next()?.to_string(),
                mount:       p.next()?.to_string(),
            })
        })
        .collect()
}

fn read_net() -> Result<(u64, u64), String> {
    let content = fs::read_to_string("/proc/net/dev")
        .map_err(|e| format!("Impossible de lire /proc/net/dev : {}", e))?;
    let mut rx = 0u64;
    let mut tx = 0u64;
    for line in content.lines().skip(2) {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 10 { continue; }
        let iface = parts[0].trim_end_matches(':');
        if iface == "lo" { continue; }
        rx += parts[1].parse::<u64>().unwrap_or(0);
        tx += parts[9].parse::<u64>().unwrap_or(0);
    }
    Ok((rx, tx))
}
