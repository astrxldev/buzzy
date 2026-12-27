BEGIN;
CREATE TABLE public.astral_checkouts (
  id text PRIMARY KEY,
  kind text NOT NULL,
  target text NOT NULL,
  account integer NOT NULL,
  amount text NOT NULL,
  state text NOT NULL,
  intent text UNIQUE,
  payable text,
  qr text,
  expires timestamptz NOT NULL,
  donation jsonb
);
CREATE UNIQUE INDEX astral_checkout_active_target
  ON public.astral_checkouts (kind, target) WHERE state IN ('creating', 'open');
ALTER TABLE endgame.submissions ADD COLUMN astral_intent_id text;
ALTER TABLE repair.tickets ADD COLUMN astral_intent_id text;
ALTER TABLE endgame.submissions
  ALTER COLUMN paid SET EXPRESSION AS (price <= 0 OR slip IS NOT NULL OR astral_intent_id IS NOT NULL);
ALTER TABLE repair.tickets
  ALTER COLUMN paid SET EXPRESSION AS (price <= 0 OR slip IS NOT NULL OR astral_intent_id IS NOT NULL);
COMMIT;
