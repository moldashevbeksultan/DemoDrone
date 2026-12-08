package com.dronelab.arena.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.util.UUID;

public record ArenaSessionRequest(
        @NotBlank String trackSlug,
        @NotBlank String gameMode,
        UUID configurationId,
        @Min(0) int score,
        @Min(0) int lapTimeMs,
        @Min(0) int checkpointsPassed,
        @NotBlank String clientPlatform
) {
}
