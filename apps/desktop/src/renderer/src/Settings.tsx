import { useEffect, useState } from 'react';
import type { AppSettings } from '../../shared/ipc';
import { BREAK_MODE_KEY, PRIVACY_TEXT, type BreakMode, breakModeCopy, storedBreakMode } from './breakMode';

const MODES: { id: BreakMode; label: string }[] = [
  { id: 'pomodoro', label: 'Pomodoro (25 / 5)' },
  { id: 'smart', label: 'Akıllı mola' },
  { id: 'off', label: 'Kapalı' },
];

type SettingsScreenProps = {
  settings: AppSettings | null;
  onToggleAutoStart: () => void;
  onToggleMiniIndicator: () => void;
};

export function SettingsScreen({ settings, onToggleAutoStart, onToggleMiniIndicator }: SettingsScreenProps) {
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

      <section className="card privacy-card">
        <h2>Gizlilik</h2>
        <p>{PRIVACY_TEXT}</p>
      </section>
    </section>
  );
}
