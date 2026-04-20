use serde::Serialize;
use std::process::Command;

#[derive(Serialize)]
pub struct DbService {
    pub label: String,
    pub service: String,
    pub active: bool,
}

#[tauri::command]
pub fn get_database_services() -> Result<Vec<DbService>, String> {
    let known: &[(&str, &str)] = &[
        ("PostgreSQL", "postgresql"),
        ("MySQL", "mysql"),
        ("MariaDB", "mariadb"),
        ("Redis", "redis"),
        ("MongoDB", "mongod"),
        ("Elasticsearch", "elasticsearch"),
        ("Memcached", "memcached"),
    ];

    Ok(known
        .iter()
        .map(|(label, svc)| DbService {
            label: label.to_string(),
            service: svc.to_string(),
            active: is_active(svc),
        })
        .collect())
}

fn is_active(name: &str) -> bool {
    Command::new("systemctl")
        .args(["is-active", "--quiet", name])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}
