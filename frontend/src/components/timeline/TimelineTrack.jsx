// One row of the timeline: colored blocks on a time axis, revealed up to `time`.
// Each segment is { start, end, className, text }, in simulated ms.
export default function TimelineTrack({ label, description, segments, time, scale }) {
  const percent = (ms) => `${(ms / scale) * 100}%`

  return (
    <div className="flex items-center gap-3">
      <span className="w-18 shrink-0 text-sm font-mono text-gray-300">{label}</span>
      <div
        role="img"
        aria-label={description ? `${label}: ${description}` : label}
        className="relative flex-1 h-8 rounded bg-dark-surface border border-dark-border overflow-hidden"
      >
        {segments.filter((s) => s.start < time).map((s) => (
          <div
            key={s.start}
            className={`absolute inset-y-0 flex items-center justify-center text-xs font-mono font-semibold text-dark-bg overflow-hidden ${s.className}`}
            style={{ left: percent(s.start), width: percent(Math.min(s.end, time) - s.start) }}
          >
            {s.text}
          </div>
        ))}
      </div>
    </div>
  )
}
