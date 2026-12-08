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

import org.springframework.data.domain.Sort;
import com.dronelab.catalog.repository.CompatibilityRuleRepository;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/drones")
@RequiredArgsConstructor
@Tag(name = "Catalog", description = "Drone catalog, search, filters & 3D customizer schema")
public class DroneController {

    private final com.dronelab.customizer.service.BuildCount counts;
    private final CompatibilityRuleRepository rules;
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
            @RequestParam(defaultValue = "") String sort,
            @RequestParam(defaultValue = "20") int size
    ) {
        boolean isEn = locale.toLowerCase(java.util.Locale.ROOT).startsWith("en");
        Sort order = switch (sort) {
            case "priceAsc" -> Sort.by("basePrice");
            case "priceDesc" -> Sort.by("basePrice").descending();
            case "name" -> Sort.by(isEn ? "nameEn" : "nameRu");
            default -> Sort.by("id");
        };
        Page<Map<String, Object>> result = droneRepository
                .searchDrones(category, featured, customizable, q, PageRequest.of(Math.max(0,page), Math.max(1,Math.min(size,100)), order.and(Sort.by("id"))))
                .map(d -> toDroneDto(d, isEn));
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{slugOrId}")
    @Operation(summary = "Get drone details by slug or UUID")
    public ResponseEntity<Map<String, Object>> getDrone(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @PathVariable String slugOrId
    ) {
        boolean isEn = locale.toLowerCase(java.util.Locale.ROOT).startsWith("en");
        Drone drone;
        try {
            UUID id = UUID.fromString(slugOrId);
            drone = droneRepository.findByIdAndActiveTrueAndCategoryActiveTrue(id)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
        } catch (IllegalArgumentException ex) {
            drone = droneRepository.findBySlugAndActiveTrueAndCategoryActiveTrue(slugOrId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
        }
        return ResponseEntity.ok(toDroneDto(drone, isEn));
    }

    @GetMapping("/{id}/customizer-schema")
    @Operation(summary = "Get 3D customizer schema (components, colors, rules) for a drone")
    public ResponseEntity<Map<String, Object>> getCustomizerSchema(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @RequestParam(defaultValue = "false") boolean includeOutOfStock,
            @PathVariable UUID id
    ) {
        boolean isEn = locale.toLowerCase(java.util.Locale.ROOT).startsWith("en");
        Drone drone = droneRepository.findByIdAndActiveTrueAndCategoryActiveTrue(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));

        var activeParts = componentRepository.findAllByActiveTrue();
        var activeColors = colorPaletteRepository.findAllByActiveTrue();
        var constraints = rules.findAll();
        var components = activeParts.stream()
                .filter(c -> includeOutOfStock || c.getStockQty() > 0)
                .map(c -> Map.ofEntries(
                        Map.entry("id", c.getId()),
                        Map.entry("sku", c.getSku()),
                        Map.entry("slot", c.getSlot()),
                        Map.entry("name", isEn ? c.getNameEn() : c.getNameRu()),
                        Map.entry("stockQty", c.getStockQty()),
                        Map.entry("priceDelta", c.getPriceDelta()),
                        Map.entry("weightG", c.getWeightG()),
                        Map.entry("thrustG", c.getThrustG()),
                        Map.entry("batteryMah", c.getBatteryMah()),
                        Map.entry("flightTimeDeltaMin", c.getFlightTimeDeltaMin()),
                        Map.entry("requiredGlbName", c.getRequiredGlbName())
                ))
                .toList();

        var colors = activeColors.stream()
                .map(col -> Map.<String, Object>of(
                        "code", col.getCode(),
                        "name", isEn ? col.getNameEn() : col.getNameRu(),
                        "hex", col.getHexColor(),
                        "priceModifier", col.getPriceModifier()
                ))
                .toList();

        var schema = new java.util.LinkedHashMap<String,Object>(Map.of(
                "droneId", drone.getId(),
                "droneName", isEn ? drone.getNameEn() : drone.getNameRu(),
                "basePrice", drone.getBasePrice(),
                "baseWeightG", drone.getBaseWeightG(),
                "baseFlightTimeMin", drone.getMaxFlightTimeMin(),
                "requiredBaseGlbName", drone.getSlug() + ".glb",
                "components", components,
                "rules", constraints.stream().map(r -> Map.of(
                        "sourceComponentId",r.getSourceComponentId(),"targetComponentId",r.getTargetComponentId(),
                        "ruleType",r.getRuleType(),"reason",isEn?r.getReasonEn():r.getReasonRu())).toList(),
                "colors", colors
        ));
        schema.put("compatibleBuildCount",counts.count(drone,activeParts,activeColors,constraints));
        schema.put("droneSku",drone.getSku());
        schema.put("categorySlug",drone.getCategory().getSlug());
        schema.put("maxPayloadG",drone.getMaxPayloadG());
        return ResponseEntity.ok(schema);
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
