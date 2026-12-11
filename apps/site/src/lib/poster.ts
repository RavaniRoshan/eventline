const GROUNDS = ['#E3EFEC', '#F6E3DF', '#F4E8D6', '#E4F0E7', '#EDE9DF', '#E6E9F2'];
const INKS = ['#0E5C5A', '#B4552D', '#8A5A1F', '#2F6B46', '#181613', '#3E5F8A'];

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, values: readonly T[]): T {
  return values[Math.floor(random() * values.length) % values.length] ?? values[0]!;
}

const MOTIFS = ['concert', 'conference', 'sports', 'theatre', 'workshop', 'mixed'] as const;

type Motif = (typeof MOTIFS)[number];

function motifFor(category: string): Motif {
  const normalized = category.trim().toLowerCase();
  return (MOTIFS as readonly string[]).includes(normalized) ? (normalized as Motif) : 'mixed';
}

function concertMotif(random: () => number, inkA: string, inkB: string): string {
  const centerX = 170 + Math.round(random() * 100);
  const arcs = Array.from({ length: 6 }, (_, index) => {
    const radius = 34 + index * 34;
    const stroke = index % 2 === 0 ? inkA : inkB;
    const width = index === 0 ? 12 : 4;
    const opacity = 0.9 - index * 0.11;
    return `<circle cx="${centerX}" cy="262" r="${radius}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity.toFixed(2)}"/>`;
  }).join('');
  return `${arcs}<circle cx="${centerX}" cy="262" r="30" fill="${inkB}"/>`;
}

function conferenceMotif(random: () => number, inkA: string, inkB: string): string {
  const discX = 70 + Math.round(random() * 250);
  const dots = Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 12 }, (_, column) => {
      const radius = 1.6 + ((row + column) % 3);
      return `<circle cx="${32 + column * 31}" cy="${140 + row * 17}" r="${radius}" fill="${inkB}" fill-opacity="0.5"/>`;
    }).join(''),
  ).join('');
  return `<circle cx="${discX}" cy="78" r="66" fill="${inkA}" fill-opacity="0.85"/>${dots}`;
}

function sportsMotif(random: () => number, inkA: string, inkB: string): string {
  const tilt = -26 + Math.round(random() * 16);
  const bands = Array.from({ length: 8 }, (_, index) => {
    const height = 280;
    return `<rect x="${-60 + index * 50}" y="${-14}" width="${index % 3 === 0 ? 22 : 10}" height="${height}" fill="${index % 2 === 0 ? inkA : inkB}" fill-opacity="${index % 3 === 0 ? 0.88 : 0.42}"/>`;
  }).join('');
  return `<g transform="rotate(${tilt} 200 125)">${bands}<circle cx="200" cy="125" r="40" fill="none" stroke="#F5F1E8" stroke-width="8"/></g>`;
}

function theatreMotif(random: () => number, inkA: string, inkB: string): string {
  const offset = 40 + Math.round(random() * 40);
  return `<circle cx="${200 - offset}" cy="125" r="80" fill="${inkA}" fill-opacity="0.82"/><circle cx="${200 + offset}" cy="125" r="80" fill="${inkB}" fill-opacity="0.72"/><rect x="198" y="20" width="4" height="210" fill="#F5F1E8" fill-opacity="0.8"/>`;
}

function workshopMotif(random: () => number, inkA: string, inkB: string): string {
  const steps = 6;
  const width = 400 / steps;
  const blocks = Array.from({ length: steps }, (_, index) => {
    const height = 32 + index * (20 + Math.round(random() * 12));
    return `<rect x="${index * width}" y="${250 - height}" width="${width}" height="${height}" fill="${index % 2 === 0 ? inkA : inkB}" fill-opacity="${(0.5 + index * 0.08).toFixed(2)}"/>`;
  }).join('');
  return `${blocks}<rect x="28" y="28" width="30" height="30" fill="${inkB}"/>`;
}

function mixedMotif(random: () => number, inkA: string, inkB: string): string {
  const x = 80 + Math.round(random() * 200);
  const curve = 20 + Math.round(random() * 60);
  return `<circle cx="${x}" cy="130" r="70" fill="${inkA}" fill-opacity="0.82"/><rect x="0" y="190" width="400" height="16" fill="${inkB}" fill-opacity="0.72"/><path d="M 0 60 Q 200 ${curve} 400 60" fill="none" stroke="${inkB}" stroke-width="6" stroke-opacity="0.6"/>`;
}

const RENDERERS: Record<Motif, (random: () => number, inkA: string, inkB: string) => string> = {
  concert: concertMotif,
  conference: conferenceMotif,
  sports: sportsMotif,
  theatre: theatreMotif,
  workshop: workshopMotif,
  mixed: mixedMotif,
};

export function posterSvg(code: string, category: string): string {
  const motif = motifFor(category);
  const random = mulberry32(hashSeed(`${code}:${motif}`));
  const ground = pick(random, GROUNDS);
  const inkA = pick(random, INKS);
  const inkB = pick(
    random,
    INKS.filter((ink) => ink !== inkA),
  );

  return [
    '<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"',
    ` data-motif="${motif}" style="display:block;width:100%;height:100%">`,
    `<rect width="400" height="250" fill="${ground}"/>`,
    RENDERERS[motif](random, inkA, inkB),
    `<rect x="10" y="10" width="380" height="230" fill="none" stroke="${inkA}" stroke-opacity="0.28"/>`,
    '</svg>',
  ].join('');
}
