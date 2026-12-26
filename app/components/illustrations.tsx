export function Ledger() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="9" width="31" height="35" rx="2" fill="#afba94" transform="rotate(-9 22 24)"/>
      <path d="M15 6h26v38l-3-2-4 2-4-2-4 2-4-2-4 2-3-2Z" fill="#f5e9c8"/>
      <path d="M19 12h18m-18 5h9m5 0h4m-18 5h6m8 0h4M19 28h18m-9 5h9"/>
      <circle cx="13" cy="36" r="8" fill="#dd9f55"/>
      <path d="M11 33h2v6m-2 0h5"/>
    </svg>
  );
}

export function Compass() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="24" cy="24" r="20.5" fill="#d8dfc1"/>
      <circle cx="24" cy="24" r="17" fill="#f8f1dc"/>
      <path d="M24 7v4m0 26v4M7 24h4m26 0h4M12 12l2 2m20 20 2 2m-24 0 2-2m20-20 2-2"/>
      <path d="M32 12 20 21l8 6Z" fill="#c15f3b"/>
      <path d="M16 36l4-15 8 6Z" fill="#567357"/>
      <circle cx="24" cy="24" r="2" fill="#fff0d3"/>
    </svg>
  );
}

export function Globe() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="23" cy="21" r="16.5" fill="#e4e6cb"/>
      <g transform="rotate(23 23 21)">
        <ellipse cx="23" cy="21" rx="8" ry="16"/>
        <path d="M6 21h34m-31-9q14 5 28 0M9 30q14-5 28 0M23 4v34"/>
        <path d="M23 1a20 20 0 0 1 0 40" strokeWidth="2.4"/>
      </g>
      <path d="M23 40v5m-9 0h18"/>
      <circle cx="31" cy="15" r="3.5" fill="#d76c3b"/>
    </svg>
  );
}

export function ScaleFigure({ angle }: { angle: number }) {
  return (
    <svg viewBox="0 0 440 280" aria-hidden="true">
      <g fill="none" stroke="#395340" strokeLinejoin="round" strokeWidth="1.4">
        <path d="M112 249h216m-200 6h175M220 20v204" strokeDasharray="3 4" />
        <path d="M208 230l9-192h6l9 192 35 7 9 10H164l8-10Z" fill="#cbd1b4" />
        <path d="M188 235h64m-73 5h82M220 82v138" />
        <g transform={`rotate(${angle} 220 75)`}>
          <path d="M94 72h252v6H94z" fill="#3a5945" />
          <circle cx="220" cy="75" r="16" fill="#ddba83" />
          <circle cx="220" cy="75" r="7" fill="#3c5942" />
          <path d="M217 75h6" stroke="#f7ecd6" strokeWidth="2" />
          <g transform={`rotate(${-angle} 94 75)`}>
            <path d="M40 179 94 75 148 179Z" />
            <circle cx="94" cy="75" r="4" fill="#f1ead4" />
            <path d="M35 178q59 42 118 0Z" fill="#496850" />
            <circle cx="94" cy="150" r="21" fill="#f0e9c9" />
            <path d="M94 134v16l9 4M90 124h8m-4 0v4" strokeWidth="2.5" />
          </g>
          <g transform={`rotate(${-angle} 346 75)`}>
            <path d="M292 179 346 75 400 179Z" />
            <circle cx="346" cy="75" r="4" fill="#f1ead4" />
            <path d="M287 178q59 42 118 0Z" fill="#ba6f4c" />
            <g fill="#dcb279">
              <rect x="323" y="161" width="46" height="8" />
              <rect x="321" y="153" width="46" height="8" />
              <rect x="325" y="145" width="46" height="8" />
              <rect x="324" y="137" width="46" height="8" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
