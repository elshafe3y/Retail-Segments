import { Crown, Heart, Clock3 } from "lucide-react";
import { names, type T } from "./language";

// Angles are the six demo cohort counts out of 40. The top and side faces
// share the same projected arcs, with a small separation along each radius.
const slices = [
  [-165, -57, "#ff9660", "#ff591b", "#d13506", "#ff7135", 16],
  [-57, -12, "#e0d1ff", "#a589ff", "#6549ba", "#ba9aff", 3],
  [-12, 24, "#ffe7a2", "#ffc34a", "#d4840e", "#ffcf5a", 0],
  [24, 60, "#ffc6bc", "#ff9698", "#c95a65", "#ff9893", 0],
  [60, 132, "#8991a6", "#484e65", "#252838", "#656b83", 0],
  [132, 195, "#b2f3db", "#55c6a7", "#258678", "#77dabf", 0],
] as const;
const rad = Math.PI / 180;
function slice(i: number) {
  const [start, end, light, base, dark, mid, lift] = slices[i];
  const a = start + 1,
    b = end - 1,
    c = ((a + b) / 2) * rad;
  const r = 211,
    hole = 94,
    scale = 0.68,
    h = 55;
  const point = (angle: number, radius: number, height = 0) =>
    [
      radius * Math.cos(angle * rad),
      scale * radius * Math.sin(angle * rad) + height,
    ].join(" ");
  const arc = (angle: number, radius: number, height = 0, reverse = 0) =>
    " A " +
    radius +
    " " +
    radius * scale +
    " 0 0 " +
    reverse +
    " " +
    point(angle, radius, height);
  const top = (y: number) =>
    "M" +
    point(a, r, y) +
    arc(b, r, y, 1) +
    " L" +
    point(b, hole, y) +
    arc(a, hole, y) +
    " Z";
  const curve = (radius: number) =>
    "M" +
    point(a, radius) +
    arc(b, radius, 0, 1) +
    " L" +
    point(b, radius, h) +
    arc(a, radius, h) +
    " Z";
  const edge = (angle: number) =>
    "M" +
    point(angle, r) +
    " L" +
    point(angle, hole) +
    " L" +
    point(angle, hole, h) +
    " L" +
    point(angle, r, h) +
    " Z";
  const fill = (s: string) => "url(#" + s + i + ")";
  return (
    <g
      key={i}
      transform={`translate(${320 + Math.cos(c) * 14} ${239 + Math.sin(c) * 11 - lift})`}
    >
      <defs>
        <linearGradient id={"cap" + i} x2=".7" y2="1">
          <stop stopColor={light} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <linearGradient id={"wall" + i}>
          <stop stopColor={dark} />
          <stop offset=".45" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={"inside" + i} x2=".2" y2="1">
          <stop stopColor={dark} />
          <stop offset="1" stopColor={mid} />
        </linearGradient>
      </defs>
      <g strokeWidth="2" strokeLinejoin="round" stroke={dark} fill={dark}>
        <path d={top(h)} />
        <path d={edge(a)} />
        <path d={edge(b)} />
        <path d={curve(hole)} fill={fill("inside")} stroke={fill("inside")} />
        <path d={curve(r)} fill={fill("wall")} stroke={fill("wall")} />
        <path d={top(0)} stroke={fill("cap")} fill={fill("cap")} />
      </g>
      <path
        d={top(0)}
        stroke="#fff"
        strokeOpacity=".36"
        strokeWidth="1.4"
        fill="none"
      />
    </g>
  );
}
export default function Donut({ t }: { t: T }) {
  return (
    <figure
      className="visual"
      aria-label={t("Customer shares in the demo", "نسب العملاء في المثال")}
    >
      <svg viewBox="0 0 640 510" aria-hidden="true">
        <defs>
          <filter id="blur" x="-50%" y="-90%" width="200%" height="300%">
            <feGaussianBlur stdDeviation="17" />
          </filter>
          <pattern
            id="dots"
            width="17"
            height="17"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.1" fill="currentColor" opacity=".22" />
          </pattern>
          <radialGradient id="fade">
            <stop offset=".54" stopColor="white" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="field">
            <rect width="640" height="510" fill="url(#fade)" />
          </mask>
        </defs>
        <rect width="640" height="510" fill="url(#dots)" mask="url(#field)" />
        <g stroke="currentColor" fill="none" opacity=".17">
          <ellipse cx="320" cy="272" rx="285" ry="195" strokeDasharray="4 6" />
          <ellipse cx="320" cy="272" rx="264" ry="177" />
        </g>
        <ellipse
          cx="321"
          cy="327"
          rx="209"
          ry="123"
          filter="url(#blur)"
          opacity=".23"
          fill="#382336"
        />
        {[0, 1, 2, 5, 3, 4].map(slice)}
        <g stroke="#403c3b" strokeWidth="1.4" strokeLinecap="round" fill="none">
          <path d="M227 131V88L198 59H157M434 161V125L478 81H504M486 264V316L539 369V397" />
          {[
            [227, 131],
            [434, 161],
            [486, 264],
          ].map(([x, y]) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r="5"
              stroke="white"
              strokeWidth="2.5"
              fill="#302b2b"
            />
          ))}
        </g>
      </svg>
      <div className="tag loyal">
        <Heart />
        <span>{t(...names.loyal)}</span>
        <b>30%</b>
      </div>
      <div className="tag champions">
        <Crown />
        <span>{t(...names.champions)}</span>
        <b>12.5%</b>
      </div>
      <div className="tag risk">
        <Clock3 />
        <span>{t(...names.risk)}</span>
        <b>10%</b>
      </div>
    </figure>
  );
}
