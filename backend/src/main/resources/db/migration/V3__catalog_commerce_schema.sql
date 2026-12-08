-- V3: Catalog, Components, Compatibility, Configurations, Commerce, Reviews, Notifications, Audit

CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(40) NOT NULL UNIQUE,
    name_ru VARCHAR(80) NOT NULL,
    name_en VARCHAR(80) NOT NULL,
    description_ru TEXT,
    description_en TEXT,
    icon_key VARCHAR(64) NOT NULL DEFAULT 'drone',
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE drones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku VARCHAR(64) NOT NULL UNIQUE,
    slug VARCHAR(120) NOT NULL UNIQUE,
    category_id UUID NOT NULL REFERENCES categories(id),
    name_ru VARCHAR(160) NOT NULL,
    name_en VARCHAR(160) NOT NULL,
    short_desc_ru VARCHAR(300) NOT NULL,
    short_desc_en VARCHAR(300) NOT NULL,
    description_ru TEXT NOT NULL,
    description_en TEXT NOT NULL,
    base_price NUMERIC(12,2) NOT NULL CHECK (base_price >= 0),
    base_weight_g INT NOT NULL CHECK (base_weight_g > 0),
    max_flight_time_min INT NOT NULL CHECK (max_flight_time_min > 0),
    max_speed_kmh INT NOT NULL CHECK (max_speed_kmh > 0),
    max_range_km NUMERIC(6,2) NOT NULL CHECK (max_range_km > 0),
    max_payload_g INT NOT NULL DEFAULT 0,
    thumbnail_url VARCHAR(512),
    model_glb_url VARCHAR(512),
    is_customizable BOOLEAN NOT NULL DEFAULT TRUE,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    stock_qty INT NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_drones_category_active ON drones (category_id, is_active, base_price);

CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku VARCHAR(64) NOT NULL UNIQUE,
    slot VARCHAR(40) NOT NULL CHECK (slot IN ('PROPELLER', 'MOTOR', 'CAMERA_GIMBAL', 'BATTERY', 'LED_KIT', 'PROP_GUARD')),
    name_ru VARCHAR(140) NOT NULL,
    name_en VARCHAR(140) NOT NULL,
    price_delta NUMERIC(10,2) NOT NULL DEFAULT 0,
    weight_g INT NOT NULL DEFAULT 0,
    thrust_g INT NOT NULL DEFAULT 0,
    battery_mah INT NOT NULL DEFAULT 0,
    flight_time_delta_min NUMERIC(5,2) NOT NULL DEFAULT 0,
    model_glb_url VARCHAR(512),
    required_glb_name VARCHAR(120) NOT NULL,
    stock_qty INT NOT NULL DEFAULT 10,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE component_compatibility_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    target_component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    rule_type VARCHAR(20) NOT NULL CHECK (rule_type IN ('REQUIRES', 'INCOMPATIBLE')),
    reason_ru VARCHAR(255) NOT NULL,
    reason_en VARCHAR(255) NOT NULL
);

CREATE TABLE color_palettes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(40) NOT NULL UNIQUE,
    name_ru VARCHAR(64) NOT NULL,
    name_en VARCHAR(64) NOT NULL,
    hex_color VARCHAR(7) NOT NULL,
    price_modifier NUMERIC(8,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE drone_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    base_drone_id UUID NOT NULL REFERENCES drones(id),
    source_type VARCHAR(20) NOT NULL CHECK (source_type IN ('USER_CUSTOM', 'AI_GENERATED', 'SYSTEM_PRESET')),
    title VARCHAR(140) NOT NULL,
    color_scheme_json JSONB NOT NULL,
    selected_components_json JSONB NOT NULL,
    calculated_price NUMERIC(12,2) NOT NULL CHECK (calculated_price >= 0),
    calculated_specs_json JSONB NOT NULL,
    version INT NOT NULL DEFAULT 1,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_configs_user_updated ON drone_configurations (user_id, updated_at DESC);

CREATE TABLE favorites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    drone_id UUID REFERENCES drones(id) ON DELETE CASCADE,
    configuration_id UUID REFERENCES drone_configurations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_favorite_target CHECK (
        (drone_id IS NOT NULL AND configuration_id IS NULL) OR
        (drone_id IS NULL AND configuration_id IS NOT NULL)
    )
);

CREATE INDEX idx_favorites_user ON favorites (user_id);

CREATE TABLE carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cart_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    drone_id UUID REFERENCES drones(id),
    configuration_id UUID REFERENCES drone_configurations(id),
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price_snapshot NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cart_item_target CHECK (
        (drone_id IS NOT NULL AND configuration_id IS NULL) OR
        (drone_id IS NULL AND configuration_id IS NOT NULL)
    )
);

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(32) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(24) NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'ASSEMBLING', 'QUALITY_CHECK', 'SHIPPED', 'DELIVERED', 'CANCELLED')),
    total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    shipping_address_json JSONB NOT NULL,
    payment_method VARCHAR(32) NOT NULL,
    payment_status VARCHAR(24) NOT NULL CHECK (payment_status IN ('UNPAID', 'PENDING_PROVIDER', 'PAID', 'REFUNDED')),
    customer_note TEXT,
    idempotency_key VARCHAR(64) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC);

CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    drone_id UUID REFERENCES drones(id),
    configuration_id UUID REFERENCES drone_configurations(id),
    item_title_snapshot VARCHAR(200) NOT NULL,
    config_snapshot_json JSONB NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12,2) NOT NULL,
    line_total NUMERIC(12,2) NOT NULL
);

CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    drone_id UUID NOT NULL REFERENCES drones(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    is_approved BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id),
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id UUID,
    payload_diff_json JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
