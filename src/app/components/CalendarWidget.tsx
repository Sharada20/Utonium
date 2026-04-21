import { DayPicker } from 'react-day-picker';
import { useState } from 'react';
import { format } from 'date-fns';

export function CalendarWidget() {
  const [selected, setSelected] = useState<Date>();

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm transition-colors dark:bg-[#0f172a] dark:border-white/10">
      <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
        {selected ? format(selected, 'MMMM d, yyyy') : 'Calendar'}
      </div>
      <DayPicker
        mode="single"
        selected={selected}
        onSelect={setSelected}
        showOutsideDays
        className="w-full"
        modifiersClassNames={{
          selected: 'bg-[var(--primary)] text-[var(--primary-foreground)] rounded-lg font-bold',
          today: 'text-[var(--primary)] font-bold',
        }}
        styles={{
          head_cell: { width: '32px', height: '32px', fontSize: '0.75rem', fontWeight: 600, color: 'var(--muted-foreground)' },
          cell: { width: '32px', height: '32px', fontSize: '0.8rem' },
          day: { width: '32px', height: '32px', borderRadius: '8px' },
        }}
      />
    </div>
  );
}
