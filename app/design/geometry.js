// Swiss-80s poster pieces. Colours come from ./palette.css, stage shapes from ./stages.css.
import { stageCutout } from './posters';

export const scenes = ['rooftop', 'boardroom', 'floor', 'cooler'];
const stageOf = { floor: 'a', cooler: 'b', rooftop: 'c', boardroom: 'd' };

export function sceneFor(stage) {
  if (stage === 1 || stage === 7) return 'rooftop';
  if (stage === 13) return 'floor';
  if (stage >= 14) return 'cooler';
  return scenes[stage % scenes.length];
}

export function ColorBar({ colors = ['var(--ink)', 'var(--newsprint)', 'var(--cobalt)'] }) {
  return <span className="color-bar" aria-hidden="true">{colors.map((color, i) => <i key={i} style={{ background: color }} />)}</span>;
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

// Supergraphic: one band of flat 1970s stripes arcing in from the corner and running off the sheet.
export function Supergraphic({ className = '' }) {
  const bands = ['var(--coral)', 'var(--ochre)', 'var(--cyan)', 'var(--cobalt)'];
  return <svg className={`supergraphic ${className}`} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
    {bands.map((color, i) => {
      const r = 360 - i * 46;
      return <path key={color} d={`M 400 ${400 - r} A ${r} ${r} 0 0 0 ${400 - r} 400`} fill="none" stroke={color} strokeWidth="34" />;
    })}
  </svg>;
}
