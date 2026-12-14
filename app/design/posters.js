// Cutout slots for each stage. Drop a transparent PNG into public/posters/<folder>/ and set src,
// e.g. src: '/posters/conference/cast.png'. While src is null the stage renders geometry only.

export const cutouts = {
  a: { folder: 'conference', src: null, alt: '' },
  b: { folder: 'watercooler', src: null, alt: '' },
  c: { folder: 'rooftop', src: null, alt: '' },
  d: { folder: 'blinds', src: null, alt: '' }
};

export function stageCutout(stage) {
  const cutout = cutouts[stage];
  return cutout?.src ? { src: cutout.src, alt: cutout.alt } : null;
}
