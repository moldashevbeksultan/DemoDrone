-- Demo users for development/testing:
-- admin@dronelab.io / Admin123!
-- pilot@dronelab.io / Client123!
INSERT INTO users (id, email, password_hash, full_name, phone, role, preferred_locale, is_active)
VALUES
    (
        '00000000-0000-0000-0000-000000000001',
        'admin@dronelab.io',
        '$2a$12$8K1p/a0dL1LXMIgoEDFrwOfMQ1N7G/4y5g6k3s1y9E6X2N1q2W3eK',
        'System Administrator',
        '+79001112233',
        'ADMIN',
        'ru',
        TRUE
    ),
    (
        '00000000-0000-0000-0000-000000000002',
        'pilot@dronelab.io',
        '$2a$12$8K1p/a0dL1LXMIgoEDFrwOfMQ1N7G/4y5g6k3s1y9E6X2N1q2W3eK',
        'Alexey Pilot',
        '+79004445566',
        'CLIENT',
        'ru',
        TRUE
    )
ON CONFLICT (email) DO NOTHING;
