package com.dronelab.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class AiIntentExtractor {

    private final ObjectMapper objectMapper;

    @Value("${app.ai.api-key:}")
    private String apiKey;

    @Value("${app.ai.api-url:https://api.openai.com/v1/chat/completions}")
    private String apiUrl;

    @Value("${app.ai.model:gpt-4o-mini}")
    private String model;

    public ExtractionResult extract(String prompt, String preferredCategory) {
        if (apiKey == null || apiKey.isBlank()) {
            return new ExtractionResult(ruleBasedExtract(prompt, preferredCategory), true);
        }

        try {
            var transport = new org.springframework.http.client.SimpleClientHttpRequestFactory();
            transport.setConnectTimeout(3000);
            transport.setReadTimeout(8000);
            RestClient client = RestClient.builder().requestFactory(transport).build();
            String systemPrompt = "Extract drone configuration intent as JSON with fields: " +
                    "categorySlug (one of: cinematic, racing, freestyle, industrial, agricultural, inspection, delivery, custom), " +
                    "hullColor (graphite_matte, obsidian_black, titanium_silver, neon_cyan, coral_red, forest_green, solar_yellow, pearl_white), " +
                    "ledColor (hex like #00f0ff), propColorHint (string), " +
                    "needsCompactCamera (boolean), prioritizeSpeed (boolean), prioritizeEndurance (boolean).";

            Map<String, Object> body = Map.of(
                    "model", model,
                    "response_format", Map.of("type", "json_object"),
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", prompt)
                    )
            );

            String raw = client.post()
                    .uri(apiUrl)
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(raw);
            String content = root.path("choices").get(0).path("message").path("content").asText();
            AiIntent intent = objectMapper.readValue(content, AiIntent.class);
            if (intent == null || intent.categorySlug()==null || intent.ledColor()==null || !intent.ledColor().matches("#[a-fA-F0-9]{6}"))
                return new ExtractionResult(ruleBasedExtract(prompt,preferredCategory),true);
            return new ExtractionResult(intent, false);
        } catch (Exception ex) {
            log.warn("External AI API unavailable, using rule-based fallback");
            return new ExtractionResult(ruleBasedExtract(prompt, preferredCategory), true);
        }
    }

    private AiIntent ruleBasedExtract(String prompt, String preferredCategory) {
        String lower = prompt.toLowerCase(java.util.Locale.ROOT).replace('ё','е');

        String category = preferredCategory != null && !preferredCategory.isBlank()
                ? preferredCategory
                : detectCategory(lower);

        String hullColor = BuildPreferences.paint(lower);
        if (hullColor == null) hullColor = "graphite_matte";
        String ledColor = "#00f0ff";
        if (lower.contains("purple") || lower.contains("фиолет")) ledColor = "#8b5cf6";
        else if (lower.contains("green") || lower.contains("зелен")) ledColor = "#22c55e";
        else if (lower.contains("red") || lower.contains("красн")) ledColor = "#f43f5e";
        else if (lower.contains("yellow") || lower.contains("желт")) ledColor = "#ffca38";
        else if (lower.contains("blue") || lower.contains("син")) ledColor = "#3182ff";

        String propHint = (lower.contains("red") || lower.contains("красн")) ? "red" : "cyan";
        boolean compactCam = lower.contains("compact") || lower.contains("camera") || lower.contains("камер") || lower.contains("съемк");
        boolean speed = lower.contains("fast") || lower.contains("racing") || lower.contains("freestyle") || lower.contains("быстр");
        boolean endurance = lower.contains("long") || lower.contains("endurance") || lower.contains("долг") || lower.contains("длит") || lower.contains("дольше") || lower.contains("автоном") || lower.contains("дальност");

        return new AiIntent(category, hullColor, ledColor, propHint, compactCam, speed, endurance);
    }

    private String detectCategory(String lower) {
        if (lower.contains("freestyle") || lower.contains("фристайл")) return "freestyle";
        if (lower.contains("racing") || lower.contains("race") || lower.contains("гонк") || lower.contains("гоноч")) return "racing";
        if (lower.contains("cinem") || lower.contains("film") || lower.contains("съемк") || lower.contains("кино")) return "cinematic";
        if (lower.contains("agri") || lower.contains("farm") || lower.contains("агро") || lower.contains("полей") || lower.contains("ферм") || lower.contains("посев")) return "agricultural";
        if (lower.contains("inspect") || lower.contains("инспекц") || lower.contains("осмотр")) return "inspection";
        if (lower.contains("deliver") || lower.contains("достав") || lower.contains("курьер") || lower.contains("parcel")) return "delivery";
        if (lower.contains("industr") || lower.contains("промышл")) return "industrial";
        if (lower.contains("custom") || lower.contains("кастом")) return "custom";
        return null;
    }

    public record ExtractionResult(AiIntent intent, boolean usedFallback) {}
}
