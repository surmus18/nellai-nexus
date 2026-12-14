CREATE TABLE service_slug_aliases (
 slug TEXT PRIMARY KEY,
 service_id TEXT NOT NULL REFERENCES event_services(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO service_slug_aliases(slug,service_id)
 SELECT slug,id FROM event_services WHERE id LIKE 'svc_%';
