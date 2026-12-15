// Journal plates and paintings. Colours come from ./palette.css, stage shapes from ./stages.css.
import { stageCutout } from './posters';

export const scenes = ['rooftop', 'boardroom', 'floor', 'cooler'];
const stageOf = { floor: 'a', cooler: 'b', rooftop: 'c', boardroom: 'd' };

export function sceneFor(stage) {
  if (stage === 1 || stage === 7) return 'rooftop';
  if (stage === 13) return 'floor';
  if (stage >= 14) return 'cooler';
  return scenes[stage % scenes.length];
}

const shapes = {
  a: <span className="stage-a__floor" />,
  b: <><span className="stage-b__circle" /><span className="stage-b__floor" /></>,
  c: <><span className="stage-c__wall" /><span className="stage-c__seam" /><span className="stage-c__seam stage-c__seam--v" /></>,
  d: <><span className="stage-d__blinds">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span><span className="stage-d__plinth" /></>
};

export function Stage({ stage = 'a', className = '', children }) {
  const key = shapes[stage] ? stage : 'a';
  const cutout = stageCutout(key);
  return <div className={`stage stage-${key} ${className}`} aria-hidden={children ? undefined : 'true'}>
    {shapes[key]}
    {cutout && <img className="stage__cutout" src={cutout.src} alt={cutout.alt} />}
    {children}
  </div>;
}

export function Scene({ variant = 'rooftop', className = '' }) {
  return <Stage stage={stageOf[variant] ?? 'c'} className={className} />;
}

export function Poster({ variant, number, caption, image }) {
  return <figure className="poster">
    {image ? <img className="poster__image" src={image} alt="" width="1200" height="675" /> : <Scene variant={variant} />}
    <figcaption><span>{caption}</span><strong>/{number}</strong></figcaption>
  </figure>;
}

// Flat vector landscape (Rizu's Dec 14 reference): soft sky wash, layered sine-wave hills,
// a Wi-Fi mast silhouette and birds. Colours come from the palette via CSS variables.
const wave = (amp, freq, phase, base, w = 1200, h = 400) => {
  let d = `M0 ${h} L0 ${base}`;
  for (let x = 0; x <= w; x += 20) d += ` L${x} ${(base + amp * Math.sin(x / freq + phase)).toFixed(1)}`;
  return `${d} L${w} ${h} Z`;
};
export function Landscape({ className = '', mast = true, sky = true }) {
  return <svg className={`landscape ${className}`} viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky-wash" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--paper)" />
        <stop offset=".55" stopColor="var(--cyan)" stopOpacity=".55" />
        <stop offset="1" stopColor="var(--navy)" stopOpacity=".85" />
      </linearGradient>
      <linearGradient id="hill-wash" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--cyan)" />
        <stop offset="1" stopColor="var(--navy)" />
      </linearGradient>
    </defs>
    {sky && <rect width="1200" height="400" fill="url(#sky-wash)" />}
    <g className="landscape__grid">{Array.from({ length: 30 }, (_, i) => <line key={i} x1={i * 40} y1="0" x2={i * 40} y2="400" />)}</g>
    <path d={wave(28, 150, 1.2, 270)} fill="var(--cyan)" opacity=".35" />
    <path d={wave(34, 120, 3.1, 300)} fill="var(--steel)" opacity=".45" />
    {mast && <g className="landscape__mast" fill="var(--navy)" stroke="var(--navy)">
      <path d="M196 300 L214 120 L232 300 Z" />
      <line x1="200" y1="250" x2="228" y2="250" strokeWidth="4" /><line x1="204" y1="200" x2="224" y2="200" strokeWidth="4" />
      <circle cx="214" cy="112" r="9" />
      {[30, 52, 74].map(r => <path key={r} d={`M${214 - r * .7} ${112 - r * .7} A${r} ${r} 0 0 1 ${214 + r * .7} ${112 - r * .7}`} fill="none" strokeWidth="6" strokeLinecap="round" />)}
    </g>}
    <g fill="var(--navy)">{[[380, 90, 1], [330, 125, .8], [430, 140, .7]].map(([x, y, s]) =>
      <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-30 4 Q-14 -10 0 2 Q14 -10 30 4 Q14 -4 0 8 Q-14 -4 -30 4 Z" />)}</g>
    <path d={wave(40, 170, 4.4, 330)} fill="url(#hill-wash)" />
    <path d={wave(22, 210, .4, 365)} fill="var(--navy)" />
  </svg>;
}

// Hero painting for the login: a sky that turns from day (Set 1, light) to a bonfire dusk (Set 2, dark),
// drifting clouds, three hills and the office park on the middle ridge. Colours come from palette.css.
const ridge = (amp, freq, phase, base, w = 1600, h = 900) => {
  let d = `M0 ${h} L0 ${base}`;
  for (let x = 0; x <= w; x += 25) d += ` L${x} ${(base + amp * Math.sin(x / freq + phase) + amp * .4 * Math.sin(x / (freq * .37) + phase * 2)).toFixed(1)}`;
  return `${d} L${w} ${h} Z`;
};
const cloud = (x, y, s) => <g transform={`translate(${x} ${y}) scale(${s})`}>
  <ellipse cx="0" cy="0" rx="90" ry="26" /><ellipse cx="-38" cy="-14" rx="44" ry="30" /><ellipse cx="22" cy="-26" rx="52" ry="40" /><ellipse cx="70" cy="-6" rx="40" ry="24" />
</g>;
export function HeroPainting({ className = '' }) {
  return <svg className={`hero-art ${className}`} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--sky-top)" />
        <stop offset=".55" stopColor="var(--sky-mid)" />
        <stop offset=".85" stopColor="var(--sky-low)" />
      </linearGradient>
      <radialGradient id="hero-glow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="var(--orb)" stopOpacity=".7" />
        <stop offset="1" stopColor="var(--orb)" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#hero-sky)" />
    <g className="hero-art__sky">
      <circle cx="840" cy="560" r="200" fill="url(#hero-glow)" />
      <circle cx="840" cy="560" r="56" fill="var(--orb)" />
    </g>
    <g className="hero-art__clouds" fill="var(--cloud-tint)" opacity=".75">
      {cloud(1320, 170, 1.1)}{cloud(980, 120, .7)}{cloud(1480, 380, .8)}{cloud(760, 260, .55)}
    </g>
    <g className="hero-art__far"><path d={ridge(26, 210, .8, 640)} fill="var(--hill-1)" /></g>
    <g className="hero-art__mid">
      <g transform="translate(560 575)">
        <rect width="230" height="200" fill="var(--hill-3)" />
        <rect x="150" y="-34" width="80" height="34" fill="var(--hill-3)" />
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x={14 + (i % 6) * 36} y={16 + Math.floor(i / 6) * 28} width="18" height="12" fill="var(--window)" opacity={i % 4 === 1 ? .35 : .9} />)}
      </g>
      <path d={ridge(34, 170, 2.6, 705)} fill="var(--hill-2)" />
    </g>
    <g className="hero-art__near"><path d={ridge(30, 240, 4.2, 790)} fill="var(--hill-3)" /></g>
  </svg>;
}
