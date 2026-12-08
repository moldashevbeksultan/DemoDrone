package com.dronelab.arena.controller;

import com.dronelab.arena.dto.ArenaSessionRequest;
import com.dronelab.arena.dto.LeaderboardEntryDto;
import com.dronelab.common.exception.AppException;
import com.dronelab.identity.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/arena")
@RequiredArgsConstructor
public class ArenaController {
    private final JdbcTemplate db;
    private static final String RESULTS = """
            SELECT p.alias, s.game_mode, s.score, s.lap_time_ms, s.client_platform, s.recorded_at
            FROM arena_sessions s JOIN arena_pilots p ON p.user_id = s.user_id
            WHERE s.track_slug = ?
            """;
    private static final RowMapper<LeaderboardEntryDto> ROW = (rs, n) -> new LeaderboardEntryDto(
            rs.getString("alias"), rs.getString("game_mode"), rs.getInt("score"),
            rs.getInt("lap_time_ms"), rs.getString("client_platform"), rs.getTimestamp("recorded_at").toInstant());

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String,Object> submitSession(@AuthenticationPrincipal UserPrincipal principal,
                                            @Valid @RequestBody ArenaSessionRequest run) {
        int gates = run.gameMode().equals("FLIGHT_TEST") ? 4 : 8;
        int penalty = gates * 250 - run.score();
        if (run.checkpointsPassed() != gates || penalty < 0 || penalty % 50 != 0
                || (penalty != 0 && !run.gameMode().equals("OBSTACLE_COURSE"))
                || (run.gameMode().equals("TIME_CHALLENGE") && run.lapTimeMs() > 60000)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_FLIGHT", "Invalid completed flight");
        }
        var user = principal.getId();
        db.update("INSERT INTO arena_pilots(user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING", user);
        // Only attach a build belonging to this pilot. The check and insert share one SQL statement.
        int inserted = db.update("""
                INSERT INTO arena_sessions(user_id, configuration_id, track_slug, game_mode, score,
                                           lap_time_ms, checkpoints_passed, client_platform)
                SELECT ?, ?, ?, ?, ?, ?, ?, ?
                WHERE CAST(? AS uuid) IS NULL OR EXISTS (
                    SELECT 1 FROM drone_configurations WHERE id = ? AND user_id = ?
                )
                """, user, run.configurationId(), run.trackSlug(), run.gameMode(), run.score(), run.lapTimeMs(),
                run.checkpointsPassed(), run.clientPlatform(), run.configurationId(), run.configurationId(), user);
        if (inserted == 0) throw new AppException(HttpStatus.NOT_FOUND, "BUILD_NOT_FOUND", "Build not found");
        String alias = db.queryForObject("SELECT alias FROM arena_pilots WHERE user_id = ?", String.class, user);
        return Map.of("saved", true, "score", run.score(), "pilotName", alias);
    }

    @GetMapping("/sessions")
    public List<LeaderboardEntryDto> history(@AuthenticationPrincipal UserPrincipal principal,
                                              @RequestParam String trackSlug) {
        return db.query(RESULTS + " AND s.user_id = ? ORDER BY s.recorded_at DESC LIMIT 20", ROW,
                trackSlug, principal.getId());
    }

    @GetMapping("/tracks/{trackSlug}/leaderboard")
    public List<LeaderboardEntryDto> leaderboard(@PathVariable String trackSlug,
                                                   @RequestParam(required = false) String gameMode) {
        String rank = " ORDER BY s.score DESC, s.lap_time_ms, s.recorded_at, s.id LIMIT 20";
        return gameMode == null ? db.query(RESULTS + rank, ROW, trackSlug)
                : db.query(RESULTS + " AND s.game_mode = ?" + rank, ROW, trackSlug, gameMode);
    }
}
