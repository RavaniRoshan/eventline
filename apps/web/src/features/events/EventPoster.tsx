const GROUNDS = ['#E3EFEC', '#F6E3DF', '#F4E8D6', '#E4F0E7', '#EDE9DF'] as const;
const INKS = ['#0F5C5C', '#9C3527', '#8A5A1F', '#2F6B46', '#1D1B17'] as const;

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

interface MotifProps {
  random: () => number;
  inkA: string;
  inkB: string;
}

function ConcertMotif({ random, inkA, inkB }: MotifProps) {
  const centerX = 140 + Math.round(random() * 80);
  return (
    <g>
      {Array.from({ length: 5 }, (_, index) => (
        <circle
          key={index}
          cx={centerX}
          cy={210}
          r={26 + index * 27}
          fill="none"
          stroke={index % 2 === 0 ? inkA : inkB}
          strokeWidth={index === 0 ? 9 : 3.5}
          strokeOpacity={0.9 - index * 0.13}
        />
      ))}
      <circle cx={centerX} cy={210} r={22} fill={inkB} />
    </g>
  );
}

function ConferenceMotif({ random, inkA, inkB }: MotifProps) {
  const accentX = 60 + Math.round(random() * 200);
  return (
    <g>
      <circle cx={accentX} cy={70} r={58} fill={inkA} fillOpacity={0.82} />
      {Array.from({ length: 5 }, (_, row) =>
        Array.from({ length: 9 }, (_, column) => (
          <circle
            key={`${row}-${column}`}
            cx={36 + column * 31}
            cy={116 + row * 19}
            r={2 + ((row + column) % 3)}
            fill={inkB}
            fillOpacity={0.55}
          />
        )),
      )}
    </g>
  );
}

function SportsMotif({ random, inkA, inkB }: MotifProps) {
  const tilt = -24 + Math.round(random() * 16);
  return (
    <g transform={`rotate(${tilt} 160 100)`}>
      {Array.from({ length: 7 }, (_, index) => (
        <rect
          key={index}
          x={-40 + index * 46}
          y={-20}
          width={index % 3 === 0 ? 20 : 9}
          height={260}
          fill={index % 2 === 0 ? inkA : inkB}
          fillOpacity={index % 3 === 0 ? 0.85 : 0.4}
        />
      ))}
      <circle cx={160} cy={100} r={34} fill="none" stroke="#F7F4EE" strokeWidth={7} />
    </g>
  );
}

function TheatreMotif({ random, inkA, inkB }: MotifProps) {
  const offset = 34 + Math.round(random() * 34);
  return (
    <g>
      <circle cx={160 - offset} cy={100} r={68} fill={inkA} fillOpacity={0.8} />
      <circle cx={160 + offset} cy={100} r={68} fill={inkB} fillOpacity={0.72} />
      <rect x={158} y={16} width={4} height={168} fill="#F7F4EE" fillOpacity={0.8} />
    </g>
  );
}

function WorkshopMotif({ random, inkA, inkB }: MotifProps) {
  const steps = 5;
  return (
    <g>
      {Array.from({ length: steps }, (_, index) => {
        const width = 320 / steps;
        const height = 28 + index * (22 + Math.round(random() * 10));
        return (
          <rect
            key={index}
            x={index * width}
            y={200 - height}
            width={width}
            height={height}
            fill={index % 2 === 0 ? inkA : inkB}
            fillOpacity={0.55 + index * 0.08}
          />
        );
      })}
      <rect x={26} y={26} width={26} height={26} fill={inkB} />
    </g>
  );
}

function MixedMotif({ random, inkA, inkB }: MotifProps) {
  const x = 60 + Math.round(random() * 160);
  return (
    <g>
      <circle cx={x} cy={110} r={60} fill={inkA} fillOpacity={0.8} />
      <rect x={0} y={150} width={320} height={14} fill={inkB} fillOpacity={0.75} />
      <path
        d={`M 0 40 Q 160 ${10 + Math.round(random() * 50)} 320 40`}
        fill="none"
        stroke={inkB}
        strokeWidth={5}
        strokeOpacity={0.6}
      />
    </g>
  );
}

const MOTIFS = {
  concert: ConcertMotif,
  conference: ConferenceMotif,
  sports: SportsMotif,
  theatre: TheatreMotif,
  workshop: WorkshopMotif,
  mixed: MixedMotif,
} as const;

type MotifName = keyof typeof MOTIFS;

function motifFor(category: string): MotifName {
  const normalized = category.trim().toLowerCase();
  return normalized in MOTIFS ? (normalized as MotifName) : 'mixed';
}

export function EventPoster({ code, category }: { code: string; category: string }) {
  const motif = motifFor(category);
  const random = mulberry32(hashSeed(`${code}:${motif}`));
  const ground = pick(random, GROUNDS);
  const inkA = pick(random, INKS);
  const inkB = pick(random, INKS.filter((ink) => ink !== inkA));
  const Motif = MOTIFS[motif];

  return (
    <div className="aspect-[16/10] overflow-hidden rounded-t-[11px] bg-accent-soft">
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        data-motif={motif}
        className="h-full w-full"
      >
        <rect width="320" height="200" fill={ground} />
        <Motif random={random} inkA={inkA} inkB={inkB} />
        <rect
          x="8"
          y="8"
          width="304"
          height="184"
          fill="none"
          stroke={inkA}
          strokeOpacity="0.3"
        />
      </svg>
    </div>
  );
}
