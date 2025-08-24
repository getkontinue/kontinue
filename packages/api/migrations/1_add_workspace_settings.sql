-- +migrate Up
-- Fix workspace table: rename column_5 to settings
ALTER TABLE workspaces RENAME COLUMN column_5 TO settings;

-- +migrate Down
-- Rollback: rename settings back to column_5
ALTER TABLE workspaces RENAME COLUMN settings TO column_5;
