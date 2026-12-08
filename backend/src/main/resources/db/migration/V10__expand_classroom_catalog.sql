-- Fictional classroom models. Figures describe the simulator catalog only.
-- Resolve references by existing keys, including installations with their own UUIDs.
ALTER TABLE components DROP CONSTRAINT components_slot_check;
ALTER TABLE components ADD CONSTRAINT components_slot_check CHECK
    (slot IN ('FRAME','PROPELLER','MOTOR','CAMERA_GIMBAL','BATTERY','LED_KIT','PROP_GUARD'));

INSERT INTO drones(id,sku,slug,category_id,name_ru,name_en,short_desc_ru,short_desc_en,
    description_ru,description_en,base_price,base_weight_g,max_flight_time_min,max_speed_kmh,
    max_range_km,max_payload_g,is_customizable,is_featured,stock_qty)
SELECT md5('lesson-drone-'||v.sku)::uuid,v.sku,v.slug,c.id,v.model,v.model,v.ru,v.en,
    v.ru||'. Учебная модель серии '||v.model||'.',v.en||'. Classroom model in the '||v.model||' series.',
    v.price,v.mass,v.minutes,v.speed,v.distance,v.payload,true,v.featured,40
FROM (VALUES
 ('cinematic','DL-LUMA-S','luma-pocket','Luma Pocket','Карманная модель для путевых видеодневников','Pocket model for travel diaries',560,380,22,46,5,150,false),
 ('cinematic','DL-PRISM-8','prism-studio','Prism Studio 8','Студийная платформа для панорам и длинных дублей','Studio platform for panoramas and long takes',2180,1280,44,68,15,650,true),
 ('racing','DL-SPRINT-2','sprint-mini','Sprint Mini','Компактная модель для первых кругов на учебной трассе','Compact model for first laps on the training track',325,265,10,98,2,105,false),
 ('racing','DL-FLUX-R','flux-circuit','Flux Circuit R','Скоростная модель для открытых спортивных трасс','Fast model for outdoor race circuits',1090,440,15,185,6,145,false),
 ('freestyle','DL-KITE-3','kite-pop','Kite Pop','Лёгкая модель для отработки поворотов и скольжения','Light model for practising turns and slides',395,300,14,90,3,120,false),
 ('freestyle','DL-ORBIT-X','orbit-flow','Orbit Flow X','Модель для длинных серий фигур на арене','Designed for extended trick sequences in the arena',980,520,21,150,7,210,false),
 ('industrial','DL-ATLAS-S','atlas-yard','Atlas Yard','Обзор складских площадок с высоты','Aerial overview of warehouse yards',890,810,26,51,6,400,false),
 ('industrial','DL-FOUNDRY-M','foundry-map','Foundry Map','Панорамная съёмка строительных площадок','Panoramic surveys of construction sites',1690,1250,38,60,12,720,true),
 ('industrial','DL-GANTRY-L','gantry-survey','Gantry Survey','Длительные учебные облёты производственных территорий','Extended classroom surveys of industrial sites',2890,1850,51,59,17,1100,false),
 ('agricultural','DL-SPROUT-S','sprout-scout','Sprout Scout','Осмотр небольших садов и учебных участков','Survey small orchards and school gardens',640,590,25,48,5,260,false),
 ('agricultural','DL-MEADOW-M','meadow-grid','Meadow Grid','Обзор полей по параллельным маршрутам','Map fields on parallel survey routes',1340,1050,37,54,11,550,true),
 ('agricultural','DL-HARVEST-L','harvest-view','Harvest View','Широкие панорамы крупных хозяйств','Wide panoramas of large farms',2440,1640,48,61,16,900,false),
 ('inspection','DL-LENS-S','lens-mini','Lens Mini','Компактная модель для осмотра фасадов','Compact model for facade inspection',720,490,24,50,5,190,false),
 ('inspection','DL-ARCH-M','arch-detail','Arch Detail','Съёмка деталей мостов и архитектуры','Record architectural details on bridges and buildings',1450,980,35,57,10,480,false),
 ('delivery','DL-POST-S','post-hop','Post Hop','Короткие учебные маршруты с небольшой посылкой','Short practice routes with a small parcel',520,540,19,43,4,300,false),
 ('delivery','DL-COURIER-M','courier-loop','Courier Loop','Доставка учебных материалов между корпусами','Carry classroom materials between campus buildings',1150,1020,29,52,8,710,true),
 ('delivery','DL-PARCEL-L','parcel-link','Parcel Link','Дальние маршруты с объёмными учебными макетами','Long routes with bulky classroom props',2070,1740,40,58,14,1350,false),
 ('custom','DL-DOT-S','dot-starter','Dot Starter','Доступная основа для первой самостоятельной сборки','Affordable base for a first custom build',245,285,16,49,3,125,true),
 ('custom','DL-MOSAIC-M','mosaic-lab','Mosaic Lab','Модульная модель для сравнения рам и камер','Modular model for comparing frames and cameras',780,670,28,75,8,370,false),
 ('custom','DL-STUDIO-L','studio-bench','Studio Bench','Универсальная основа для сложных учебных проектов','Versatile base for advanced classroom projects',1520,1150,39,81,12,740,false)
) AS v(category,sku,slug,model,ru,en,price,mass,minutes,speed,distance,payload,featured)
JOIN categories c ON c.slug=v.category
ON CONFLICT DO NOTHING;

