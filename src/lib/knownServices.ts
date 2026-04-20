export type ServiceCategory = "web" | "database" | "container" | "cache" | "vcs" | "system" | "other";

export interface KnownService {
  label: string;
  category: ServiceCategory;
}

const EXACT: Record<string, KnownService> = {
  nginx:        { label: "Nginx",        category: "web" },
  apache2:      { label: "Apache",       category: "web" },
  httpd:        { label: "Apache",       category: "web" },
  caddy:        { label: "Caddy",        category: "web" },
  haproxy:      { label: "HAProxy",      category: "web" },
  postgresql:   { label: "PostgreSQL",   category: "database" },
  mysql:        { label: "MySQL",        category: "database" },
  mariadb:      { label: "MariaDB",      category: "database" },
  mongod:       { label: "MongoDB",      category: "database" },
  elasticsearch:{ label: "Elasticsearch",category: "database" },
  redis:        { label: "Redis",        category: "cache" },
  memcached:    { label: "Memcached",    category: "cache" },
  docker:       { label: "Docker",       category: "container" },
  containerd:   { label: "containerd",   category: "container" },
  forgejo:      { label: "Forgejo",      category: "vcs" },
  gitea:        { label: "Gitea",        category: "vcs" },
  gitlab:       { label: "GitLab",       category: "vcs" },
  ssh:          { label: "SSH",          category: "system" },
  sshd:         { label: "SSH",          category: "system" },
  ufw:          { label: "UFW Firewall", category: "system" },
  fail2ban:     { label: "Fail2ban",     category: "system" },
  cron:         { label: "Cron",         category: "system" },
  rsyslog:      { label: "Rsyslog",      category: "system" },
  postfix:      { label: "Postfix",      category: "system" },
  dovecot:      { label: "Dovecot",      category: "system" },
  rabbitmq:     { label: "RabbitMQ",     category: "other" },
  celery:       { label: "Celery",       category: "other" },
  supervisor:   { label: "Supervisor",   category: "other" },
};

const CATEGORY_COLORS: Record<ServiceCategory, string> = {
  web:       "text-blue-600",
  database:  "text-purple-600",
  container: "text-cyan-600",
  cache:     "text-orange-600",
  vcs:       "text-green-600",
  system:    "text-gray-500",
  other:     "text-gray-500",
};

export function getKnownService(name: string): KnownService | undefined {
  const lower = name.toLowerCase();
  if (EXACT[lower]) return EXACT[lower];
  for (const [key, val] of Object.entries(EXACT)) {
    if (lower.startsWith(key) || lower.includes(key)) return val;
  }
  return undefined;
}

export function categoryColor(cat: ServiceCategory): string {
  return CATEGORY_COLORS[cat] ?? "text-gray-500";
}
