PRAGMA foreign_keys = ON;
CREATE TABLE admins (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL CHECK(role IN ('owner','editor')), active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER admins_max_five_insert BEFORE INSERT ON admins WHEN NEW.active=1 AND (SELECT COUNT(*) FROM admins)>=5 BEGIN SELECT RAISE(ABORT,'maximum of five administrator accounts'); END;
CREATE TRIGGER admins_max_five_update BEFORE UPDATE OF active ON admins WHEN NEW.active=1 AND OLD.active=0 AND (SELECT COUNT(*) FROM admins)>=5 BEGIN SELECT RAISE(ABORT,'maximum of five administrator accounts'); END;
CREATE TRIGGER admins_keep_owner BEFORE UPDATE OF role,active ON admins WHEN OLD.active=1 AND OLD.role='owner' AND (NEW.active=0 OR NEW.role<>'owner') AND (SELECT COUNT(*) FROM admins WHERE active=1 AND role='owner' AND id<>OLD.id)=0 BEGIN SELECT RAISE(ABORT,'at least one active owner is required'); END;
CREATE TABLE event_services (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description)<=5000), status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published','deleted')),
 sort_order INTEGER NOT NULL DEFAULT 0, fallback_image_path TEXT NOT NULL,
 deleted_previous_status TEXT CHECK(deleted_previous_status IN ('draft','published')), deleted_at TEXT, purge_after TEXT,
 created_by TEXT REFERENCES admins(id) ON DELETE SET NULL, updated_by TEXT REFERENCES admins(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX event_services_public_order ON event_services(status,sort_order,name);
CREATE TABLE service_images (
 id TEXT PRIMARY KEY, service_id TEXT NOT NULL REFERENCES event_services(id) ON DELETE RESTRICT, object_key TEXT NOT NULL UNIQUE,
 content_type TEXT NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp')),
 byte_size INTEGER NOT NULL CHECK(byte_size>0 AND byte_size<=10485760), alt_text TEXT NOT NULL DEFAULT '' CHECK(length(alt_text)<=300),
 sort_order INTEGER NOT NULL DEFAULT 0, is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','deleted')), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), deleted_with_service INTEGER NOT NULL DEFAULT 0 CHECK(deleted_with_service IN (0,1)), deleted_at TEXT, purge_after TEXT,
 created_by TEXT REFERENCES admins(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX service_images_order ON service_images(service_id,status,sort_order);
CREATE UNIQUE INDEX service_images_one_primary ON service_images(service_id) WHERE is_primary=1 AND status='active';
CREATE TABLE admin_audit_log (
 id TEXT PRIMARY KEY, admin_id TEXT REFERENCES admins(id) ON DELETE SET NULL, actor_email TEXT NOT NULL,
 action TEXT NOT NULL, service_id TEXT, image_id TEXT, details TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX admin_audit_service_time ON admin_audit_log(service_id,created_at);
CREATE TRIGGER admin_audit_no_update BEFORE UPDATE ON admin_audit_log BEGIN SELECT RAISE(ABORT,'audit rows are immutable'); END;
CREATE TRIGGER admin_audit_no_delete BEFORE DELETE ON admin_audit_log BEGIN SELECT RAISE(ABORT,'audit rows are immutable'); END;
CREATE TABLE storage_operations (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('upload_cleanup','image_delete','service_delete')), service_id TEXT, image_id TEXT,
 object_key TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','retry','complete','cancelled')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0), not_before TEXT NOT NULL, last_error TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX storage_operations_due ON storage_operations(state,not_before);
INSERT INTO event_services(id,slug,name,description,status,sort_order,fallback_image_path) VALUES
('svc_welcome_girls','welcome-girls','Welcome Girls','Traditional Aarti, sandal paste, rose water greeting in pure silk sarees.','published',1,'assets/images/welcome_girls.jpg'),
('svc_bouncers','bouncers','Bouncers Security','Certified event security bouncers for celebrity entries, VIP weddings, and crowd control.','published',2,'assets/images/bouncers.jpg'),
('svc_chenthamelam','chenthamelam','Chenthamelam Troupe','Authentic Kerala/Tamil Chenda Melam band for energetic wedding processions and temple festivals.','published',3,'assets/images/chenthamelam.jpg'),
('svc_catering','catering','Authentic Catering','Authentic Nellai Sodhi, banana leaf vegetarian meals, biryani feasts and traditional ghee halwa.','published',4,'assets/images/catering.jpg'),
('svc_catering_service','catering-service','Catering Service (Buffet)','Uniformed service stewards, roll-top chaffing counters, live dosa stations, and banquet setups.','published',5,'assets/images/catering_service.jpg'),
('svc_stage_decoration','stage-decoration','Stage Decoration','Fresh flower canopies, crystal fiber pillars, engagement floral arches, and thematic backdrop lighting.','published',6,'assets/images/stage_decoration.jpg'),
('svc_sound_light_service','sound-light-service','Sound & Light Service','Concert grade line arrays, digital sound mixers, sharp moving head beams, and truss structures.','published',7,'assets/images/sound_light.jpg'),
('svc_birthday_party','birthday-party','Birthday Party Package','Theme stage backdrops, interactive games host, magic shows, photo booths, and cartoon mascots.','published',8,'assets/images/birthday_party.jpg'),
('svc_balloon_decoration','balloon-decoration','Balloon Decoration','Organic pastel circular rings, balloon garlands, arches, and foil installations for milestones.','published',9,'assets/images/balloon_decoration.jpg'),
('svc_mehendi_artist','mehendi-artist','Bridal Mehendi Artist','Organic dark stain henna, Rajasthani and Arabic portrait art, plus fast applications for guests.','published',10,'assets/images/mehendi_artist.jpg'),
('svc_dj_music_services','dj-music-services','DJ & Music Services','Pro DJs with Tamil chartbusters, Bollywood and EDM dance tracks, console, and laser show.','published',11,'assets/images/dj_music.jpg'),
('svc_popcorn_cotton_candy','popcorn-cotton-candy','Popcorn & Cotton Candy','Retro carnival food stalls serving unlimited hot movie butter popcorn and fluffy pink cotton candy.','published',12,'assets/images/popcorn_cotton_candy.jpg');
