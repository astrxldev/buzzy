DO $migration$
BEGIN
  IF to_regclass('endgame.gacha_entries') IS NULL
     AND to_regclass('endgame.gacha_settings') IS NULL THEN
    RETURN;
  END IF;

  CREATE SCHEMA IF NOT EXISTS gacha;

  ALTER TABLE endgame.gacha_entries SET SCHEMA gacha;
  ALTER TABLE gacha.gacha_entries RENAME TO submissions;
  ALTER TABLE gacha.submissions RENAME CONSTRAINT gacha_entries_pkey TO submissions_pkey;
  ALTER TABLE gacha.submissions
    RENAME CONSTRAINT gacha_entries_user_discord_uid_fk TO submissions_user_discord_uid_fk;
  ALTER SEQUENCE gacha.gacha_entries_ticket_seq RENAME TO submissions_ticket_seq;

  ALTER TABLE endgame.gacha_settings SET SCHEMA gacha;
  ALTER TABLE gacha.gacha_settings RENAME TO setting;
  ALTER TABLE gacha.setting RENAME CONSTRAINT gacha_settings_pkey TO setting_pkey;
END;
$migration$;
