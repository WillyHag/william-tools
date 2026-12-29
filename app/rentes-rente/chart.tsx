import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { duration, kr, short } from "./numbers";
import type { Point, Projection } from "./projection";
import { Icon } from "./controls";

type Series = {
  rows: Point[];
  key: "value" | "paid" | "real" | "yearPaid" | "yearNet";
  name: string;
  color: string;
  dash?: string;
};
export type Marker = { index: number; label: string };
export const colors = ["pine", "clay", "blue"];
export function series(s: Projection, i: number, name: string, real = false): Series {
  return {
    rows: s.months,
    key: real ? "real" : "value",
    name,
    color: colors[i],
    dash: ["", "8 5", "2 5"][i],
  };
}
export function Dot({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <i
      aria-hidden="true"
      className={"dot" + (dashed ? " dashed" : "")}
      style={{ "--tone": "var(--" + color + ")" } as CSSProperties}
    />
  );
}
export function Legend({ lines }: { lines: Series[] }) {
  return (
    <div className="legend">
      {lines.map((l, i) => (
        <span key={i}>
          <Dot color={l.color} dashed={!!l.dash} />
          {l.name}
        </span>
      ))}
    </div>
  );
}
function nice(n: number) {
  if (n <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(n));
  return Math.max(
    0.01,
    ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].find((x) => x * base >= n) ?? 10) * base,
  );
}

