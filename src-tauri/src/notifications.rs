use tauri_plugin_notification::NotificationExt;

#[tauri::command]
pub fn send_notification(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    if title.is_empty() || title.len() > 100 {
        return Err("Titre de notification invalide".into());
    }
    if body.len() > 300 {
        return Err("Corps de notification trop long".into());
    }
    app.notification()
        .builder()
        .title(&title)
        .body(&body)
        .show()
        .map_err(|e| e.to_string())
}
