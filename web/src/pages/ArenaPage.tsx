import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Play, Trophy, RotateCcw } from 'lucide-react';
import { DroneArenaEngine } from '../../../arena-engine/src/DroneArenaEngine';
import { ArenaGameMode, ArenaTelemetry } from '../../../arena-engine/src/types';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';

interface LeaderboardRow {
  pilotName: string;
  gameMode: string;
  score: number;
  lapTimeMs: number;
  clientPlatform: string;
}

export const ArenaPage: React.FC = () => {
  const { t } = useLanguage();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DroneArenaEngine | null>(null);

  const [mode, setMode] = useState<ArenaGameMode>('RACING');
  const [playing, setPlaying] = useState(false);
  const [telemetry, setTelemetry] = useState<ArenaTelemetry | null>(null);
  const [finalResult, setFinalResult] = useState<ArenaTelemetry | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = async () => {
    try {
      const res = await apiClient.get<LeaderboardRow[]>('/arena/tracks/neon-canyon/leaderboard');
      setLeaderboard(res.data);
    } catch {
      // Ignore if backend is offline
    }
  };

  useEffect(() => {
    void loadLeaderboard();
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  const startGame = () => {
    if (!canvasHostRef.current) return;
    engineRef.current?.dispose();
    setFinalResult(null);
    setPlaying(true);

    const engine = new DroneArenaEngine(
      canvasHostRef.current,
      {
        maxSpeedKmh: 110,
        thrustToWeight: 2.8,
        totalWeightG: 650,
        estimatedFlightTimeMin: 18,
        hullColorHex: '#1e293b',
        ledColorHex: '#00f0ff',
      },
      mode,
      {
        onTelemetry: (tData) => setTelemetry(tData),
        onFinish: async (result) => {
          setPlaying(false);
          setFinalResult(result);
          try {
            await apiClient.post('/arena/sessions', {
              trackSlug: 'neon-canyon',
              gameMode: mode,
              score: result.score,
              lapTimeMs: result.elapsedMs,
              checkpointsPassed: result.checkpointsPassed,
              clientPlatform: 'WEB',
            });
            await loadLeaderboard();
          } catch (err) {
            setError(extractApiError(err));
          }
        },
      }
    );

    engineRef.current = engine;
    engine.start();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Gamepad2 size={24} style={{ color: 'var(--neon-green)' }} />
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('navArena')}</h1>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['RACING', 'OBSTACLE_COURSE', 'TIME_CHALLENGE', 'FLIGHT_TEST'] as ArenaGameMode[]).map((m) => (
            <button
              key={m}
              className={mode === m ? 'btn-neon' : 'btn-secondary'}
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
              onClick={() => setMode(m)}
            >
              {m.replace('_', ' ')}
            </button>
          ))}
          <button className="btn-neon" onClick={startGame}>
            <Play size={16} /> Start
          </button>
        </div>
      </div>

      {telemetry && playing && (
        <div className="glass-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap', gap: 12, fontSize: '0.92rem' }}>
          <span>Speed: <strong style={{ color: 'var(--neon-cyan)' }}>{telemetry.speedKmh} km/h</strong></span>
          <span>Altitude: <strong>{telemetry.altitudeM} m</strong></span>
          <span>Rings: <strong>{telemetry.checkpointsPassed}/{telemetry.totalCheckpoints}</strong></span>
          <span>Score: <strong style={{ color: 'var(--neon-purple)' }}>{telemetry.score}</strong></span>
          <span>Battery: <strong>{telemetry.batteryPercent}%</strong></span>
          <span>Time: <strong>{(telemetry.elapsedMs / 1000).toFixed(1)}s</strong></span>
        </div>
      )}

      <div
        ref={canvasHostRef}
        className="glass-card"
        style={{ width: '100%', height: 480, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}
      >
        Controls: W/S (Throttle), A/D (Turn), Space/Shift (Up/Down), E (Boost). Click Start!
      </div>

      {finalResult && (
        <div className="glass-card" style={{ padding: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--neon-cyan)' }}>Mission Complete!</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Score: <strong>{finalResult.score}</strong> | Time: <strong>{(finalResult.elapsedMs / 1000).toFixed(2)}s</strong>
            </p>
            {error && <p style={{ color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}
          </div>
          <button className="btn-neon" onClick={startGame}>
            <RotateCcw size={16} /> Play Again
          </button>
        </div>
      )}

      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Trophy size={18} style={{ color: 'var(--neon-cyan)' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Leaderboard</h3>
        </div>
        {leaderboard.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No records yet. Be the first pilot!</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {leaderboard.map((row, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                <span>#{idx + 1} {row.pilotName} ({row.gameMode})</span>
                <strong style={{ color: 'var(--neon-cyan)' }}>{row.score} pts ({(row.lapTimeMs / 1000).toFixed(1)}s)</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
