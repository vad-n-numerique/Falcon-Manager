<div align="center">
  <img src="src-tauri/icons/logo_falcon.png" alt="Falcon-Manager" width="120" />
  <h1>Falcon-Manager</h1>
  <p>Supervisez et contrôlez vos services Linux depuis une interface simple et rapide.</p>
</div>

---

## Ce que fait Falcon-Manager

Falcon-Manager est une application de bureau pour Linux qui regroupe en un seul endroit la gestion de vos **services systemd**, de vos **conteneurs Docker** et de vos **bases de données**, avec une vue en temps réel des ressources système.

---

## Aperçu des pages

### 📊 Dashboard
Surveille en temps réel le CPU, la RAM, le débit réseau et l'espace disque, avec des graphiques d'historique.

![Dashboard](public/screen_dashboard.png)

### ⚙️ Services
Gérez tous vos services systemd — filtrez, triez, cherchez, démarrez/arrêtez/redémarrez, consultez les logs directement dans l'interface.
> **Raccourcis :** `/` pour cibler la recherche · `R` pour rafraîchir

![Services](public/screen_service.png)

### 🐳 Docker
Visualisez l'état de vos conteneurs, gérez-les (start / stop / restart / remove) et consultez leurs logs.

![Docker](public/screen_docker.png)

### 🗄️ Bases de données
Détecte automatiquement les bases installées sur votre système (PostgreSQL, MySQL, MariaDB, Redis, MongoDB, Elasticsearch, Memcached, CockroachDB, ClickHouse) et vous permet de les démarrer ou arrêter.

![Bases de données](public/screen_base_de_donnees.png)

### ⚙️ Paramètres
- Thème clair / sombre / automatique
- Intervalle de rafraîchissement
- Seuils d'alerte CPU et RAM (notification système au dépassement)
- Gestion des services favoris

---

## Installation

### Prérequis

- **Rust** 1.70+
- **Node.js** 18+
- **polkit / pkexec** (pour les actions nécessitant des droits admin)
- **Docker** 23.0+ *(optionnel)*

### Lancer en développement

```bash
git clone <url-du-repo>
cd SERVICE_MANAGER/service-manager

npm install
npm run tauri dev
```

### Compiler

```bash
npm run tauri build
```

Le binaire compilé se trouve dans `src-tauri/target/release/`.

---

## Changer le logo

Préparez un PNG carré (1024×1024 px minimum) puis lancez :

```bash
npx tauri icon /chemin/vers/votre-logo.png
```

Tous les formats sont générés automatiquement.

---

## Stack

| | |
|---|---|
| Interface | React 19 · TypeScript · Tailwind CSS v4 |
| Graphiques | Recharts |
| Desktop | Tauri 2 |
| Backend | Rust |

---

## Sécurité

Les actions privilégiées (démarrer/arrêter un service) passent par **pkexec** — une fenêtre d'authentification système s'affiche. Toutes les entrées utilisateur sont validées côté Rust avant d'atteindre les commandes système.
