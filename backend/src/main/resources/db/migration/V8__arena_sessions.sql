CREATE TABLE arena_pilots (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    alias VARCHAR(18) NOT NULL UNIQUE DEFAULT ('Pilot-' || left(replace(gen_random_uuid()::text, '-', ''), 12))
);

CREATE TABLE arena_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES arena_pilots(user_id) ON DELETE CASCADE,
    configuration_id UUID REFERENCES drone_configurations(id) ON DELETE SET NULL,
    track_slug VARCHAR(40) NOT NULL,
    game_mode VARCHAR(24) NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0),
    lap_time_ms INTEGER NOT NULL CHECK (lap_time_ms > 0),
    checkpoints_passed INTEGER NOT NULL CHECK (checkpoints_passed > 0),
    client_platform VARCHAR(12) NOT NULL CHECK (client_platform IN ('WEB','ANDROID','IOS')),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX arena_ranking ON arena_sessions(track_slug, game_mode, score DESC, lap_time_ms, recorded_at);
CREATE INDEX arena_history ON arena_sessions(user_id, track_slug, recorded_at DESC);
