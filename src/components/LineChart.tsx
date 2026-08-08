interface Point {
  x: number;
  y: number;
}

export function LineChart({
  values,
  height = 140,
  markerIndex = null,
  markerLabel,
}: {
  values: number[];
  height?: number;
  markerIndex?: number | null;
  markerLabel?: string;
}) {
  const width = 600;
  const padding = 8;

  if (values.length < 2) {
    return <div className="text-sm text-fg-muted">Недостаточно данных для графика.</div>;
  }

  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const range = max - min || 1;

  const points: Point[] = values.map((v, i) => ({
    x: padding + (i / (values.length - 1)) * (width - padding * 2),
    y: padding + (1 - (v - min) / range) * (height - padding * 2),
  }));

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const markerPoint =
    markerIndex !== null && markerIndex >= 0 && markerIndex < points.length ? points[markerIndex] : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Прогноз на 12 месяцев">
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} />
      {markerPoint && (
        <>
          <line
            x1={markerPoint.x}
            y1={padding}
            x2={markerPoint.x}
            y2={height - padding}
            stroke="var(--border)"
            strokeDasharray="4 4"
          />
          <circle cx={markerPoint.x} cy={markerPoint.y} r={4} fill="var(--accent)" />
          {markerLabel && (
            <text
              x={markerPoint.x}
              y={padding + 12}
              fontSize={11}
              fill="var(--fg-muted)"
              textAnchor={markerPoint.x > width - 80 ? "end" : "start"}
            >
              {markerLabel}
            </text>
          )}
        </>
      )}
    </svg>
  );
}