type ChartProps = {
  lines: Series[];
  title: string;
  annual?: boolean;
  stack?: boolean;
  marker?: Marker;
  reference?: number;
};
export function Chart({ lines, title, annual = false, stack = false, marker, reference }: ChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const [{ width: W, height: H }, resize] = useState({ width: 760, height: 260 });
  const [cursor, setCursor] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width)
        resize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el.current!);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(...lines.map((l) => l.rows.length - 1)),
    per = annual ? 1 : 12,
    years = max / per;
  const values = lines.flatMap((l) => l.rows.map((r) => r[l.key]));
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values),
    small = W < 500;
  const step = nice((high - low) / (small ? 4 : 5)),
    bottom = Math.floor(low / step) * step,
    top = Math.max(Math.ceil(high / step) * step, bottom + step);
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
  const L = Math.max(...ticks.map((v) => short(v).length)) * 6.35 + 15,
    R = W - 13,
    T = marker ? 30 : 13,
    B = H - 32;
  const X = (i: number) => L + (i / max) * (R - L),
    Y = (v: number) => B - ((v - bottom) / (top - bottom)) * (B - T);
  const paths = lines.map((l) => l.rows.map((r, i) => X(i).toFixed(2) + "," + Y(r[l.key]).toFixed(2)));
  const interval = [1, 2, 3, 5, 10, 15, 20, 25, 30, 50, 100].find((v) => v >= years / (small ? 4 : 7)) ?? 100;
  const labels = [0];
  for (let y = interval; y < years - 0.65 * interval; y += interval) labels.push(y);
  labels.push(years);
  const common = lines.length > 1 ? Math.min(paths[0].length, paths[1].length) : 0;
  const index = Math.min(max, cursor ?? max);
  const info = lines.map((l) => [l.name, l.rows[index] ? kr(l.rows[index][l.key]) : "Avsluttet"]);
  if (stack) info.splice(2, 0, ["Avkastning", kr(lines[0].rows[index].net)]);
  const label = annual ? "År " + index : duration(index);
  const inspect = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setCursor(Math.max(0, Math.min(max, Math.round(((x - L) / (R - L)) * max))));
  };
  const offset = marker ? Math.min((R - L) / 2, marker.label.length * 3.15) : 0;
  return (
    <div
      className="plot"
      ref={el}
      role="slider"
      tabIndex={0}
      aria-label={
        title +
        ". Bruk piltastene for å velge " +
        (annual ? "år." : "måned. Page Up og Page Down flytter ett år.")
      }
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={index}
      aria-valuetext={[label, ...info.map((r) => r.join(" "))].join(", ")}
      onPointerDown={(e) => {
        e.currentTarget.focus({ preventScroll: true });
        inspect(e);
      }}
      onPointerMove={inspect}
      onPointerLeave={(e) => {
        if (e.pointerType !== "touch") setCursor(null);
      }}
      onFocus={() => setCursor((i) => i ?? max)}
      onBlur={() => setCursor(null)}
      onKeyDown={(e) => {
        const moves: Record<string, number> = {
          ArrowLeft: index - 1,
          ArrowDown: index - 1,
          ArrowUp: index + 1,
          ArrowRight: index + 1,
          PageUp: index + per,
          PageDown: index - per,
          Home: 0,
          End: max,
        };
        if (e.key === "Escape" && cursor !== null) {
          e.preventDefault();
          e.stopPropagation();
          setCursor(null);
        }
        if (Object.hasOwn(moves, e.key)) {
          e.preventDefault();
          setCursor(Math.max(0, Math.min(max, moves[e.key])));
        }
      }}
    >
      <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {ticks.map((v) => (
          <g key={v}>
            <path d={`M${L} ${Y(v)}H${R}`} stroke="var(--grid)" strokeDasharray={v ? "3 4" : undefined} />
            <text x={L - 10} y={Y(v) + 4} textAnchor="end">
              {short(v)}
            </text>
          </g>
        ))}
        {labels.map((y) => (
          <text key={y} x={X(y * per)} y={H - 6} textAnchor={y === years ? "end" : "middle"}>
            {y === 0 ? "I dag" : y + (y === years ? " år" : "")}
          </text>
        ))}
        {stack && <polygon points={paths[1].join(" ") + ` ${R},${B} ${L},${B}`} fill="var(--basefill)" />}
        {common > 0 && !annual && (
          <polygon
            points={paths[0].slice(0, common).concat(paths[1].slice(0, common).reverse()).join(" ")}
            fill="var(--gainfill)"
            opacity={stack ? 1 : 0.58}
          />
        )}
        {reference !== undefined && reference <= top && (
          <g>
            <path stroke="var(--gold)" strokeDasharray="4 5" d={`M${L} ${Y(reference)}H${R}`} />
            <text x={L + 4} y={Math.max(11, Y(reference) - 6)}>
              Mål · {short(reference)}
            </text>
          </g>
        )}
        {lines.map((l, i) => (
          <g key={i} stroke={"var(--" + l.color + ")"}>
            <polyline
              points={paths[i].join(" ")}
              fill="none"
              strokeWidth={l.dash ? 2.3 : 2.9}
              strokeDasharray={l.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle
              cx={X(l.rows.length - 1)}
              cy={Y(l.rows.at(-1)![l.key])}
              r={4.7}
              fill={"var(--" + l.color + ")"}
              stroke="var(--paper)"
              strokeWidth="2"
            />
          </g>
        ))}
        {marker && (
          <g>
            <path stroke="var(--rust)" strokeDasharray="3 4" d={`M${X(marker.index)} 22V${B}`} />
            <circle
              cx={X(marker.index)}
              cy={Y(lines[0].rows[marker.index][lines[0].key])}
              r="5.5"
              fill="var(--rust)"
              stroke="var(--paper)"
              strokeWidth="2"
            />
            <text
              className="annotation"
              x={Math.min(R - offset, Math.max(L + offset, X(marker.index)))}
              y={14}
              textAnchor="middle"
            >
              {marker.label}
            </text>
          </g>
        )}
        {cursor !== null && (
          <g>
            <path d={`M${X(index)} ${T}V${B}`} stroke="var(--ink)" opacity=".7" />
            {lines.map(
              (l, i) =>
                l.rows[index] && (
                  <circle
                    key={i}
                    cx={X(index)}
                    cy={Y(l.rows[index][l.key])}
                    r={4}
                    fill={"var(--" + l.color + ")"}
                    stroke="var(--paper)"
                    strokeWidth={2}
                  />
                ),
            )}
          </g>
        )}
      </svg>
      {cursor !== null && (
        <div
          className="tip"
          aria-hidden="true"
          style={
            X(index) > W / 2
              ? { right: Math.min(W * 0.12, W - X(index) + 9) }
              : { left: Math.min(W * 0.12, X(index) + 9) }
          }
        >
          <strong>{label}</strong>
          {info.map(([k, v], i) => (
            <div key={i}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DataTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  return (
    <div className="scroll" role="region" tabIndex={0} aria-label={caption}>
      <table>
        <caption className="vis">{caption}</caption>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th scope="col" key={i}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{r[0]}</th>
              {r.slice(1).map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function AnnualTable({ s }: { s: Projection }) {
  return (
    <DataTable
      caption="Utvikling år for år"
      headers={[
        "År",
        "Innskudd i året",
        "Avkastning i året",
        "Gebyr i året",
        "Totalt innskutt",
        "Samlet avkastning",
        "Verdi",
        "Dagens kroner",
      ]}
      rows={s.years.map((r, i) => [
        i || "Start",
        ...[i ? r.yearPaid : r.paid, r.yearNet, r.yearFees, r.paid, r.net, r.value, r.real].map((v) => kr(v)),
      ])}
    />
  );
}
export function CompareChart(props: ChartProps) {
  const { lines, annual } = props,
    periods = Math.max(...lines.map((l) => l.rows.length - 1)) / (annual ? 1 : 12);
  return (
    <>
      <Legend lines={lines} />
      <Chart {...props} />
      <details>
        <summary>
          Vis tallene år for år
          <Icon name="down" />
        </summary>
        <DataTable
          caption={props.title}
          headers={["År", ...lines.map((l) => l.name)]}
          rows={Array.from({ length: periods + 1 }, (_, y) => [
            y,
            ...lines.map((l) => {
              const r = l.rows[y * (annual ? 1 : 12)];
              return r ? kr(r[l.key]) : "–";
            }),
          ])}
        />
      </details>
    </>
  );
}
