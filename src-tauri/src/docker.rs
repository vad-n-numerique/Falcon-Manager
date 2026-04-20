use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Serialize)]
pub struct Container {
    pub id: String,
    pub name: String,
    pub image: String,
    pub status: String,
    pub state: String,
    pub ports: String,
}

// Structure pour désérialiser la sortie JSON de docker ps.
#[derive(Deserialize)]
struct DockerPs {
    #[serde(rename = "ID")]
    id: String,
    #[serde(rename = "Names")]
    name: String,
    #[serde(rename = "Image")]
    image: String,
    #[serde(rename = "Status")]
    status: String,
    #[serde(rename = "State")]
    state: String,
    #[serde(rename = "Ports", default)]
    ports: String,
}

fn validate_container_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.len() > 128 {
        return Err("ID de conteneur invalide".into());
    }
    let valid = id
        .chars()
        .all(|c| c.is_alphanumeric() || matches!(c, '-' | '_'));
    if !valid {
        return Err(format!("ID de conteneur interdit : {}", id));
    }
    Ok(())
}

#[tauri::command]
pub fn list_containers() -> Result<Vec<Container>, String> {
    let output = Command::new("docker")
        // --format json produit une ligne JSON par conteneur (Docker ≥ 23.0)
        .args(["ps", "-a", "--format", "json"])
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);

    // docker ps --format json retourne un objet JSON par ligne, pas un tableau.
    let containers = stdout
        .lines()
        .filter(|l| !l.trim().is_empty())
        .filter_map(|line| {
            let c: DockerPs = serde_json::from_str(line).ok()?;
            Some(Container {
                id: c.id,
                name: c.name,
                image: c.image,
                status: c.status,
                state: c.state,
                ports: c.ports,
            })
        })
        .collect();

    Ok(containers)
}

#[tauri::command]
pub fn get_container_logs(id: String) -> Result<String, String> {
    validate_container_id(&id)?;
    let output = Command::new("docker")
        .args(["logs", "--tail", "100", &id])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&output.stdout).to_string()
        + &String::from_utf8_lossy(&output.stderr))
}

#[tauri::command]
pub fn start_container(id: String) -> Result<(), String> {
    validate_container_id(&id)?;
    run_docker(&["start", &id])
}

#[tauri::command]
pub fn stop_container(id: String) -> Result<(), String> {
    validate_container_id(&id)?;
    run_docker(&["stop", &id])
}

#[tauri::command]
pub fn restart_container(id: String) -> Result<(), String> {
    validate_container_id(&id)?;
    run_docker(&["restart", &id])
}

#[tauri::command]
pub fn remove_container(id: String) -> Result<(), String> {
    validate_container_id(&id)?;
    run_docker(&["rm", &id])
}

fn run_docker(args: &[&str]) -> Result<(), String> {
    let output = Command::new("docker")
        .args(args)
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("docker {:?} a échoué : {}", args, stderr.trim()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_container_ids() {
        assert!(validate_container_id("abc123def456").is_ok());
        assert!(validate_container_id("my-container").is_ok());
        assert!(validate_container_id("a1b2c3d4e5f6").is_ok());
    }

    #[test]
    fn invalid_container_ids() {
        assert!(validate_container_id("").is_err());
        assert!(validate_container_id("abc; rm -rf /").is_err());
        assert!(validate_container_id("id with spaces").is_err());
        assert!(validate_container_id(&"a".repeat(200)).is_err());
    }
}
