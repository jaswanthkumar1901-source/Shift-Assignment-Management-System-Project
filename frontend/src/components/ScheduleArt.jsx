const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

export default function ScheduleArt() {
  return <div className="auth-art" aria-hidden="true">
    <div className="scene-orbit" />
    <div className="schedule-scene">
      <div className="scene-calendar">
        <div className="scene-header"><span className="scene-dot" /><span>Weekly schedule</span><span className="scene-controls">‹ &nbsp; ›</span></div>
        <div className="scene-days">{weekdays.map((day, i) => <span key={i}>{day}</span>)}</div>
        <div className="scene-grid">
          {Array.from({ length: 21 }, (_, i) => <span key={i} />)}
          <div className="scene-shift scene-shift-one">Morning</div>
          <div className="scene-shift scene-shift-two">Coverage</div>
          <div className="scene-shift scene-shift-three">Evening</div>
        </div>
      </div>
      <div className="scene-tile scene-tile-top"><span className="scene-tile-icon">✓</span><span><strong>Shift assigned</strong><small>Morning coverage</small></span></div>
      <div className="scene-tile scene-tile-bottom"><span className="scene-tile-icon">▤</span><span><strong>Upcoming shift</strong><small>09:00 – 13:00</small></span></div>
    </div>
  </div>;
}
