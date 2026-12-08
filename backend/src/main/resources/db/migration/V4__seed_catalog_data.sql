-- V4: Seed 8 Civil & Sports Categories, Color Palettes, Components & Demo Drones

INSERT INTO categories (id, slug, name_ru, name_en, description_ru, description_en, icon_key, sort_order) VALUES
('10000000-0000-0000-0000-000000000001', 'cinematic', 'Киносъёмка', 'Cinematic', 'Стабилизированные дроны для 4K/8K аэросъёмки', 'Stabilized UAVs for 4K/8K aerial cinematography', 'camera', 1),
('10000000-0000-0000-0000-000000000002', 'racing', 'Гоночные', 'Racing', 'Сверхбыстрые FPV-дроны для спортивных трасс', 'Ultra-fast FPV drones for competitive racing', 'zap', 2),
('10000000-0000-0000-0000-000000000003', 'freestyle', 'Фристайл', 'Freestyle', 'Манёвренные рамы для акробатических полётов', 'Agile frames for acrobatic freestyle flying', 'wind', 3),
('10000000-0000-0000-0000-000000000004', 'industrial', 'Промышленные', 'Industrial', 'Надёжные платформы для корпоративных задач', 'Rugged platforms for industrial operations', 'cpu', 4),
('10000000-0000-0000-0000-000000000005', 'agricultural', 'Агропромышленные', 'Agricultural', 'Дроны для мониторинга полей и опрыскивания', 'UAVs for crop monitoring and precision spraying', 'leaf', 5),
('10000000-0000-0000-0000-000000000006', 'inspection', 'Инспекционные', 'Inspection', 'Дроны для осмотра ЛЭП, мостов и ветряков', 'Drones for powerline, bridge and turbine inspection', 'search', 6),
('10000000-0000-0000-0000-000000000007', 'delivery', 'Доставка', 'Delivery', 'Гражданские грузовые дроны малой и средней дальности', 'Civil cargo drones for short and medium range', 'package', 7),
('10000000-0000-0000-0000-000000000008', 'custom', 'Кастомные', 'Custom', 'Модульные платформы для индивидуальной сборки', 'Modular platforms for custom engineering builds', 'wrench', 8)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO color_palettes (code, name_ru, name_en, hex_color, price_modifier) VALUES
('graphite_matte', 'Матовый графит', 'Graphite Matte', '#1e293b', 0.00),
('obsidian_black', 'Обсидиан', 'Obsidian Black', '#090d16', 35.00),
('titanium_silver', 'Титан', 'Titanium Silver', '#94a3b8', 45.00),
('neon_cyan', 'Неоновый циан', 'Neon Cyan', '#00f0ff', 60.00)
ON CONFLICT (code) DO NOTHING;

INSERT INTO drones (id, sku, slug, category_id, name_ru, name_en, short_desc_ru, short_desc_en, description_ru, description_en, base_price, base_weight_g, max_flight_time_min, max_speed_kmh, max_range_km, max_payload_g, is_customizable, is_featured, stock_qty) VALUES
('20000000-0000-0000-0000-000000000001', 'DL-CINE-X1', 'cinevision-x1', '10000000-0000-0000-0000-000000000001',
 'CineVision X1 Pro', 'CineVision X1 Pro',
 'Флагманский кинодрон с 3-осевым подвесом', 'Flagship cinema drone with 3-axis gimbal',
 'Профессиональная платформа для плавной аэросъёмки в 4K/60fps с низким уровнем шума.',
 'Professional platform for smooth 4K/60fps aerial cinematography with low acoustic signature.',
 1490.00, 920, 34, 72, 12.0, 450, TRUE, TRUE, 15),
('20000000-0000-0000-0000-000000000002', 'DL-RACE-V5', 'apex-racer-v5', '10000000-0000-0000-0000-000000000002',
 'Apex Racer V5', 'Apex Racer V5',
 'Карбоновый гоночный FPV-дрон до 165 км/ч', 'Carbon FPV racing drone up to 165 km/h',
 'Лёгкая гоночная рама 5 дюймов с мгновенным откликом моторов для спортивных соревнований.',
 'Lightweight 5-inch racing frame with instant motor response for competitive drone racing.',
 690.00, 410, 12, 165, 4.5, 100, TRUE, TRUE, 25),
('20000000-0000-0000-0000-000000000003', 'DL-FREE-F7', 'nebula-freestyle-f7', '10000000-0000-0000-0000-000000000003',
 'Nebula Freestyle F7', 'Nebula Freestyle F7',
 'Прочная рама для фристайла и трюков', 'Durable frame for freestyle and acrobatics',
 'Усиленная геометрия лучей и сбалансированный центр тяжести для идеального фристайла.',
 'Reinforced arm geometry and balanced center of gravity for precision freestyle.',
 740.00, 480, 16, 140, 5.0, 150, TRUE, TRUE, 20),
('20000000-0000-0000-0000-000000000004', 'DL-INSP-S2', 'sentinel-inspect-s2', '10000000-0000-0000-0000-000000000006',
 'Sentinel Inspect S2', 'Sentinel Inspect S2',
 'Инспекционный дрон с защитой от ветра', 'Wind-resistant inspection UAV',
 'Разработан для безопасного осмотра промышленных объектов, мостов и солнечных станций.',
 'Engineered for safe inspection of industrial sites, bridges, and solar farms.',
 2150.00, 1350, 42, 65, 15.0, 800, TRUE, FALSE, 8)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO components (id, sku, slot, name_ru, name_en, price_delta, weight_g, thrust_g, battery_mah, flight_time_delta_min, required_glb_name) VALUES
('30000000-0000-0000-0000-000000000001', 'CMP-PROP-CARBON', 'PROPELLER', 'Карбоновые винты 5.1"', 'Carbon Props 5.1"', 45.00, 32, 320, 0, 1.5, 'prop_carbon_51.glb'),
('30000000-0000-0000-0000-000000000002', 'CMP-PROP-SILENT', 'PROPELLER', 'Тихие винты Low-Noise', 'Low-Noise Props', 55.00, 38, 280, 0, 2.5, 'prop_silent.glb'),
('30000000-0000-0000-0000-000000000003', 'CMP-MOT-2306', 'MOTOR', 'Моторы 2306 2450KV', '2306 2450KV Motors', 120.00, 130, 1800, 0, -1.0, 'motor_2306.glb'),
('30000000-0000-0000-0000-000000000004', 'CMP-CAM-4K', 'CAMERA_GIMBAL', 'Компактная 4K камера', 'Compact 4K Camera', 210.00, 95, 0, 0, -1.5, 'cam_4k_compact.glb'),
('30000000-0000-0000-0000-000000000005', 'CMP-BAT-6S', 'BATTERY', 'Аккумулятор 6S 2200mAh', '6S 2200mAh LiPo', 95.00, 260, 0, 2200, 6.0, 'battery_6s_2200.glb'),
('30000000-0000-0000-0000-000000000006', 'CMP-LED-NEON', 'LED_KIT', 'Неоновая LED-подсветка', 'Neon LED Strip Kit', 30.00, 18, 0, 0, -0.3, 'led_neon_kit.glb'),
('30000000-0000-0000-0000-000000000007', 'CMP-GUARD-PRO', 'PROP_GUARD', 'Защита винтов Carbon', 'Carbon Prop Guards', 40.00, 75, 0, 0, -1.2, 'prop_guard_carbon.glb')
ON CONFLICT (sku) DO NOTHING;
