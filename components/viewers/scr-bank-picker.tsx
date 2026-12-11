"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SourceSelect } from "@/components/viewers/source-select";
import type { FileSource } from "@/lib/system/use-system";
import { SCR_BANK_COUNT } from "@/lib/viewers/scr";

const BANKS = Array.from({ length: SCR_BANK_COUNT }, (_, index) => index);

// Chooses a bank of a map and the CHR file that bank draws from. Shared by the SCR editor and viewer.
export function ScrBankPicker({
  bank,
  onBankAction,
  tiles,
  bankKey,
  onBankKeyAction,
  children,
}: {
  bank: number;
  onBankAction: (bank: number) => void;
  tiles: FileSource[];
  bankKey: string;
  onBankKeyAction: (key: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-2">
          <Label>Bank</Label>
          <div role="group" aria-label="Bank" className="flex gap-1">
            {BANKS.map((index) => (
              <Button
                key={index}
                variant={index === bank ? "default" : "outline"}
                size="sm"
                aria-pressed={index === bank}
                onClick={() => onBankAction(index)}
              >
                {index}
              </Button>
            ))}
          </div>
        </div>
        {children}
      </div>
      <SourceSelect
        id="scr-bank-source"
        label={`Bank ${bank} graphics`}
        sources={tiles}
        value={bankKey}
        onChangeAction={onBankKeyAction}
      />
    </div>
  );
}
