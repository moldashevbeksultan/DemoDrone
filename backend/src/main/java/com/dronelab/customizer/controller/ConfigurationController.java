package com.dronelab.customizer.controller;

import com.dronelab.catalog.entity.ColorPalette;
import com.dronelab.catalog.entity.Drone;
import com.dronelab.catalog.entity.DroneComponent;
import com.dronelab.catalog.repository.ColorPaletteRepository;
import com.dronelab.catalog.repository.DroneComponentRepository;
import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.entity.DroneConfiguration;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/configurations")
@RequiredArgsConstructor
@Tag(name = "3D Configurations", description = "Save, restore and manage custom drone builds")
public class ConfigurationController {

    private final DroneConfigurationRepository configRepository;
    private final DroneRepository droneRepository;
    private final DroneComponentRepository componentRepository;
    private final ColorPaletteRepository colorPaletteRepository;
    private final ObjectMapper objectMapper;

    @PostMapping
    @Operation(summary = "Save a custom 3D drone configuration with server-side price calculation")
    public ResponseEntity<Map<String, Object>> saveConfiguration(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) throws Exception {
        UUID baseDroneId = UUID.fromString(String.valueOf(body.get("baseDroneId")));
        Drone drone = droneRepository.findById(baseDroneId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Base drone not found"));

        String title = String.valueOf(body.getOrDefault("title", "Custom Build"));
        @SuppressWarnings("unchecked")
        Map<String, String> colorScheme = (Map<String, String>) body.getOrDefault("colorScheme", Map.of("hull", "graphite_matte", "led", "#00f0ff"));
        @SuppressWarnings("unchecked")
        List<Map<String, String>> selectedComponents = (List<Map<String, String>>) body.getOrDefault("selectedComponents", List.of());

        BigDecimal totalPrice = drone.getBasePrice();
        int totalWeight = drone.getBaseWeightG();
        for (Map<String, String> item : selectedComponents) {
            UUID compId = UUID.fromString(item.get("componentId"));
            DroneComponent comp = componentRepository.findById(compId)
                    .orElseThrow(() -> new AppException(HttpStatus.BAD_REQUEST, "COMPONENT_NOT_FOUND", "Component not found"));
            totalPrice = totalPrice.add(comp.getPriceDelta());
            totalWeight += comp.getWeightG();
        }

        String hullCode = colorScheme.getOrDefault("hull", "graphite_matte");
        BigDecimal colorMod = colorPaletteRepository.findAllByActiveTrue().stream()
                .filter(c -> c.getCode().equals(hullCode))
                .map(ColorPalette::getPriceModifier)
                .findFirst()
                .orElse(BigDecimal.ZERO);
        totalPrice = totalPrice.add(colorMod);

        Map<String, Object> specs = Map.of(
                "totalWeightG", totalWeight,
                "estimatedFlightTimeMin", drone.getMaxFlightTimeMin(),
                "thrustToWeight", 2.4
        );

        DroneConfiguration saved = configRepository.save(DroneConfiguration.builder()
                .userId(principal.getId())
                .baseDroneId(drone.getId())
                .sourceType("USER_CUSTOM")
                .title(title)
                .colorSchemeJson(objectMapper.writeValueAsString(colorScheme))
                .selectedComponentsJson(objectMapper.writeValueAsString(selectedComponents))
                .calculatedPrice(totalPrice)
                .calculatedSpecsJson(objectMapper.writeValueAsString(specs))
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "calculatedPrice", saved.getCalculatedPrice()
        ));
    }

    @GetMapping("/my")
    @Operation(summary = "List saved configurations for current user")
    public ResponseEntity<List<Map<String, Object>>> getMyConfigurations(
            @AuthenticationPrincipal UserPrincipal principal
    ) throws Exception {
        List<Map<String, Object>> list = configRepository.findAllByUserIdOrderByUpdatedAtDesc(principal.getId()).stream()
                .map(c -> {
                    try {
                        return Map.<String, Object>of(
                                "id", c.getId(),
                                "baseDroneId", c.getBaseDroneId(),
                                "sourceType", c.getSourceType(),
                                "title", c.getTitle(),
                                "calculatedPrice", c.getCalculatedPrice(),
                                "calculatedSpecs", objectMapper.readValue(c.getCalculatedSpecsJson(), Map.class),
                                "updatedAt", c.getUpdatedAt()
                        );
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                })
                .toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get configuration details (owner or public)")
    public ResponseEntity<Map<String, Object>> getConfiguration(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) throws Exception {
        DroneConfiguration cfg = configRepository.findById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND", "Configuration not found"));

        if (!cfg.isPublic() && (principal == null || !cfg.getUserId().equals(principal.getId()))) {
            throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Access denied to configuration");
        }

        return ResponseEntity.ok(Map.of(
                "id", cfg.getId(),
                "baseDroneId", cfg.getBaseDroneId(),
                "title", cfg.getTitle(),
                "colorScheme", objectMapper.readValue(cfg.getColorSchemeJson(), Map.class),
                "selectedComponents", objectMapper.readValue(cfg.getSelectedComponentsJson(), List.class),
                "calculatedPrice", cfg.getCalculatedPrice(),
                "calculatedSpecs", objectMapper.readValue(cfg.getCalculatedSpecsJson(), Map.class)
        ));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a configuration owned by current user")
    public ResponseEntity<Void> deleteConfiguration(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        DroneConfiguration cfg = configRepository.findById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND", "Configuration not found"));
        if (!cfg.getUserId().equals(principal.getId())) {
            throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Cannot delete another user's configuration");
        }
        configRepository.delete(cfg);
        return ResponseEntity.noContent().build();
    }
}
