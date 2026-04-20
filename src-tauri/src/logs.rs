use std::process::Command;

use crate::services::validate_service_name;

const MAX_LOG_LINES: u32 = 5000;

#[tauri::command]
pub fn get_service_logs(name: String, lines: Option<u32>) -> Result<String, String> {
    validate_service_name(&name)?;
    let n = lines.unwrap_or(100).min(MAX_LOG_LINES).to_string();
    let output = Command::new("journalctl")
        .args(["-u", &name, "-n", &n, "--no-pager", "-o", "short-precise"])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}
