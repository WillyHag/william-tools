export function PaperBird() {
  return (
    <g transform="translate(-34 14)">
      <g className="flight">
        <g className="paper" stroke="#873e23" strokeWidth="4" strokeLinejoin="round">
          <path fill="#c85530" d="M1380 364l43-24 65 79 94-33-85 91-48-38-31-79Z"/>
          <path fill="#a94126" d="M1471 430l-31-143 62 126 73 4-79 60Z"/>
          <path fill="#ffbf70" d="M1449 439l-26-99 66 80Z"/>
          <path fill="#e57b41" d="M1449 439l107-129-60 167Z"/>
          <path fill="#f8ab65" d="M1449 439l47 38 41-117Z"/>
          <path fill="#af4226" d="M1496 477l80-59-53 5Z"/>
          <path fill="#f3ad68" d="M1380 364l43-24-5 20Z"/>
        </g>
      </g>
    </g>
  );
}

export function BirdMark() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="1337 292 220 212">
      <PaperBird />
    </svg>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19 19 5M7 5h12v12"/>
    </svg>
  );
}
