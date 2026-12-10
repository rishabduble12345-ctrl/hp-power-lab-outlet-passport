'use client';
/** Reading history: bars are ml short of 5 L. Lines mark the 10 ml green limit and the 25 ml legal tolerance. */
export function BandChart({ history, height = 120 }: { history: { date: string; short: number }[]; height?: number }) {
  if (!history.length) return <p className="text-sm text-mute">No readings yet.</p>;
  const W = 320, pad = 18; const max = Math.max(40, ...history.map((h) => h.short)), min = Math.min(-10, ...history.map((h) => h.short));
  const y = (v: number) => pad + ((max - v) / (max - min)) * (height - pad * 2);
  const bw = Math.max(3, (W - pad * 2) / history.length - 2);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={`Last ${history.length} readings, ml short of 5 litres. Latest ${history[history.length - 1].short} ml.`}>
        <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".3" />
        <line x1={pad} x2={W - pad} y1={y(10)} y2={y(10)} stroke="#0b6e37" strokeDasharray="3 3" /><text x={W - pad} y={y(10) - 2} fontSize="8" textAnchor="end" fill="#0b6e37">10 ml</text>
        <line x1={pad} x2={W - pad} y1={y(25)} y2={y(25)} stroke="#E4002B" strokeDasharray="3 3" /><text x={W - pad} y={y(25) - 2} fontSize="8" textAnchor="end" fill="#E4002B">25 ml legal</text>
        {history.map((h, i) => { const x = pad + i * ((W - pad * 2) / history.length); const top = Math.min(y(h.short), y(0)); const hh = Math.abs(y(h.short) - y(0)) || 1; return <rect key={h.date} x={x} y={top} width={bw} height={hh} rx="1.5" fill={h.short > 25 ? '#E4002B' : h.short > 10 ? '#c77700' : '#0A3D91'}><title>{`${h.date}: ${h.short} ml`}</title></rect>; })}
      </svg>
      <figcaption className="text-xs text-mute">Bars: ml short of 5 L per daily close. Blue within 10 ml, amber above 10, red above 25.</figcaption>
    </figure>
  );
}
