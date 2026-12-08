package com.dronelab.ai.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record AiGenerateResponse(
        UUID configurationId,
        UUID baseDroneId,
        String baseDroneSku,
        String categorySlug,
        String title,
        String explanation,
        BigDecimal calculatedPrice,
        Map<String, Object> calculatedSpecs,
        Map<String, String> colorScheme,
        String hullHex,
        List<SelectedComponentDto> selectedComponents,
        List<AlternativeComponentDto> alternatives,
        boolean usedFallback
) {
    public record SelectedComponentDto(
            String slotKey,
            UUID componentId,
            String sku,
            String name,
            BigDecimal priceDelta
    ) {}

    public record AlternativeComponentDto(
            String slotKey,
            UUID componentId,
            String sku,
            String name,
            BigDecimal priceDelta
    ) {}
}
