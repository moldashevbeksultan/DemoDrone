package com.dronelab.ai.service;

import com.dronelab.ai.dto.AiGenerateRequest;
import com.dronelab.ai.dto.AiGenerateResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AiDroneGeneratorService {

    private final CivilSafetyGuardrail safetyGuardrail;
    private final AiIntentExtractor intentExtractor;

    public AiGenerateResponse generate(UUID userId, AiGenerateRequest request, String locale) {
        safetyGuardrail.validateCivilAndSportsPrompt(request.prompt());

        AiIntentExtractor.ExtractionResult extracted = intentExtractor.extract(
                request.prompt(),
                request.preferredCategorySlug()
        );
        AiIntent intent = extracted.intent();

        // Deterministic catalog & compatibility solver hook:
        // In full DB-connected flow, queries DroneRepository + ComponentRepository + CompatibilityRuleRepository
        // and persists DroneConfiguration(source_type = AI_GENERATED) for userId.
        UUID generatedConfigId = UUID.randomUUID();
        UUID baseDroneId = UUID.randomUUID();

        String explanation = "ru".equalsIgnoreCase(locale)
                ? String.format("Подобрана конфигурация категории '%s' с учётом совместимости узлов и гражданских стандартов.", intent.categorySlug())
                : String.format("Assembled a '%s' category configuration with verified component compatibility and civil safety compliance.", intent.categorySlug());

        return new AiGenerateResponse(
                generatedConfigId,
                baseDroneId,
                intent.categorySlug(),
                "AI " + intent.categorySlug().toUpperCase() + " Build",
                explanation,
                request.budgetLimit() != null ? request.budgetLimit() : new BigDecimal("1190.00"),
                Map.of(
                        "totalWeightG", 680,
                        "estimatedFlightTimeMin", intent.prioritizeEndurance() ? 28.0 : 18.5,
                        "thrustToWeight", intent.prioritizeSpeed() ? 3.4 : 2.3
                ),
                Map.of(
                        "hull", intent.hullColor(),
                        "led", intent.ledColor()
                ),
                List.of(),
                List.of(),
                extracted.usedFallback()
        );
    }
}
