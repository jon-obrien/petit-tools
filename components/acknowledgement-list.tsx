import type { Acknowledgement } from "@/lib/acknowledgements";

export function AcknowledgementList({ title, items }: { title: string; items: Acknowledgement[] }) {
  return (
    <section className="space-y-3">
      <h2 className="font-medium">{title}</h2>
      <ul className="divide-y border-y text-sm">
        {items.map((item) => (
          <li key={item.name} className="space-y-1 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="font-medium">{item.name}</span>
              <span className="text-muted-foreground">{item.licence}</span>
            </div>
            {item.note && <p className="text-muted-foreground">{item.note}</p>}
            {item.url && (
              <a href={item.url} target="_blank" rel="noreferrer" className="text-muted-foreground underline">
                {item.url}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
