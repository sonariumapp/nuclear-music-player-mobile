import { RotateCcw, Sliders } from 'lucide-react';
import { useEffect, useState, type FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';

import {
  EQ_LABELS,
  EQ_PRESETS,
  PREAMP_MAX_DB,
  PREAMP_MIN_DB,
  PREAMP_SETTING_KEY,
  setPreampDb,
  useMobileEnhancementsStore,
  wasOutputClipping,
} from '../services/mobileEnhancements';
import { useSettingsStore } from '../stores/settingsStore';

// Post-limiter clip light. Lights for a second whenever the output tap saw
// a full-scale sample; polled, so it costs nothing when the tab is closed.
const ClipLight: FC = () => {
  const { t } = useTranslation('dsp');
  const [clipping, setClipping] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClipping(wasOutputClipping());
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      role="img"
      aria-label={t('clipLight')}
      title={t('clipLightTitle')}
      data-clipped={clipping || undefined}
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2 transition-colors ${
        clipping
          ? 'border-accent-red bg-accent-red'
          : 'border-white/30 bg-transparent'
      }`}
    />
  );
};

type AudioDspPanelProps = {
  showMobileOnlyControls?: boolean;
};

export const AudioDspPanel: FC<AudioDspPanelProps> = () => {
  const { t } = useTranslation('dsp');
  const {
    bassBoostDb,
    loudnessBoostDb,
    eqBands,
    setBassBoostDb,
    setLoudnessBoostDb,
    setEqBand,
    applyEqPreset,
    resetDsp,
  } = useMobileEnhancementsStore();
  const storedPreampDb = useSettingsStore(
    (state) => state.values[PREAMP_SETTING_KEY],
  );
  const preampDb = typeof storedPreampDb === 'number' ? storedPreampDb : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-extrabold">
          <Sliders size={16} /> EQ &amp; Sound
          <ClipLight />
        </span>
        <button
          type="button"
          className="flex min-h-[44px] items-center gap-1 rounded-md bg-black/25 px-2.5 text-xs font-bold active:scale-95"
          onClick={resetDsp}
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <div className="rounded-xl bg-black/25 p-3">
        <div className="flex items-center justify-between text-xs font-bold">
          <span>{t('preamp')}</span>
          <span className="font-mono">
            {preampDb > 0 ? `+${preampDb}` : preampDb} dB
          </span>
        </div>
        <input
          type="range"
          min={PREAMP_MIN_DB}
          max={PREAMP_MAX_DB}
          step={1}
          value={preampDb}
          aria-label={t('preamp')}
          onChange={(e) => void setPreampDb(Number(e.target.value))}
          className="accent-primary mt-1 h-11 w-full"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {Object.keys(EQ_PRESETS).map((presetName) => (
          <button
            key={presetName}
            type="button"
            className="min-h-[44px] rounded-full border border-white/20 bg-black/25 px-3 text-xs font-bold active:scale-95"
            onClick={() => applyEqPreset(presetName)}
          >
            {presetName}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-black/25 p-3">
        <div className="mb-2 text-xs font-bold">5-Band Equalizer</div>
        <div className="space-y-2">
          {EQ_LABELS.map((label, idx) => (
            <div key={label} className="flex items-center gap-2 text-xs">
              <span className="w-12 font-mono">{label}</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqBands[idx]}
                onChange={(e) => setEqBand(idx, Number(e.target.value))}
                className="accent-primary flex-1"
              />
              <span className="w-10 text-right font-mono">
                {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]} dB
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-black/25 p-3">
          <div className="mb-1 flex justify-between text-xs font-bold">
            <span>Bass Boost</span>
            <span>+{bassBoostDb} dB</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={1}
            value={bassBoostDb}
            onChange={(e) => setBassBoostDb(Number(e.target.value))}
            className="accent-primary w-full"
          />
        </div>
        <div className="rounded-xl bg-black/25 p-3">
          <div className="mb-1 flex justify-between text-xs font-bold">
            <span>Loudness</span>
            <span>+{loudnessBoostDb} dB</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={1}
            value={loudnessBoostDb}
            onChange={(e) => setLoudnessBoostDb(Number(e.target.value))}
            className="accent-primary w-full"
          />
        </div>
      </div>
    </div>
  );
};
