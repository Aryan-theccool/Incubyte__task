import { Minus, Plus } from 'lucide-react';
export function TicketQuantity({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label="Remove one ticket"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={17} />
      </button>
      <output aria-live="polite" aria-label="Number of tickets">
        {value}
      </output>
      <button
        type="button"
        aria-label="Add one ticket"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={17} />
      </button>
    </div>
  );
}
