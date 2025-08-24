-- +migrate Up
ALTER TABLE notifications ADD COLUMN in_app BOOLEAN DEFAULT TRUE;
ALTER TABLE notifications ADD COLUMN via_email BOOLEAN DEFAULT TRUE;
ALTER TABLE notifications ADD COLUMN via_push BOOLEAN DEFAULT TRUE;
ALTER TABLE notifications ADD COLUMN cta_text TEXT;
ALTER TABLE notifications ADD COLUMN cta_link TEXT;

-- +migrate Down
ALTER TABLE notifications DROP COLUMN in_app;
ALTER TABLE notifications DROP COLUMN via_email;
ALTER TABLE notifications DROP COLUMN via_push;
ALTER TABLE notifications DROP COLUMN cta_text;
ALTER TABLE notifications DROP COLUMN cta_link;
