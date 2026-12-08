package com.dronelab.arena.dto;

import java.time.Instant;

public record LeaderboardEntryDto(
        String pilotName,
        String gameMode,
        int score,
        int lapTimeMs,
        String clientPlatform,
        Instant recordedAt
) {
}
