import { memo } from 'react';
// Pixel-art backdrop: flowers growing along the bottom, Office desk props (paper clips, staplers, mugs,
// sticky notes, pencils) drifting around the edges. One cell = one pixel; colours come from palette.css.
const ink = {
  Y: 'var(--px-yellow)', O: 'var(--px-orange)', B: 'var(--px-brown)', G: 'var(--px-green)', D: 'var(--px-leaf)',
  P: 'var(--px-pink)', W: 'var(--px-white)', S: 'var(--px-silver)', R: 'var(--px-red)', M: 'var(--px-mug)',
  C: 'var(--px-coffee)', N: 'var(--px-note)', K: 'var(--px-ink)', L: 'var(--px-lilac)'
};

export const sprites = {
  sunflower: [
    '...YY.YY...',
    '..YYYYYYY..',
    '.YYOBBBOYY.',
    'YYYBBBBBYYY',
    '.YYBBBBBYY.',
    'YYYBBBBBYYY',
    '.YYOBBBOYY.',
    '..YYYYYYY..',
    '...YY.YY...',
    '.....G.....',
    '..DD.G.....',
    '.DDGGG.....',
    '..D..G.DD..',
    '.....GGGD..',
    '.....G.D...',
    '.....G.....'
  ],
  tulip: [
    '.P.P.P.',
    '.PPPPP.',
    '.PPPPP.',
    '.PPPPP.',
    '..PPP..',
    '...G...',
    '.D.G...',
    'DDGG...',
    '.D.G.D.',
    '...GGD.',
    '...GD..',
    '...G...'
  ],
  daisy: [
    '..W.W..',
    '.WWWWW.',
    'WWWYWWW',
    '.WYYYW.',
    'WWWYWWW',
    '.WWWWW.',
    '..W.W..',
    '...G...',
    '..DG...',
    '...GD..',
    '...G...'
  ],
  bell: [
    '..L..',
    '.LLL.',
    '.LLL.',
    'L.L.L',
    '..G..',
    '.DG..',
    '..GD.',
    '..G..'
  ],
  clip: [
    '.SSSS.',
    'S....S',
    'S.SS.S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S.S..S',
    'S....S',
    '.S..S.',
    '..SS..'
  ],
  mug: [
    '..W.W....',
    '...W.W...',
    'MMMMMMM..',
    'MCCCCCMMM',
    'MMMMMMM.M',
    'MWWWMMM.M',
    'MMMMMMMMM',
    'MMMMMMM..',
    '.MMMMM...'
  ],
  stapler: [
    '..RRRRRRRRRRR.',
    '.RRRRRRRRRRRRR',
    'KKKKKKKKKKKKKK',
    '...SSSSSSSSSS.',
    '.KKKKKKKKKKKKK',
    'KKKKKKKKKKKKKK'
  ],
  note: [
    'NNNNNNNN',
    'NNNNNNNN',
    'NKKKKKNN',
    'NNNNNNNN',
    'NKKKKNNN',
    'NNNNNNNN',
    'NNNNNNN.',
    'NNNNNN..'
  ],
  pencil: [
    'P.........',
    'SYYYYYYYOK',
    'P.........'
  ],
  heart: [
    '.HH.HH.',
    'HHHHHHH',
    'HHHHHHH',
    '.HHHHH.',
    '..HHH..',
    '...H...'
  ],
  bigheart: [
    '.HHH...HHH.',
    'HHWHH.HHHHH',
    'HWHHHHHHHHH',
    'HHHHHHHHHHH',
    'HHHHHHHHHHH',
    '.HHHHHHHHH.',
    '..HHHHHHH..',
    '...HHHHH...',
    '....HHH....',
    '.....H.....'
  ],
  sparkle: [
    '..H..',
    '..H..',
    'HHWHH',
    '..H..',
    '..H..'
  ]
};

// H cells take the sprite's tint, so one heart or sparkle can come in any of the title's colours.
// Each sprite is drawn as one path per colour (runs of same-colour cells merged), not one <rect> per cell:
// the field animates, and a few hundred paths repaint far faster than a few thousand rects.
const shapes = {};
function outline(name) {
  if (shapes[name]) return shapes[name];
  const paths = {};
  sprites[name].forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      const cell = row[i];
      let run = 1;
      while (row[i + run] === cell) run++;
      if (cell !== '.') paths[cell] = `${paths[cell] ?? ''}M${i} ${j}h${run + .02}v1.02h-${run + .02}z`;
      i += run;
    }
  });
  return (shapes[name] = Object.entries(paths));
}

export function Sprite({ name, x, y, size = 6, className = '', delay = 0, tint = 'var(--px-red)' }) {
  const fill = cell => cell === 'H' ? tint : ink[cell];
  return <g className={`px-sprite px-sprite--${name} ${className}`} transform={`translate(${x} ${y}) scale(${size})`}
    style={{ animationDelay: `${delay}s` }}>
    {outline(name).map(([cell, d]) => <path key={cell} d={d} fill={fill(cell)} />)}
  </g>;
}

