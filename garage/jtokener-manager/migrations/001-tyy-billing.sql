-- Apply once as the database owner. No UNIQUE constraint on source records:
-- TYY imports replace a complete billing period and preserve identical rows.
BEGIN;
CREATE TABLE public.tyy_billing (
  id bigserial PRIMARY KEY,
  billing_period text NOT NULL CHECK (billing_period ~ '^[1-9][0-9]{3}(0[1-9]|1[0-2])$'),
  bill_type text NOT NULL CHECK (bill_type = '消费-使用'),
  list_price numeric(20,6) NOT NULL,
  discount_amount numeric(20,6) NOT NULL,
  payable_amount numeric(20,6) NOT NULL,
  payment_type text NOT NULL,
  product_name text NOT NULL,
  billing_mode text NOT NULL,
  resource_id text NOT NULL,
  resource_name text NOT NULL,
  specification text NOT NULL,
  usage_start timestamp without time zone NOT NULL,
  usage_end timestamp without time zone NOT NULL CHECK (usage_end >= usage_start),
  transaction_time timestamp without time zone NOT NULL,
  usage_type text NOT NULL,
  usage_duration numeric(20,6) NOT NULL,
  usage_quantity numeric(20,6) NOT NULL,
  unit_price numeric(20,6) NOT NULL,
  billing_unit text NOT NULL,
  order_no text NOT NULL
);
CREATE INDEX tyy_billing_period_idx ON public.tyy_billing (billing_period);
CREATE INDEX tyy_billing_usage_start_idx ON public.tyy_billing (usage_start);
COMMIT;
-- Grant SELECT to report users; SELECT, INSERT, DELETE to import users;
-- grant USAGE on public.tyy_billing_id_seq to import users.
