import { useEffect, useState } from 'react';
import type { AppSettings } from '../../shared/ipc';
import {
  DEFAULT_MASCOT_LOOK,
  HAIR_COLORS,
  HAIR_COLOR_TEXT,
  HAIR_STYLES,
  HAIR_STYLE_TEXT,
  type MascotLook,
} from '../../shared/mascotLook';
import { BREAK_MODE_KEY, PRIVACY_TEXT, type BreakMode, breakModeCopy, storedBreakMode } from './breakMode';
import { DikdikFace } from './DikdikFace';

const MODES: { id: BreakMode; label: string }[] = [
  { id: 'pomodoro', label: 'Pomodoro (25 / 5)' },
  { id: 'smart', label: 'Akıllı mola' },
  { id: 'off', label: 'Kapalı' },
];

type SettingsScreenProps = {
  settings: AppSettings | null;
  onToggleAutoStart: () => void;
  onToggleMiniIndicator: () => void;
  onChangeMascotLook: (look: MascotLook) => void;
};

export function SettingsScreen({
  settings,
  onToggleAutoStart,
  onToggleMiniIndicator,
  onChangeMascotLook,
}: SettingsScreenProps) {
  const look = settings?.mascotLook ?? DEFAULT_MASCOT_LOOK;
  const [mode, setMode] = useState<BreakMode>('off');

  useEffect(() => {
    setMode(storedBreakMode(localStorage.getItem(BREAK_MODE_KEY)));
  }, []);

  const choose = (next: BreakMode) => {
    setMode(next);
    localStorage.setItem(BREAK_MODE_KEY, next);
  };

  const copy = breakModeCopy(mode);

  return (
    <section className="dashboard">
      <h1>Ayarlar</h1>

      <section className="card" aria-labelledby="break-mode-title">
        <h2 id="break-mode-title">Mola modu</h2>
        <div className="mode-row" role="radiogroup" aria-label="Mola modu">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={mode === item.id}
              onClick={() => choose(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="banner banner-ok" role="status">
          <strong>{copy.title}</strong>
          <p>{copy.detail}</p>
        </div>
      </section>

      <section className="card">
        <h2>Arka plan</h2>
        <label className="row">
          <input
            type="checkbox"
            checked={settings?.autoStart ?? false}
            disabled={!settings?.autoStartSupported}
            onChange={onToggleAutoStart}
          />
          Bilgisayar açılınca başlat
          {settings && !settings.autoStartSupported && <span className="muted small"> (bu platformda yok)</span>}
        </label>
        <label className="row">
          <input type="checkbox" checked={settings?.miniIndicator ?? true} onChange={onToggleMiniIndicator} />
          Pencere kapanınca mini göstergeyi göster
        </label>
      </section>

      <section className="card" aria-labelledby="mascot-look-title">
        <h2 id="mascot-look-title">Dikdik</h2>
        <div className="mascot-preview">
          <DikdikFace tone="good" look={look} size={68} />
        </div>
        <p className="small">Saç</p>
        <div className="mode-row" role="radiogroup" aria-label="Saç">
          {HAIR_STYLES.map((hair) => (
            <button
              key={hair}
              type="button"
              role="radio"
              aria-checked={look.hair === hair}
              onClick={() => onChangeMascotLook({ ...look, hair })}
            >
              {HAIR_STYLE_TEXT[hair]}
            </button>
          ))}
        </div>
        <p className="small">Saç rengi</p>
        <div className="mode-row" role="radiogroup" aria-label="Saç rengi">
          {HAIR_COLORS.map((hairColor) => (
            <button
              key={hairColor}
              type="button"
              role="radio"
              aria-checked={look.hairColor === hairColor}
              onClick={() => onChangeMascotLook({ ...look, hairColor })}
            >
              {HAIR_COLOR_TEXT[hairColor]}
            </button>
          ))}
        </div>
        <label className="row">
          <input
            type="checkbox"
            checked={look.glasses}
            onChange={() => onChangeMascotLook({ ...look, glasses: !look.glasses })}
          />
          Gözlük
        </label>
      </section>

      <section className="card privacy-card">
        <h2>Gizlilik</h2>
        <p>{PRIVACY_TEXT}</p>
      </section>
    </section>
  );
}