// Positions on a 1600 × 1000 field. Flowers stand on the bottom edge; props float near the sides and top.
const flowers = [
  ['sunflower', 20, 0], ['tulip', 110, 1.2], ['daisy', 170, .4], ['bell', 230, 2], ['sunflower', 300, .8], ['tulip', 390, 1.6],
  ['daisy', 470, .2], ['bell', 540, 1.1], ['tulip', 610, .6], ['sunflower', 700, 1.9], ['daisy', 790, 1.3], ['bell', 860, .3],
  ['tulip', 930, 1.7], ['sunflower', 1010, .5], ['daisy', 1100, 1.5], ['tulip', 1170, .9], ['bell', 1240, 0], ['sunflower', 1300, 1.4],
  ['daisy', 1390, .7], ['tulip', 1450, 1.8], ['sunflower', 1520, .1]
];
const props = [
  ['clip', 40, 140, 5, .2], ['note', 1500, 110, 6, 1.1], ['mug', 1470, 420, 6, .6], ['stapler', 30, 470, 5, 1.6],
  ['pencil', 1380, 260, 6, 2], ['clip', 1540, 640, 5, 1.3], ['note', 60, 640, 6, .4],
  ['pencil', 640, 40, 5, 1.5], ['clip', 330, 70, 4, 2.2], ['mug', 1210, 120, 5, 1.8]
];

// Login: the title owns the top-left band, so desk props stay on the right and hearts, sparkles and
// rising hearts use the four colours of the particle title (--dot-1..4).
const dot = n => `var(--dot-${n})`;
const loginProps = [
  ['note', 1490, 90, 6, 1.1], ['mug', 1460, 430, 6, .6], ['pencil', 1330, 250, 6, 2], ['clip', 1540, 640, 5, 1.3],
  ['mug', 1180, 70, 5, 1.8], ['note', 40, 760, 5, .4]
];
const loginHearts = [
  ['bigheart', 1060, 180, 7, .3, 3], ['heart', 1250, 360, 6, 1.2, 1], ['bigheart', 1380, 560, 6, .8, 4], ['heart', 1530, 300, 5, 2, 2],
  ['heart', 960, 520, 5, 1.6, 2], ['bigheart', 1180, 720, 5, .1, 1], ['heart', 560, 330, 5, 1.1, 4], ['heart', 120, 340, 6, .5, 3],
  ['bigheart', 330, 300, 5, 1.4, 2], ['heart', 800, 760, 5, 2.2, 3], ['heart', 1420, 800, 5, .9, 1], ['heart', 40, 40, 5, 1.7, 4],
  ['heart', 860, 40, 5, .6, 1], ['heart', 1300, 20, 4, 1.9, 2]
];
const sparkles = [
  [1000, 90, 1], [1140, 300, 2], [1320, 160, 3], [1560, 520, 4], [1220, 600, 2], [900, 650, 3], [940, 320, 1], [440, 370, 4],
  [200, 290, 2], [60, 860, 1], [1460, 700, 3], [740, 360, 4], [1080, 840, 1], [500, 40, 3], [1600 - 70, 200, 1]
];
// Hearts that drift up from the flower bed and fade out, spread across the width. Under the title (x < 1000)
// they stay low and fade among the flowers, so nothing crosses the lettering.
// Login hearts and sparkles keep out of the title band too (x < 1000, y 380 to 800).
const risers = [[180, 1, 0], [460, 3, 2.5], [720, 2, 5], [980, 4, 1.2], [1240, 1, 3.8], [1500, 3, 6.3], [330, 4, 7.5], [1120, 2, 9]];

// Memoised: the page re-renders every second for the clock; the field never needs to.
export const PixelField = memo(function PixelField({ scene = 'game' }) {
  const login = scene === 'login';
  return <div className={`pixel-field pixel-field--${scene}`} aria-hidden="true">
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" focusable="false">
      {login && <g className="pixel-field__sparkles">{sparkles.map(([x, y, c], i) =>
        <Sprite key={i} name="sparkle" x={x} y={y} size={4} tint={dot(c)} delay={(i * .37) % 3} className="px-twinkle" />)}</g>}
      {login && <g className="pixel-field__risers">{risers.map(([x, c, delay], i) =>
        <Sprite key={i} name="heart" x={x} y={930} size={5} tint={dot(c)} delay={delay} className={x < 1000 ? 'px-rise px-rise--low' : 'px-rise'} />)}</g>}
      <g className="pixel-field__props">{(login ? loginProps : props).map(([name, x, y, size, delay], i) =>
        <Sprite key={i} name={name} x={x} y={y} size={size} delay={delay} className="px-float" />)}</g>
      {login && <g className="pixel-field__hearts">{loginHearts.map(([name, x, y, size, delay, c], i) =>
        <Sprite key={i} name={name} x={x} y={y} size={size} delay={delay} tint={dot(c)} className="px-float" />)}</g>}
      <rect className="pixel-field__ground" x="0" y="988" width="1600" height="12" />
      <g className="pixel-field__flowers">{flowers.map(([name, x, delay], i) =>
        <Sprite key={i} name={name} x={x} y={988 - sprites[name].length * 6} delay={delay} className="px-sway" />)}</g>
    </svg>
  </div>;
});
