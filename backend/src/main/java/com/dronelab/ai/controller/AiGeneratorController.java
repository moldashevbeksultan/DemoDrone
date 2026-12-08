package com.dronelab.ai.controller;

import com.dronelab.ai.dto.AiGenerateRequest;
import com.dronelab.ai.dto.AiGenerateResponse;
import com.dronelab.ai.service.AiDroneGeneratorService;
import com.dronelab.identity.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Drone Generator", description = "Civil & sports AI-assisted drone configuration")
public class AiGeneratorController {

    private final AiDroneGeneratorService aiDroneGeneratorService;

    @org.springframework.beans.factory.annotation.Value("${app.ai.api-key:}")
    private String key;

    @GetMapping("/mode")
    public java.util.Map<String,Boolean> mode() {
        return java.util.Map.of("local",key.isBlank());
    }

    @PostMapping("/generate")
    @Operation(summary = "Generate a compatible civil/sports drone configuration from natural language")
    public ResponseEntity<AiGenerateResponse> generate(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale,
            @Valid @RequestBody AiGenerateRequest request
    ) {
        return ResponseEntity.ok(aiDroneGeneratorService.generate(principal.getId(), request, locale));
    }
}
