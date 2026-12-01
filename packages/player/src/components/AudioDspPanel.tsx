import { RotateCcw, Sliders } from 'lucide-react';
import { FC } from 'react';

import {
  EQ_LABELS,
  EQ_PRESETS,
  useMobileEnhancementsStore,
} from '../services/mobileEnhancements';

type AudioDspPanelProps = {
  showMobileOnlyControls?: boolean;
};

export const AudioDspPanel: FC<AudioDspPanelProps> = () => {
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-extrabold">
          <Sliders size={16} /> EQ &amp; Sound
        </span>
        <button
          type="button"
          className="flex items-center gap-1 rounded-md bg-black/25 px-2.5 py-1 text-xs font-bold"
          onClick={resetDsp}
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {Object.keys(EQ_PRESETS).map((presetName) => (
          <button
            key={presetName}
            type="button"
            className="rounded-full border border-white/20 bg-black/25 px-3 py-1 text-xs font-bold"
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
