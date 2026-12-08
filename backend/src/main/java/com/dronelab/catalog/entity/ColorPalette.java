package com.dronelab.catalog.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "color_palettes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ColorPalette {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(name = "name_ru", nullable = false, length = 64)
    private String nameRu;

    @Column(name = "name_en", nullable = false, length = 64)
    private String nameEn;

    @Column(name = "hex_color", nullable = false, length = 7)
    private String hexColor;

    @Column(name = "price_modifier", nullable = false, precision = 8, scale = 2)
    private BigDecimal priceModifier;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}
