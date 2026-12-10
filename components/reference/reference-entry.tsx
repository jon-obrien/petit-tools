"use client";

import { useMemo, type ReactNode } from "react";
import { PixelatedImage } from "@/components/pixelated-image";
import { PrgViewer } from "@/components/viewers/prg-viewer";
import { exampleFileUrl, qrImageUrl, type GuideBlock, type GuideEntry } from "@/lib/reference/guide";
import { usePtcFiles } from "@/lib/ptc/load";
import { useSystemFiles, useViewerSources } from "@/lib/system/use-system";

const QR_SIZE = 356;

export function ReferenceEntry({ entry }: { entry: GuideEntry }) {
  const qr = qrImageUrl(entry);
  const file = exampleFileUrl(entry);

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6">
      <h2 className="font-mono text-lg font-medium break-words">{entry.title}</h2>

      <Section title="Description">
        <Blocks blocks={entry.description} />
      </Section>

      {entry.example.length > 0 && (
        <Section title="Example">
          <Blocks blocks={entry.example} />
        </Section>
      )}

      {entry.output.length > 0 && (
        <Section title="Output">
          <Blocks blocks={entry.output} />
        </Section>
      )}

      {qr && file && (
        <Section title="Program file">
          <div className="flex flex-col gap-4 md:flex-row">
            <PixelatedImage
              src={qr}
              alt={`QR code for ${entry.ids[0]}`}
              width={QR_SIZE}
              height={QR_SIZE}
              className="size-56 max-w-full shrink-0 self-start border"
            />
            <ExamplePreview key={file} url={file} />
          </div>
        </Section>
      )}
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Blocks({ blocks }: { blocks: GuideBlock[] }) {
  return (
    <div className="space-y-3 text-sm">
      {blocks.map((block, index) =>
        block.kind === "code" ? (
          <pre key={index} className="overflow-x-auto border bg-muted p-3 font-mono whitespace-pre">
            {block.text}
          </pre>
        ) : (
          <p key={index} className="whitespace-pre-line">
            {block.text}
          </p>
        ),
      )}
    </div>
  );
}

function ExamplePreview({ url }: { url: string }) {
  const sources = useMemo(() => [{ key: "example", url }], [url]);
  const loaded = usePtcFiles(sources);
  const viewer = useViewerSources(useSystemFiles());
  const result = loaded.example;

  return (
    <div className="flex h-72 min-w-0 flex-1 flex-col">
      {result === undefined && <p className="text-sm text-muted-foreground">Loading file…</p>}
      {result instanceof Error && (
        <p className="text-sm text-muted-foreground">The example file could not be loaded.</p>
      )}
      {result && !(result instanceof Error) && <PrgViewer file={result.file} font={viewer.font} />}
    </div>
  );
}
