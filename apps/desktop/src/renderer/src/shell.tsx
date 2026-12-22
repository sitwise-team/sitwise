/** SW-095. The design's side menu, drawn with the app's own components. */

export type ScreenId = 'panel' | 'calibration' | 'recording' | 'settings';

const ITEMS: { id: ScreenId; label: string }[] = [
  { id: 'panel', label: 'Panel' },
  { id: 'calibration', label: 'Kalibrasyon' },
  { id: 'recording', label: 'Kayıt' },
  { id: 'settings', label: 'Ayarlar' },
];

export function FaceMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -21 46 44"
      fill="none"
      stroke="#23262B"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="-16" cy="-10" r="7" fill="#5A3B2E" />
      <circle cx="0" cy="0" r="17" fill="#FFF4DC" />
      <path d="M -17 3 A 17 17 0 0 1 13 -11 Q 3 -5 -5 -7 Q -10 -1 -11 7 Z" fill="#5A3B2E" />
      <path d="M -5 0 Q -2 -5 1 0 M 6 0 Q 9 -5 12 0" />
      <path d="M -1 7 Q 4 12 9 7" />
    </svg>
  );
}

type SideNavProps = {
  view: ScreenId;
  paused: boolean;
  onSelect: (view: ScreenId) => void;
  onTogglePause: () => void;
};

export function SideNav({ view, paused, onSelect, onTogglePause }: SideNavProps) {
  return (
    <nav className="side-nav" aria-label="Ana menü">
      <div className="shell-brand">
        <FaceMark />
        SitWise
      </div>
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="nav-link"
          aria-current={view === item.id ? 'page' : undefined}
          onClick={() => onSelect(item.id)}
        >
          {item.label}
        </button>
      ))}
      <button type="button" className="nav-pause" onClick={onTogglePause}>
        <span className={`dot ${paused ? 'dot-warn' : 'dot-ok'}`} aria-hidden />
        {paused ? 'Duraklatıldı · Devam et' : 'İzleniyor · Duraklat'}
      </button>
    </nav>
  );
}
