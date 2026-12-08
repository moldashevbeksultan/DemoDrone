-- Classroom catalog constraints only. Preserve existing rules and component IDs.
INSERT INTO component_compatibility_rules(source_component_id, target_component_id, rule_type, reason_ru, reason_en)
SELECT a.id,b.id,r.kind,r.ru,r.en
FROM (VALUES
 ('CMP-MOT-2306','CMP-BAT-6S','REQUIRES','Для набора моторов в этой сборке выберите аккумулятор 6S.','Select the 6S battery for this classroom motor kit.'),
 ('CMP-PROP-CARBON','CMP-GUARD-PRO','INCOMPATIBLE','В учебном каталоге карбоновые винты и защита не сочетаются.','The classroom catalog excludes carbon props with prop guards.')
) AS r(src,dst,kind,ru,en)
JOIN components a ON a.sku=r.src
JOIN components b ON b.sku=r.dst
WHERE NOT EXISTS (SELECT 1 FROM component_compatibility_rules x
 WHERE x.source_component_id=a.id AND x.target_component_id=b.id);
