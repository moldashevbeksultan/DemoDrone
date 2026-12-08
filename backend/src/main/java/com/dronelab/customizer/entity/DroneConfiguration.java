package com.dronelab.customizer.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "drone_configurations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DroneConfiguration {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "base_drone_id", nullable = false)
    private UUID baseDroneId;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(nullable = false, length = 140)
    private String title;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "color_scheme_json", nullable = false, columnDefinition = "jsonb")
    private String colorSchemeJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selected_components_json", nullable = false, columnDefinition = "jsonb")
    private String selectedComponentsJson;

    @Column(name = "calculated_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal calculatedPrice;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "calculated_specs_json", nullable = false, columnDefinition = "jsonb")
    private String calculatedSpecsJson;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "is_public", nullable = false)
    private boolean isPublic = false;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
