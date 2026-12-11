import type { Acknowledgement } from "@/lib/acknowledgements";

// The entries under a section heading. Dividers are inset, so they read as shorter than the heading's rule.
export function AcknowledgementList({ items }: { items: Acknowledgement[] }) {
  return (
    <ul className="ml-4 divide-y text-sm">
      {items.map((item) => (
        <li key={item.name} className="space-y-1 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-medium">{item.name}</span>
            {item.licence && <span className="text-muted-foreground">{item.licence}</span>}
          </div>
          {item.note && <p className="text-muted-foreground">{item.note}</p>}
          {item.url && (
            <a href={item.url} target="_blank" rel="noreferrer" className="break-all text-muted-foreground underline">
              {item.url}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
