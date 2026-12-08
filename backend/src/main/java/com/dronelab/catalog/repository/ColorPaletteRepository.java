package com.dronelab.catalog.repository;

import com.dronelab.catalog.entity.ColorPalette;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ColorPaletteRepository extends JpaRepository<ColorPalette, UUID> {
    List<ColorPalette> findAllByActiveTrue();
}
