import type { HourBar, PanelDay } from './panel';
import { formatMinutes } from './panel';
import {
  FATIGUE_LABELS,
  WEEKDAYS,
  canOpenMonth,
  isFutureDate,
  monthTitle,
  panelHeading,
  shiftMonth,
  type MonthCell,
} from './calendar';
import { FaceMark } from './shell';

type DashboardProps = {
  signedIn: boolean;
  day: PanelDay | null;
  note: string | null;
  today: string;
  selectedDate: string;
  year: number;
  monthIndex: number;
  cells: MonthCell[];
  markedDates: readonly string[];
  fatigueScore: number | null;
  fatigueNote: string | null;
  lastAlert: string | null;
  alertNote: string | null;
  markedFalse: boolean;
  onDismissAlert: () => void;
  onMarkFalse: () => void;
  onRefresh: () => void;
  onOpenLive: () => void;
  onSelectDate: (date: string) => void;
  onShiftMonth: (delta: number) => void;
  onSaveFatigue: (score: number) => void;
};

function stack(bar: HourBar): HourBar {
  if (bar.good + bar.watch + bar.bad + bar.empty === 0) return { ...bar, empty: 1 };
  return bar;
}

export function Dashboard({
  signedIn,
  day,
  note,
  today,
  selectedDate,
  year,
  monthIndex,
  cells,
  markedDates,
  fatigueScore,
  fatigueNote,
  lastAlert,
  alertNote,
  markedFalse,
  onDismissAlert,
  onMarkFalse,
  onRefresh,
  onOpenLive,
  onSelectDate,
  onShiftMonth,
  onSaveFatigue,
}: DashboardProps) {
  const marked = new Set(markedDates);
  const upcoming = shiftMonth(year, monthIndex, 1);
  const nextMonth = canOpenMonth(upcoming.year, upcoming.monthIndex, today);

  return (
    <section className="dashboard">
      <div className="dashboard-head">
        <div>
          <h1>{panelHeading(selectedDate, today)}</h1>
          <p className="small">{day ? day.dateLabel : 'Giriş yapılınca seçilen günün ölçümleri gelir.'}</p>
        </div>
        <button type="button" onClick={onOpenLive}>
          Kalibrasyon
        </button>
      </div>
      {lastAlert && (
        <div className="alert-strip" role="status">
          <FaceMark size={40} />
          <div>
            <strong>Dikkat</strong>
            <p>{lastAlert}</p>
            {alertNote && <p className="small">{alertNote}</p>}
          </div>
          <button type="button" onClick={onDismissAlert}>
            Tamam
          </button>
          {!markedFalse && (
            <button type="button" onClick={onMarkFalse}>
              Bu yanlıştı
            </button>
          )}
        </div>
      )}
      {!signedIn && <p>Skoru görmek için kalibrasyon ekranındaki sunucu kartından giriş yap.</p>}
      <section className="calendar-card" aria-label="Takvim">
        <div className="calendar-head">
          <button type="button" onClick={() => onShiftMonth(-1)}>
            Önceki ay
          </button>
          <strong>{monthTitle(year, monthIndex)}</strong>
          <button type="button" onClick={() => onShiftMonth(1)} disabled={!nextMonth}>
            Sonraki ay
          </button>
        </div>
        <div className="calendar-week">
          {WEEKDAYS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {cells.map((cell, index) => {
            if (!cell.date || cell.day == null) return <span key={`empty-${index}`} className="calendar-empty" />;
            const date = cell.date;
            const future = isFutureDate(date, today);
            const selected = date === selectedDate;
            return (
              <button
                key={date}
                type="button"
                className={`calendar-day${selected ? ' selected' : ''}${marked.has(date) ? ' marked' : ''}`}
                disabled={future || !signedIn}
                aria-pressed={selected}
                aria-label={date}
                onClick={() => onSelectDate(date)}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
        {selectedDate !== today && (
          <button type="button" onClick={() => onSelectDate(today)}>
            Bugüne dön
          </button>
        )}
      </section>
      {signedIn && !day && <p>Seçilen günün özeti yükleniyor.</p>}
      {day && (
        <>
          <div className="dashboard-stats">
            <article className="score-card">
              <FaceMark size={68} />
              <div>
                <span>Günlük skor</span>
                <strong>
                  {day.score}
                  <small>/100</small>
                </strong>
              </div>
            </article>
            <div className="stat-grid">
              <article>
                <span>İyi duruş</span>
                <strong>{formatMinutes(day.goodMinutes)}</strong>
              </article>
              <article>
                <span>Uyarı</span>
                <strong>{day.alertCount}</strong>
              </article>
              <article>
                <span>Kırpma</span>
                <strong>{day.avgBlink.toFixed(0)} / dk</strong>
              </article>
              <article>
                <span>Ortalama mesafe</span>
                <strong>{day.avgDistanceCm == null ? '—' : `${Math.round(day.avgDistanceCm)} cm`}</strong>
              </article>
            </div>
          </div>
          <section className="hour-card" aria-label="Saat saat">
            <div className="hour-head">
              <strong>Saat saat</strong>
              <div className="legend">
                <span>
                  <i className="swatch good" /> İyi
                </span>
                <span>
                  <i className="swatch watch" /> Dikkat
                </span>
                <span>
                  <i className="swatch bad" /> Dik otur
                </span>
                <span>
                  <i className="swatch empty" /> Ölçülmedi
                </span>
              </div>
            </div>
            <div className="hour-row">
              {day.hours.map((bar) => {
                const parts = stack(bar);
                return (
                  <div key={bar.label} className="hour">
                    <div className="hour-stack">
                      <span className="good" style={{ flex: parts.good }} />
                      <span className="watch" style={{ flex: parts.watch }} />
                      <span className="bad" style={{ flex: parts.bad }} />
                      <span className="empty" style={{ flex: parts.empty }} />
                    </div>
                    <span>{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
      {signedIn && !isFutureDate(selectedDate, today) && (
        <section className="fatigue-card" aria-label="Gün sonu yorgunluk">
          <strong>{selectedDate === today ? 'Bugün ne kadar yorgundun?' : 'O gün ne kadar yorgundun?'}</strong>
          <p className="small">1 dinç, 5 çok yorgun.</p>
          <div className="fatigue-row" role="radiogroup" aria-label="Yorgunluk puanı">
            {FATIGUE_LABELS.map((label, index) => {
              const score = index + 1;
              return (
                <button
                  key={score}
                  type="button"
                  role="radio"
                  aria-checked={fatigueScore === score}
                  onClick={() => onSaveFatigue(score)}
                >
                  {score}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          {fatigueNote && <p className="small">{fatigueNote}</p>}
        </section>
      )}
      {note && <p className="small">{note}</p>}
      {signedIn && (
        <button type="button" onClick={onRefresh}>
          Yenile
        </button>
      )}
    </section>
  );
}
