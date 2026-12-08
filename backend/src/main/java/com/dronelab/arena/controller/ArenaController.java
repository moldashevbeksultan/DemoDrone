package com.dronelab.arena.controller;

import com.dronelab.arena.dto.ArenaSessionRequest;
import com.dronelab.arena.dto.LeaderboardEntryDto;
import com.dronelab.identity.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

@RestController
@RequestMapping("/api/v1/arena")
@Tag(name = "3D Drone Arena", description = "Game sessions, telemetry validation & leaderboard")
public class ArenaController {

    private final List<LeaderboardEntryDto> sessions = new CopyOnWriteArrayList<>();

    @PostMapping("/sessions")
    @Operation(summary = "Submit completed Drone Arena flight session")
    public ResponseEntity<Map<String, Object>> submitSession(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ArenaSessionRequest request
    ) {
        LeaderboardEntryDto entry = new LeaderboardEntryDto(
                principal.getEmail(),
                request.gameMode(),
                request.score(),
                request.lapTimeMs(),
                request.clientPlatform(),
                Instant.now()
        );
        sessions.add(entry);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("saved", true, "score", entry.score()));
    }

    @GetMapping("/tracks/{trackSlug}/leaderboard")
    @Operation(summary = "Get top pilots for an Arena track")
    public ResponseEntity<List<LeaderboardEntryDto>> getLeaderboard(@PathVariable String trackSlug) {
        List<LeaderboardEntryDto> top = sessions.stream()
                .sorted((a, b) -> Integer.compare(b.score(), a.score()))
                .limit(20)
                .toList();
        return ResponseEntity.ok(top);
    }
}
