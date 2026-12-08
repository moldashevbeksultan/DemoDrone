ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_idempotency_key_key;
CREATE UNIQUE INDEX orders_user_retry ON orders(user_id,idempotency_key);
