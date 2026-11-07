DROP TRIGGER admins_max_five_insert;
DROP TRIGGER admins_max_five_update;

CREATE TRIGGER admins_max_five_insert
BEFORE INSERT ON admins
WHEN (SELECT COUNT(*) FROM admins) >= 5
BEGIN SELECT RAISE(ABORT, 'maximum of five administrator accounts'); END;

CREATE TRIGGER admins_max_five_update
BEFORE UPDATE OF active ON admins
WHEN NEW.active = 1 AND OLD.active = 0
  AND (SELECT COUNT(*) FROM admins WHERE active = 1) >= 5
BEGIN SELECT RAISE(ABORT, 'maximum of five active administrators'); END;

CREATE TRIGGER admins_keep_owner_delete
BEFORE DELETE ON admins
WHEN OLD.active = 1 AND OLD.role = 'owner'
  AND (SELECT COUNT(*) FROM admins WHERE active = 1 AND role = 'owner') <= 1
BEGIN SELECT RAISE(ABORT, 'at least one active owner is required'); END;
