package com.dronelab.catalog.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "components")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DroneComponent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 64)
    private String sku;

    @Column(nullable = false, length = 40)
    private String slot;

    @Column(name = "name_ru", nullable = false, length = 140)
    private String nameRu;

    @Column(name = "name_en", nullable = false, length = 140)
    private String nameEn;

    @Column(name = "price_delta", nullable = false, precision = 10, scale = 2)
    private BigDecimal priceDelta;

    @Column(name = "weight_g", nullable = false)
    private int weightG;

    @Column(name = "thrust_g", nullable = false)
    private int thrustG;

    @Column(name = "battery_mah", nullable = false)
    private int batteryMah;

    @Column(name = "flight_time_delta_min", nullable = false, precision = 5, scale = 2)
    private BigDecimal flightTimeDeltaMin;

    @Column(name = "model_glb_url", length = 512)
    private String modelGlbUrl;

    @Column(name = "required_glb_name", nullable = false, length = 120)
    private String requiredGlbName;

    @Column(name = "stock_qty", nullable = false)
    private int stockQty;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}