INSERT INTO color_palettes(id,code,name_ru,name_en,hex_color,price_modifier)
SELECT md5('lesson-paint-'||code)::uuid,code,ru,en,hex,price FROM (VALUES
 ('coral_red','Коралловый','Coral red','#f05252',25),
 ('forest_green','Лесной зелёный','Forest green','#22835f',28),
 ('solar_yellow','Солнечный жёлтый','Solar yellow','#ffca38',32),
 ('pearl_white','Жемчужный белый','Pearl white','#eeeef5',22)
) AS v(code,ru,en,hex,price) ON CONFLICT DO NOTHING;

INSERT INTO components(id,sku,slot,name_ru,name_en,price_delta,weight_g,thrust_g,battery_mah,
                       flight_time_delta_min,required_glb_name,stock_qty)
SELECT md5('lesson-part-'||sku)::uuid,sku,slot,ru,en,price,mass,thrust,capacity,minutes,lower(sku)||'.glb',40
FROM (VALUES
 ('CMP-FRAME-LITE','FRAME','Лёгкая открытая рама','Light open frame',38,34,0,0,-0.2),
 ('CMP-FRAME-SPORT','FRAME','Спортивная X-рама','Sport X frame',78,70,0,0,-0.5),
 ('CMP-FRAME-FOLD','FRAME','Складная дорожная рама','Folding travel frame',115,108,0,0,-0.8),
 ('CMP-FRAME-CARGO','FRAME','Грузовая рама с платформой','Cargo platform frame',160,195,0,0,-1.5),
 ('CMP-PROP-TRI','PROPELLER','Трёхлопастные винты Sprint','Sprint three-blade props',39,29,290,0,-0.4),
 ('CMP-PROP-BI','PROPELLER','Лёгкие двухлопастные винты','Light two-blade props',19,18,180,0,0.5),
 ('CMP-PROP-WIDE','PROPELLER','Широкие винты Atlas','Atlas wide props',65,52,340,0,1.2),
 ('CMP-CAM-HD','CAMERA_GIMBAL','Мини-камера HD','Mini HD camera',59,32,0,0,-0.4),
 ('CMP-CAM-8K','CAMERA_GIMBAL','Студийная камера 8K','Studio 8K camera',490,210,0,0,-2.8),
 ('CMP-CAM-ZOOM','CAMERA_GIMBAL','Камера с оптическим зумом','Optical zoom camera',320,152,0,0,-2.1),
 ('CMP-CAM-PANO','CAMERA_GIMBAL','Панорамная камера 360°','Panoramic 360° camera',270,120,0,0,-1.8),
 ('CMP-BAT-MINI','BATTERY','Компактный аккумулятор 1200 мА·ч','Compact 1200 mAh battery',39,95,0,1200,2),
 ('CMP-BAT-PLUS','BATTERY','Аккумулятор Plus 3200 мА·ч','Plus 3200 mAh battery',129,320,0,3200,9),
 ('CMP-BAT-MAX','BATTERY','Аккумулятор Max 4800 мА·ч','Max 4800 mAh battery',185,430,0,4800,13),
 ('CMP-MOT-ECO','MOTOR','Экономичные моторы Eco','Eco efficiency motors',68,85,1050,0,1.5),
 ('CMP-MOT-SPORT','MOTOR','Спортивные моторы Flux','Flux sport motors',145,145,1900,0,-1.3),
 ('CMP-MOT-LIFT','MOTOR','Грузовые моторы Atlas','Atlas cargo motors',190,220,2300,0,-1.8),
 ('CMP-LED-RING','LED_KIT','Кольцевая подсветка','Ring lights',18,12,0,0,-0.2),
 ('CMP-LED-DUAL','LED_KIT','Парные световые полосы','Twin light bars',42,25,0,0,-0.4),
 ('CMP-GUARD-LITE','PROP_GUARD','Лёгкие дуги защиты','Light guard arcs',22,35,0,0,-0.5),
 ('CMP-GUARD-CAGE','PROP_GUARD','Замкнутая защитная клетка','Full guard cage',64,105,0,0,-1.6)
) AS v(sku,slot,ru,en,price,mass,thrust,capacity,minutes)
ON CONFLICT DO NOTHING;

INSERT INTO component_compatibility_rules(source_component_id,target_component_id,rule_type,reason_ru,reason_en)
SELECT a.id,b.id,v.kind,v.ru,v.en FROM (VALUES
 ('CMP-FRAME-LITE','CMP-BAT-MAX','INCOMPATIBLE','Учебная лёгкая рама не поддерживает аккумулятор Max.','The classroom light frame excludes the Max battery.'),
 ('CMP-FRAME-FOLD','CMP-GUARD-CAGE','INCOMPATIBLE','Для складной рамы выберите защиту без клетки.','Choose guards without a cage for the folding frame.'),
 ('CMP-PROP-WIDE','CMP-GUARD-LITE','INCOMPATIBLE','Широкие винты не сочетаются с лёгкими дугами.','Wide props exclude light guard arcs.'),
 ('CMP-MOT-LIFT','CMP-FRAME-CARGO','REQUIRES','Грузовые моторы в каталоге требуют грузовой рамы.','Catalog cargo motors require the cargo frame.'),
 ('CMP-MOT-SPORT','CMP-FRAME-SPORT','REQUIRES','Для моторов Flux выберите спортивную раму.','Select the sport frame for Flux motors.')
) AS v(src,dst,kind,ru,en)
JOIN components a ON a.sku=v.src JOIN components b ON b.sku=v.dst
WHERE NOT EXISTS (SELECT 1 FROM component_compatibility_rules r
                  WHERE r.source_component_id=a.id AND r.target_component_id=b.id);
