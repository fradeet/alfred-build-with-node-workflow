-- XH amounts are signed balance changes, ⚡1 = CNY 1.
-- Cost = -SUM(amount) WHERE type='usage'; unfreeze has no cost effect.
BEGIN;
CREATE TABLE public.xh_billing (
  id bigserial PRIMARY KEY,
  log_time timestamp without time zone NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('usage', 'unfreeze')),
  model text NOT NULL,
  amount numeric(20,6) NOT NULL,
  detail text NOT NULL,
  CHECK ((type='usage' AND amount<=0) OR (type='unfreeze' AND amount>=0))
);
COMMIT;
-- Report users need SELECT. Import users need INSERT and USAGE on
-- public.xh_billing_id_seq. log_time is the source identity confirmed by user;
-- imports skip existing timestamps without replacing previous records.
