-- Retire only the untouched V2 administrator credential. Preserve changed accounts and all IDs.
WITH retired AS (
    UPDATE users SET password_hash = '!bootstrap-required', is_active = false, updated_at = now()
    WHERE id = '00000000-0000-0000-0000-000000000001'
      AND email = 'admin@dronelab.io' AND role = 'ADMIN'
      AND password_hash = '$2a$12$8K1p/a0dL1LXMIgoEDFrwOfMQ1N7G/4y5g6k3s1y9E6X2N1q2W3eK'
    RETURNING id
)
UPDATE refresh_tokens SET revoked_at = now()
WHERE user_id IN (SELECT id FROM retired) AND revoked_at IS NULL;

CREATE INDEX idx_audit_entity_time ON audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_order_items_order ON order_items(order_id);
