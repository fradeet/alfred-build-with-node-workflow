-- Bana signed CNY balance changes: negative consumption, positive refund.
-- Same request and timestamp can contain both debit and credit entries.
BEGIN;
CREATE TABLE public.bana_billing (
  id bigserial PRIMARY KEY,
  log_time timestamp without time zone NOT NULL,
  type text NOT NULL CHECK (type = '消费'),
  amount numeric(20,6) NOT NULL,
  reason text NOT NULL,
  request_id text NOT NULL,
  UNIQUE (request_id, log_time, type, amount, reason)
);
CREATE INDEX bana_billing_log_time_idx ON public.bana_billing (log_time);
COMMIT;
-- Report users need SELECT; import users need INSERT and USAGE on
-- public.bana_billing_id_seq. Imports skip identical records, never just IDs.
