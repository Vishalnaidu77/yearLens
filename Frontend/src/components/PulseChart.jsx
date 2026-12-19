import { useState } from 'react';
import { EvidenceChip } from './EvidenceChip.jsx';

/**
 * Lightweight, zero-dependency, accessible inline SVG chart for Monthly Pulse.
 * Empty months are visually shown as dashed "No Data" slots rather than fabricated zeros.
 */
export function PulseChart({ monthlyPulse = [] }) {
  const [selectedMonth, setSelectedMonth] = useState(null);
  if (!monthlyPulse.length) return null;

  const active = monthlyPulse.find((m) => m.month === selectedMonth) || monthlyPulse.find((m) => m.energyScore !== null) || monthlyPulse[0];

  const svgWidth = 720;
  const svgHeight = 205;
  const baselineY = 100;
  const maxBarH = 68;
  const slotW = svgWidth / 12;
  const barW = 34;

  return (
    <div className="stack">
      <div className="pulse-chart-wrap">
        <svg
          className="pulse-svg"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label="Monthly energy pulse chart showing highs, drains, and unrecorded months across the year"
        >
          {/* Baseline */}
          <line x1="12" y1={baselineY} x2={svgWidth - 12} y2={baselineY} stroke="var(--border-strong)" strokeWidth="1.5" />
          <text x="12" y="20" fontSize="10" fill="var(--ink-secondary)" fontWeight="600">
            +5 Energizing
          </text>
          <text x="12" y="190" fontSize="10" fill="var(--ink-secondary)" fontWeight="600">
            -5 Draining
          </text>

          {monthlyPulse.map((item, idx) => {
            const x = idx * slotW + (slotW - barW) / 2;
            const isSelected = active?.month === item.month;
            const hasScore = typeof item.energyScore === 'number';
            const score = hasScore ? item.energyScore : 0;
            const h = hasScore ? Math.max(8, (Math.abs(score) / 5) * maxBarH) : 0;
            const y = score >= 0 ? baselineY - h : baselineY;
            const fill =
              item.dataCoverage === 'none'
                ? 'transparent'
                : score >= 1
                  ? 'var(--positive)'
                  : score <= -1
                    ? '#a6372a'
                    : '#9a520e';

            return (
              <g
                key={item.month}
                className="pulse-bar-btn"
                role="button"
                tabIndex={0}
                aria-label={`${item.label}: ${
                  hasScore ? `energy ${score > 0 ? `+${score}` : score} of 5` : 'no recorded data'
                }, ${item.evidenceCount} entries`}
                onClick={() => setSelectedMonth(item.month)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedMonth(item.month);
                  }
                }}
              >
                {/* Invisible click target */}
                <rect x={idx * slotW + 2} y="24" width={slotW - 4} height="150" fill={isSelected ? 'var(--forest-soft)' : 'transparent'} rx="8" />

                {hasScore ? (
                  <rect x={x} y={y} width={barW} height={h} rx="6" fill={fill} />
                ) : (
                  <rect
                    x={x}
                    y={baselineY - 14}
                    width={barW}
                    height="28"
                    rx="6"
                    fill="var(--bg-subtle)"
                    stroke="var(--border-strong)"
                    strokeDasharray="4 3"
                  />
                )}

                {hasScore ? (
                  <text
                    x={x + barW / 2}
                    y={score >= 0 ? y - 5 : y + h + 12}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill={fill}
                  >
                    {score > 0 ? `+${score}` : score}
                  </text>
                ) : (
                  <text x={x + barW / 2} y={baselineY + 3} textAnchor="middle" fontSize="8.5" fill="var(--ink-muted)" fontWeight="600">
                    Thin
                  </text>
                )}

                <text
                  x={x + barW / 2}
                  y="176"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '500'}
                  fill={isSelected ? 'var(--ink-primary)' : 'var(--ink-secondary)'}
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {active && (
        <div className="card-muted row-between" aria-live="polite">
          <div className="stack-sm" style={{ flex: 1 }}>
            <div className="row">
              <strong>{active.label} ({active.month})</strong>
              <span className="badge" style={{ background: '#ffffff', borderColor: 'var(--border-subtle)' }}>
                {active.evidenceCount} {active.evidenceCount === 1 ? 'entry' : 'entries'} · {active.dataCoverage} data
              </span>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{active.summary}</p>
            {(active.evidenceIds || []).length > 0 && (
              <div className="row">
                {active.evidenceIds.map((id) => (
                  <EvidenceChip key={id} id={id} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <table className="sr-only">
        <caption>Monthly Pulse Data Summary</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Energy Score</th>
            <th>Coverage</th>
            <th>Summary</th>
          </tr>
        </thead>
        <tbody>
          {monthlyPulse.map((m) => (
            <tr key={m.month}>
              <td>{m.label}</td>
              <td>{m.energyScore === null ? 'No data' : m.energyScore}</td>
              <td>{m.dataCoverage}</td>
              <td>{m.summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
