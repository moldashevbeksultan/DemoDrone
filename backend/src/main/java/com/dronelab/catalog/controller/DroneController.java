package com.dronelab.catalog.controller;

import com.dronelab.catalog.entity.Drone;
import com.dronelab.catalog.repository.ColorPaletteRepository;
import com.dronelab.catalog.repository.DroneComponentRepository;
import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.common.exception.AppException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/drones")
@RequiredArgsConstructor
@Tag(name = "Catalog", description = "Drone catalog, search, filters & 3D customizer schema")
public class DroneController {

    private final DroneRepository droneRepository;
    private final DroneComponentRepository componentRepository;
    private final ColorPaletteRepository colorPaletteRepository;

    @GetMapping
    @Operation(summary = "Search and filter drones")
    public ResponseEntity<Page<Map<String, Object>>> searchDrones(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) Boolean customizable,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        Page<Map<String, Object>> result = droneRepository
                .searchDrones(category, featured, customizable, q, PageRequest.of(page, Math.min(size, 100)))
                .map(d -> toDroneDto(d, isEn));
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{slugOrId}")
    @Operation(summary = "Get drone details by slug or UUID")
    public ResponseEntity<Map<String, Object>> getDrone(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @PathVariable String slugOrId
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        Drone drone;
        try {
            UUID id = UUID.fromString(slugOrId);
            drone = droneRepository.findById(id)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
        } catch (IllegalArgumentException ex) {
            drone = droneRepository.findBySlugAndActiveTrue(slugOrId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
        }
        return ResponseEntity.ok(toDroneDto(drone, isEn));
    }

    @GetMapping("/{id}/customizer-schema")
    @Operation(summary = "Get 3D customizer schema (components, colors, rules) for a drone")
    public ResponseEntity<Map<String, Object>> getCustomizerSchema(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @PathVariable UUID id
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        Drone drone = droneRepository.findById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));

        var components = componentRepository.findAllByActiveTrue().stream()
                .map(c -> Map.<String, Object>of(
                        "id", c.getId(),
                        "sku", c.getSku(),
                        "slot", c.getSlot(),
                        "name", isEn ? c.getNameEn() : c.getNameRu(),
                        "priceDelta", c.getPriceDelta(),
                        "weightG", c.getWeightG(),
                        "thrustG", c.getThrustG(),
                        "batteryMah", c.getBatteryMah(),
                        "flightTimeDeltaMin", c.getFlightTimeDeltaMin(),
                        "requiredGlbName", c.getRequiredGlbName()
                ))
                .toList();

        var colors = colorPaletteRepository.findAllByActiveTrue().stream()
                .map(col -> Map.<String, Object>of(
                        "code", col.getCode(),
                        "name", isEn ? col.getNameEn() : col.getNameRu(),
                        "hex", col.getHexColor(),
                        "priceModifier", col.getPriceModifier()
                ))
                .toList();

        return ResponseEntity.ok(Map.of(
                "droneId", drone.getId(),
                "droneName", isEn ? drone.getNameEn() : drone.getNameRu(),
                "basePrice", drone.getBasePrice(),
                "baseWeightG", drone.getBaseWeightG(),
                "baseFlightTimeMin", drone.getMaxFlightTimeMin(),
                "requiredBaseGlbName", drone.getSlug() + ".glb",
                "components", components,
                "rules", List.of(),
                "colors", colors
        ));
    }

    private Map<String, Object> toDroneDto(Drone d, boolean isEn) {
        return Map.ofEntries(
                Map.entry("id", d.getId()),
                Map.entry("sku", d.getSku()),
                Map.entry("slug", d.getSlug()),
                Map.entry("categorySlug", d.getCategory().getSlug()),
                Map.entry("categoryName", isEn ? d.getCategory().getNameEn() : d.getCategory().getNameRu()),
                Map.entry("name", isEn ? d.getNameEn() : d.getNameRu()),
                Map.entry("shortDesc", isEn ? d.getShortDescEn() : d.getShortDescRu()),
                Map.entry("description", isEn ? d.getDescriptionEn() : d.getDescriptionRu()),
                Map.entry("basePrice", d.getBasePrice()),
                Map.entry("baseWeightG", d.getBaseWeightG()),
                Map.entry("maxFlightTimeMin", d.getMaxFlightTimeMin()),
                Map.entry("maxSpeedKmh", d.getMaxSpeedKmh()),
                Map.entry("maxRangeKm", d.getMaxRangeKm()),
                Map.entry("maxPayloadG", d.getMaxPayloadG()),
                Map.entry("customizable", d.isCustomizable()),
                Map.entry("featured", d.isFeatured()),
                Map.entry("stockQty", d.getStockQty())
        );
    }
}
