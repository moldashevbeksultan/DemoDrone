package com.dronelab.arena.dto;

import jakarta.validation.constraints.*;
import java.util.UUID;

public record ArenaSessionRequest(
        @NotBlank @Pattern(regexp = "neon-canyon|training-field") String trackSlug,
        @NotBlank @Pattern(regexp = "RACING|OBSTACLE_COURSE|TIME_CHALLENGE|FLIGHT_TEST") String gameMode,
        UUID configurationId,
        @Min(0) @Max(2000) int score,
        @Min(1) int lapTimeMs,
        @Min(1) @Max(8) int checkpointsPassed,
        @NotBlank @Pattern(regexp = "WEB|ANDROID|IOS") String clientPlatform
) {}
