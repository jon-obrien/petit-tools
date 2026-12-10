"use client";

import { AppDialog } from "@/components/app-dialog";
import { ReferenceBook } from "@/components/reference/reference-book";

export function ReferenceDialog({
  open,
  onOpenChangeAction,
}: {
  open: boolean;
  onOpenChangeAction: (open: boolean) => void;
}) {
  return (
    <AppDialog
      open={open}
      onOpenChangeAction={onOpenChangeAction}
      title="Function guide"
      description="Keywords, examples and program files for Petit Computer."
      className="flex h-[85dvh] flex-col sm:max-w-5xl"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <ReferenceBook />
      </div>
    </AppDialog>
  );
}
