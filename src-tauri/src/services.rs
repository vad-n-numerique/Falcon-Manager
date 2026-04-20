use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::process::Command;

#[derive(Serialize, Deserialize, Clone)]
pub struct Service {
    pub name: String,
    pub description: String,
    pub status: String,
    pub enabled: bool,
}

// Structures pour désérialiser la sortie JSON de systemctl.
#[derive(Deserialize)]
struct SystemctlUnit {
    unit: String,
    active: String,
    description: String,
}

#[derive(Deserialize)]
struct SystemctlUnitFile {
    unit_file: String,
    state: String,
}

pub fn validate_service_name(name: &str) -> Result<(), String> {
    if name.is_empty() || name.len() > 256 {
        return Err("Nom de service invalide".into());
    }
    let valid = name
        .chars()
        .all(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | '@' | ':'));
    if !valid {
        return Err(format!("Nom de service interdit : {}", name));
    }
    Ok(())
}

fn get_enabled_map() -> HashMap<String, bool> {
    let Ok(output) = Command::new("systemctl")
        .args(["list-unit-files", "--type=service", "--output=json", "--no-pager"])
        .output()
    else {
        return HashMap::new();
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let units: Vec<SystemctlUnitFile> = match serde_json::from_str(&stdout) {
        Ok(v) => v,
        Err(_) => return HashMap::new(),
    };

    units
        .into_iter()
        .map(|u| {
            let name = u.unit_file.trim_end_matches(".service").to_string();
            (name, u.state == "enabled")
        })
        .collect()
}

#[tauri::command]
pub fn list_services() -> Result<Vec<Service>, String> {
    let enabled_map = get_enabled_map();

    let output = Command::new("systemctl")
        .args(["list-units", "--type=service", "--all", "--output=json", "--no-pager"])
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let units: Vec<SystemctlUnit> = serde_json::from_str(&stdout)
        .map_err(|e| format!("Erreur parsing systemctl JSON : {}", e))?;

    let services = units
        .into_iter()
        .filter_map(|u| {
            let name = u.unit.trim_end_matches(".service").to_string();
            if validate_service_name(&name).is_err() {
                return None;
            }
            let enabled = enabled_map.get(&name).copied().unwrap_or(false);
            Some(Service {
                enabled,
                status: u.active,
                description: u.description,
                name,
            })
        })
        .collect();

    Ok(services)
}

#[tauri::command]
pub fn get_service_status(name: String) -> Result<String, String> {
    validate_service_name(&name)?;
    let output = Command::new("systemctl")
        .args(["status", &name, "--no-pager"])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

#[tauri::command]
pub fn start_service(name: String) -> Result<(), String> {
    validate_service_name(&name)?;
    run_systemctl("start", &name)
}

#[tauri::command]
pub fn stop_service(name: String) -> Result<(), String> {
    validate_service_name(&name)?;
    run_systemctl("stop", &name)
}

#[tauri::command]
pub fn restart_service(name: String) -> Result<(), String> {
    validate_service_name(&name)?;
    run_systemctl("restart", &name)
}

#[tauri::command]
pub fn enable_service(name: String) -> Result<(), String> {
    validate_service_name(&name)?;
    run_systemctl("enable", &name)
}

#[tauri::command]
pub fn disable_service(name: String) -> Result<(), String> {
    validate_service_name(&name)?;
    run_systemctl("disable", &name)
}

fn run_systemctl(action: &str, name: &str) -> Result<(), String> {
    let output = Command::new("pkexec")
        .args(["systemctl", action, name])
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!(
            "systemctl {} {} a échoué : {}",
            action,
            name,
            stderr.trim()
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_service_names() {
        assert!(validate_service_name("nginx").is_ok());
        assert!(validate_service_name("my-service").is_ok());
        assert!(validate_service_name("service@1.service").is_ok());
        assert!(validate_service_name("foo_bar.service").is_ok());
        assert!(validate_service_name("sshd").is_ok());
    }

    #[test]
    fn invalid_service_names() {
        assert!(validate_service_name("").is_err());
        assert!(validate_service_name("foo; rm -rf /").is_err());
        assert!(validate_service_name("../../etc/passwd").is_err());
        assert!(validate_service_name("a b c").is_err());
        assert!(validate_service_name(&"a".repeat(300)).is_err());
    }
}
