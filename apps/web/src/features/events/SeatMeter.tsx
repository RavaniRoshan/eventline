export function SeatMeter({
  available,
  capacity,
}: {
  available: number;
  capacity: number;
}) {
  const soldOut = available === 0;
  const ratio = capacity > 0 ? available / capacity : 0;
  const low = !soldOut && ratio <= 0.15;
  const width = soldOut ? 0 : Math.max(4, Math.round(ratio * 100));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className={soldOut ? 'text-muted' : low ? 'font-medium text-warn' : 'text-muted'}>
          {soldOut ? 'Sold out' : `${available} seats available`}
        </span>
        {low ? <span className="meta text-warn">Selling fast</span> : null}
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-accent-soft">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            soldOut ? 'bg-line-strong' : low ? 'bg-warn' : 'bg-accent'
          }`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
