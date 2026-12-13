// Reusable poster-style geometry. Colours come from ./palette.css via CSS variables.

export const scenes = ['rooftop', 'boardroom', 'floor', 'cooler'];

export function sceneFor(stage) {
  if (stage === 1 || stage === 7) return 'rooftop';
  if (stage === 13) return 'floor';
  if (stage >= 14) return 'cooler';
  return scenes[stage % scenes.length];
}

export function ColorBar({ colors = ['var(--ink)', 'var(--navy)', 'var(--mustard)'] }) {
  return <span className="color-bar" aria-hidden="true">{colors.map((color, i) => <i key={i} style={{ background: color }} />)}</span>;
}

const shapes = {
  rooftop: <>
    <rect width="400" height="240" fill="var(--teal)" />
    <polygon points="0,196 400,52 400,240 0,240" fill="var(--ledge)" />
    <polygon points="0,212 400,68 400,240 0,240" fill="var(--concrete)" />
    <line x1="0" y1="236" x2="400" y2="150" stroke="var(--ink)" strokeWidth="2" />
    <line x1="262" y1="114" x2="252" y2="240" stroke="var(--ink)" strokeWidth="1" />
    <rect x="318" y="118" width="20" height="13" fill="var(--ink)" />
  </>,
  boardroom: <>
    <rect width="400" height="240" fill="var(--panel)" />
    {Array.from({ length: 11 }, (_, i) => <rect key={i} x="28" y={22 + i * 9} width="116" height="5" fill="var(--mustard)" />)}
    <rect x="236" y="166" width="22" height="46" fill="var(--ink)" />
    <ellipse cx="247" cy="166" rx="96" ry="14" fill="#3b3b3b" />
    <rect y="208" width="400" height="32" fill="var(--navy)" />
  </>,
  floor: <>
    <rect width="400" height="240" fill="var(--panel)" />
    <ellipse cx="200" cy="268" rx="290" ry="132" fill="var(--blue)" />
    <ellipse cx="200" cy="150" rx="64" ry="13" fill="var(--white)" stroke="var(--ink)" strokeWidth="2" />
    <rect x="194" y="152" width="12" height="40" fill="var(--ink)" />
  </>,
  cooler: <>
    <rect width="400" height="240" fill="var(--panel)" />
    <circle cx="272" cy="98" r="72" fill="var(--aqua)" />
    <polygon points="0,168 400,192 400,240 0,240" fill="var(--coral)" />
    <rect x="128" y="118" width="32" height="84" fill="var(--concrete)" stroke="var(--ink)" strokeWidth="2" />
    <rect x="132" y="92" width="24" height="28" rx="6" fill="#a9cbd6" stroke="var(--ink)" strokeWidth="2" />
  </>
};

export function Scene({ variant = 'rooftop', className = '' }) {
  return <svg className={`scene ${className}`} viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" focusable="false">{shapes[variant] ?? shapes.rooftop}</svg>;
}

export function Poster({ variant, number, caption }) {
  return <figure className="poster">
    <Scene variant={variant} />
    <figcaption><span>{caption}</span><strong>/{number}</strong></figcaption>
  </figure>;
}
