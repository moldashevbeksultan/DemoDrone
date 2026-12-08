package com.dronelab.ai.service;

public record AiIntent(
        String categorySlug,
        String hullColor,
        String ledColor,
        String propColorHint,
        boolean needsCompactCamera,
        boolean prioritizeSpeed,
        boolean prioritizeEndurance
) {
}
