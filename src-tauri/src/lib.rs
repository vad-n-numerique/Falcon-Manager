mod databases;
mod docker;
mod logs;
mod notifications;
mod resources;
mod services;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            services::list_services,
            services::get_service_status,
            services::start_service,
            services::stop_service,
            services::restart_service,
            services::enable_service,
            services::disable_service,
            logs::get_service_logs,
            resources::get_system_resources,
            docker::list_containers,
            docker::get_container_logs,
            docker::start_container,
            docker::stop_container,
            docker::remove_container,
            databases::get_database_services,
            notifications::send_notification,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
