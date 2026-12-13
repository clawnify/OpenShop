// Minimalist monochrome SVG product illustrations for Demo Catalog mode.
// Served at /api/public/store/media/:key.svg with immutable cache headers.

const ARTWORK: Record<string, string> = {
  hoodie: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <path d="M220 140C220 105 256 80 300 80C344 80 380 105 380 140L392 185L485 235L520 420L455 438L435 310V595H165V310L145 438L80 420L115 235L208 185L220 140Z" fill="#181818"/>
    <path d="M245 145C245 122 269 106 300 106C331 106 355 122 355 145C355 170 331 188 300 188C269 188 245 170 245 145Z" fill="#2A2A2A"/>
    <path d="M220 390H380L396 500H204L220 390Z" fill="#232323" stroke="#333333" stroke-width="2"/>
    <polygon points="300,255 322,293 278,293" fill="#FFFFFF"/>
  </svg>`,
  tee: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <path d="M228 145C248 168 272 178 300 178C328 178 352 168 372 145L495 205L525 320L450 345L428 265V590H172V265L150 345L75 320L105 205L228 145Z" fill="#FFFFFF" stroke="#181818" stroke-width="4"/>
    <rect x="242" y="255" width="116" height="116" stroke="#181818" stroke-width="2" stroke-dasharray="6 6"/>
    <polygon points="300,285 330,337 270,337" fill="#181818"/>
  </svg>`,
  tote: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <path d="M235 240V155C235 119 264 90 300 90C336 90 365 119 365 155V240" stroke="#181818" stroke-width="14" stroke-linecap="round"/>
    <rect x="155" y="240" width="290" height="355" rx="6" fill="#181818"/>
    <line x1="155" y1="305" x2="445" y2="305" stroke="#2D2D2D" stroke-width="2"/>
    <polygon points="300,385 326,430 274,430" fill="#FFFFFF"/>
  </svg>`,
  keycaps: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <rect x="105" y="210" width="390" height="300" rx="16" fill="#181818"/>
    <rect x="135" y="245" width="76" height="76" rx="10" fill="#2D2D2D" stroke="#454545" stroke-width="2"/>
    <rect x="223" y="245" width="76" height="76" rx="10" fill="#2D2D2D" stroke="#454545" stroke-width="2"/>
    <rect x="311" y="245" width="76" height="76" rx="10" fill="#2D2D2D" stroke="#454545" stroke-width="2"/>
    <rect x="399" y="245" width="66" height="76" rx="10" fill="#DF3656"/>
    <rect x="135" y="335" width="96" height="76" rx="10" fill="#2D2D2D" stroke="#454545" stroke-width="2"/>
    <rect x="243" y="335" width="222" height="76" rx="10" fill="#FFFFFF"/>
    <polygon points="354,358 370,386 338,386" fill="#181818"/>
  </svg>`,
  mug: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <path d="M405 275H455C482 275 500 296 500 330V395C500 429 482 450 455 450H405" stroke="#181818" stroke-width="20" stroke-linecap="round"/>
    <rect x="155" y="215" width="255" height="315" rx="18" fill="#181818"/>
    <ellipse cx="282" cy="215" rx="127" ry="18" fill="#2D2D2D"/>
    <polygon points="282,340 308,385 256,385" fill="#FFFFFF"/>
  </svg>`,
  cap: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <path d="M135 375C135 270 208 205 300 205C392 205 465 270 465 375H135Z" fill="#181818"/>
    <path d="M120 375C220 355 385 355 510 405C445 435 280 445 120 398V375Z" fill="#2A2A2A"/>
    <circle cx="300" cy="205" r="9" fill="#333333"/>
    <polygon points="300,280 318,311 282,311" fill="#FFFFFF"/>
  </svg>`,
  flask: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <rect x="258" y="120" width="84" height="44" rx="8" fill="#2D2D2D"/>
    <rect x="270" y="164" width="60" height="24" fill="#444444"/>
    <rect x="215" y="188" width="170" height="400" rx="28" fill="#181818"/>
    <polygon points="300,340 322,378 278,378" fill="#FFFFFF"/>
  </svg>`,
  deskmat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" fill="none">
    <rect width="600" height="720" fill="#F5F5F3"/>
    <rect x="75" y="235" width="450" height="250" rx="14" fill="#181818"/>
    <rect x="92" y="252" width="416" height="216" rx="8" stroke="#2F2F2F" stroke-width="2" stroke-dasharray="6 6"/>
    <polygon points="462,418 480,449 444,449" fill="#FFFFFF"/>
  </svg>`,
};

export function renderProductSvg(key: string): string {
  return ARTWORK[key] ?? ARTWORK.hoodie;
}
