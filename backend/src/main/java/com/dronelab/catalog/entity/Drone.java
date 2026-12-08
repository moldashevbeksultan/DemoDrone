package com.dronelab.catalog.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "drones")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Drone {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 64)
    private String sku;

    @Column(nullable = false, unique = true, length = 120)
    private String slug;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "name_ru", nullable = false, length = 160)
    private String nameRu;

    @Column(name = "name_en", nullable = false, length = 160)
    private String nameEn;

    @Column(name = "short_desc_ru", nullable = false, length = 300)
    private String shortDescRu;

    @Column(name = "short_desc_en", nullable = false, length = 300)
    private String shortDescEn;

    @Column(name = "description_ru", nullable = false)
    private String descriptionRu;

    @Column(name = "description_en", nullable = false)
    private String descriptionEn;

    @Column(name = "base_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal basePrice;

    @Column(name = "base_weight_g", nullable = false)
    private int baseWeightG;

    @Column(name = "max_flight_time_min", nullable = false)
    private int maxFlightTimeMin;

    @Column(name = "max_speed_kmh", nullable = false)
    private int maxSpeedKmh;

    @Column(name = "max_range_km", nullable = false, precision = 6, scale = 2)
    private BigDecimal maxRangeKm;

    @Column(name = "max_payload_g", nullable = false)
    private int maxPayloadG;

    @Column(name = "thumbnail_url", length = 512)
    private String thumbnailUrl;

    @Column(name = "model_glb_url", length = 512)
    private String modelGlbUrl;

    @Column(name = "is_customizable", nullable = false)
    private boolean customizable = true;

    @Column(name = "is_featured", nullable = false)
    private boolean featured = false;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "stock_qty", nullable = false)
    private int stockQty;
}
