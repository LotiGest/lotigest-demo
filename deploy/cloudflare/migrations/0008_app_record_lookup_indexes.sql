-- Index the sale-to-payment lookup used for payment reconciliation.
CREATE INDEX IF NOT EXISTS app_records_sales_id_idx
  ON app_records (json_extract(payload, '$.id'))
  WHERE key LIKE '["sales",%';

CREATE INDEX IF NOT EXISTS app_records_payments_sale_id_idx
  ON app_records (json_extract(payload, '$.saleId'))
  WHERE key LIKE '["payments",%' AND json_valid(payload);
