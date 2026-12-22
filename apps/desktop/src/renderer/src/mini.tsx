import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MINI_TONE_TEXT, type MiniState } from '../../shared/miniIndicator';
import { DikdikFace } from './DikdikFace';
import './mini.css';

const TONE_COLOR: Record<MiniState['tone'], string> = {
  good: '#2E8B57',
  watch: '#E3B04B',
  sit: '#C53D3D',
  idle: '#C9C6BF',
};

function MiniIndicator() {
  const [state, setState] = useState<MiniState>({ tone: 'idle' });

  useEffect(() => window.sitwise.onMiniState(setState), []);

  const label = MINI_TONE_TEXT[state.tone];
  return (
    <button
      type="button"
      className="mini"
      aria-label={`${label}. Paneli aç`}
      onClick={() => void window.sitwise.openFromMini()}
    >
      <span className="mini-face" style={{ background: TONE_COLOR[state.tone] }}>
        <DikdikFace tone={state.tone} />
      </span>
      <span className="mini-label">{label}</span>
    </button>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MiniIndicator />
  </StrictMode>,
);
