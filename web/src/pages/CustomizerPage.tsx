import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ZoomIn, ZoomOut, Save, ShoppingCart, AlertTriangle } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';
import { DroneScene3D } from '../features/customizer3d/DroneScene3D';
import { calculateBuildStats } from '../features/customizer3d/specsCalculator';
import {
  CameraPreset,
  ColorOption,
  ComponentSlot,
  CustomizerComponentOption,
  CustomizerSchema,
} from '../features/customizer3d/types';

const SLOTS: ComponentSlot[] = ['PROPELLER', 'MOTOR', 'CAMERA_GIMBAL', 'BATTERY', 'LED_KIT', 'PROP_GUARD'];

export const CustomizerPage: React.FC = () => {
  const { locale } = useLanguage();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const droneId = searchParams.get('droneId');
  const configId = searchParams.get('configId');

  const [schema, setSchema] = useState<CustomizerSchema | null>(null);
  const [selected, setSelected] = useState<Partial<Record<ComponentSlot, CustomizerComponentOption>>>({});
  const [selectedColor, setSelectedColor] = useState<ColorOption | null>(null);
  const [ledColor, setLedColor] = useState('#00f0ff');
  const [buildTitle, setBuildTitle] = useState('My Custom Drone');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('ISO');
  const [zoomTrigger, setZoomTrigger] = useState({ delta: 0, seq: 0 });
  const [missingAssets, setMissingAssets] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSchema = async () => {
    setLoading(true);
    setError(null);
    try {
      let targetDroneId = droneId;
      if (!targetDroneId) {
        const listRes = await apiClient.get<{ content: Array<{ id: string }> }>('/drones', { params: { customizable: true, size: 1 } });
        targetDroneId = listRes.data.content[0]?.id;
      }
      if (!targetDroneId) {
        setError('No customizable drones found in database');
        setLoading(false);
        return;
      }

      const res = await apiClient.get<CustomizerSchema>(`/drones/${targetDroneId}/customizer-schema`);
      setSchema(res.data);
      setSelectedColor(res.data.colors[0] ?? { code: 'graphite', name: 'Graphite', hex: '#1e293b', priceModifier: 0 });

      if (configId) {
        const cfgRes = await apiClient.get<{
          title: string;
          colorScheme?: { hull?: string; led?: string };
          selectedComponents?: Array<{ slotKey: ComponentSlot; componentId: string }>;
        }>(`/configurations/${configId}`);
        setBuildTitle(cfgRes.data.title);
        if (cfgRes.data.colorScheme?.led) setLedColor(cfgRes.data.colorScheme.led);
        if (cfgRes.data.colorScheme?.hull) {
          const matchedColor = res.data.colors.find((c) => c.code === cfgRes.data.colorScheme?.hull);
          if (matchedColor) setSelectedColor(matchedColor);
        }
        const restored: Partial<Record<ComponentSlot, CustomizerComponentOption>> = {};
        for (const item of cfgRes.data.selectedComponents ?? []) {
          const comp = res.data.components.find((c) => c.id === item.componentId);
          if (comp) restored[item.slotKey] = comp;
        }
        setSelected(restored);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSchema();
  }, [droneId, configId, locale]);

  const stats = useMemo(() => {
    if (!schema) return null;
    return calculateBuildStats(
      schema.basePrice,
      schema.baseWeightG,
      schema.baseFlightTimeMin,
      selected,
      selectedColor,
      schema.rules
    );
  }, [schema, selected, selectedColor]);

  const handleSave = async () => {
    if (!schema || !stats || stats.compatibilityErrors.length > 0) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload = {
        baseDroneId: schema.droneId,
        title: buildTitle,
        colorScheme: { hull: selectedColor?.code ?? 'graphite', led: ledColor },
        selectedComponents: Object.entries(selected)
          .filter(([, comp]) => Boolean(comp))
          .map(([slotKey, comp]) => ({ slotKey, componentId: comp!.id })),
      };
      const res = await apiClient.post<{ id: string }>('/configurations', payload);
      setStatusMsg(`Saved! ID: ${res.data.id}`);
    } catch (err) {
      setStatusMsg(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddToCart = async () => {
    if (!schema || !stats || stats.compatibilityErrors.length > 0) return;
    try {
      const payload = {
        baseDroneId: schema.droneId,
        title: buildTitle,
        colorScheme: { hull: selectedColor?.code ?? 'graphite', led: ledColor },
        selectedComponents: Object.entries(selected)
          .filter(([, comp]) => Boolean(comp))
          .map(([slotKey, comp]) => ({ slotKey, componentId: comp!.id })),
      };
      const cfg = await apiClient.post<{ id: string }>('/configurations', payload);
      await apiClient.post('/cart/items', { configurationId: cfg.data.id, quantity: 1 });
      navigate('/cart');
    } catch (err) {
      setStatusMsg(extractApiError(err));
    }
  };

  if (loading) return <LoadingState />;
  if (error || !schema || !stats) return <ErrorState message={error ?? 'Failed to load 3D schema'} onRetry={() => void loadSchema()} />;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr minmax(260px, 320px)', gap: 20, alignItems: 'start' }}>
      {/* LEFT: Components & Colors */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{schema.droneName}</h2>

        <div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>Hull Color</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {schema.colors.map((c) => (
              <button
                key={c.code}
                onClick={() => setSelectedColor(c)}
                title={c.name}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: c.hex,
                  border: selectedColor?.code === c.code ? '2px solid var(--neon-cyan)' : '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>LED Neon</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {['#00f0ff', '#8b5cf6', '#22c55e', '#f43f5e'].map((hex) => (
              <button
                key={hex}
                onClick={() => setLedColor(hex)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  background: hex,
                  border: ledColor === hex ? '2px solid #fff' : 'none',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>

        {SLOTS.map((slot) => {
          const options = schema.components.filter((c) => c.slot === slot);
          return (
            <div key={slot}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>{slot}</label>
              <select
                className="input-dark"
                value={selected[slot]?.id ?? ''}
                onChange={(e) => {
                  const found = options.find((o) => o.id === e.target.value);
                  setSelected((prev) => ({ ...prev, [slot]: found }));
                }}
              >
                <option value="">-- Default --</option>
                {options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name} (+${opt.priceDelta})
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {/* CENTER: 3D Viewport */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['ISO', 'TOP', 'BOTTOM', 'FRONT', 'SIDE'] as CameraPreset[]).map((p) => (
              <button
                key={p}
                className={cameraPreset === p ? 'btn-neon' : 'btn-secondary'}
                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                onClick={() => setCameraPreset(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-secondary" style={{ padding: '6px 10px' }} onClick={() => setZoomTrigger((z) => ({ delta: 0.6, seq: z.seq + 1 }))}>
              <ZoomIn size={16} />
            </button>
            <button className="btn-secondary" style={{ padding: '6px 10px' }} onClick={() => setZoomTrigger((z) => ({ delta: -0.6, seq: z.seq + 1 }))}>
              <ZoomOut size={16} />
            </button>
          </div>
        </div>

        <DroneScene3D
          baseModelGlbUrl={schema.baseModelGlbUrl}
          requiredBaseGlbName={schema.requiredBaseGlbName}
          hullColorHex={selectedColor?.hex ?? '#1e293b'}
          ledColorHex={ledColor}
          selectedComponents={selected}
          cameraPreset={cameraPreset}
          zoomTrigger={zoomTrigger}
          onMissingAsset={(name) => setMissingAssets((prev) => (prev.includes(name) ? prev : [...prev, name]))}
        />

        {missingAssets.length > 0 && (
          <div className="glass-card" style={{ padding: 12, borderColor: 'rgba(245, 158, 11, 0.5)', color: '#fcd34d', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} />
            <span>3D placeholder active. Required GLB asset(s): {missingAssets.join(', ')}</span>
          </div>
        )}
      </div>

      {/* RIGHT: Specs, Compatibility & Save */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Specifications & Price</h3>

        <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--neon-cyan)' }}>${stats.totalPrice}</div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.92rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Total Weight:</span>
            <strong>{stats.totalWeightG} g</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Est. Flight Time:</span>
            <strong>{stats.estimatedFlightTimeMin} min</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Thrust / Weight:</span>
            <strong>{stats.thrustToWeight}:1</strong>
          </div>
        </div>

        {stats.compatibilityErrors.length > 0 && (
          <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontSize: '0.85rem' }}>
            {stats.compatibilityErrors.map((err, i) => (
              <div key={i}>• {err}</div>
            ))}
          </div>
        )}

        <input className="input-dark" value={buildTitle} onChange={(e) => setBuildTitle(e.target.value)} placeholder="Configuration Name" />

        {statusMsg && <div style={{ color: 'var(--neon-cyan)', fontSize: '0.85rem' }}>{statusMsg}</div>}

        <button className="btn-neon" disabled={saving || stats.compatibilityErrors.length > 0} onClick={() => void handleSave()}>
          <Save size={16} /> Save Configuration
        </button>

        <button className="btn-secondary" disabled={stats.compatibilityErrors.length > 0} onClick={() => void handleAddToCart()}>
          <ShoppingCart size={16} /> Add Build to Cart
        </button>
      </div>
    </div>
  );
};
