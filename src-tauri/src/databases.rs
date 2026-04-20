use serde::Serialize;
use std::process::Command;

#[derive(Serialize)]
pub struct DbService {
    pub label: String,
    pub service: String,
    // "active" | "inactive" | "failed" | "not-found"
    pub status: String,
    pub active: bool,
}

#[tauri::command]
pub fn get_database_services() -> Result<Vec<DbService>, String> {
    let known: &[(&str, &str)] = &[
        ("PostgreSQL",     "postgresql"),
        ("MySQL",          "mysql"),
        ("MariaDB",        "mariadb"),
        ("Redis",          "redis"),
        ("MongoDB",        "mongod"),
        ("Elasticsearch",  "elasticsearch"),
        ("Memcached",      "memcached"),
        ("CockroachDB",    "cockroachdb"),
        ("ClickHouse",     "clickhouse-server"),
    ];

    Ok(known
        .iter()
        .map(|(label, svc)| {
            let status = get_status(svc);
            let active = status == "active";
            DbService {
                label: label.to_string(),
                service: svc.to_string(),
                status,
                active,
            }
        })
        .collect())
}

fn get_status(name: &str) -> String {
    let output = Command::new("systemctl")
        .args(["is-active", name])
        .output();
    match output {
        Ok(o) => {
            let s = String::from_utf8_lossy(&o.stdout).trim().to_string();
            // "unknown" = service unitfile inexistant sur ce système
            if s == "unknown" { "not-found".to_string() } else { s }
        }
        Err(_) => "not-found".to_string(),
    }
}
