"use client";

import { useMemo, useState } from "react";
import { SCR_BANK_KEYS, systemId } from "@/lib/system/files";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_BANK_KEYS = SCR_BANK_KEYS.map(systemId);

// The bank a map is drawn from is chosen here, not saved in the file. Each bank starts with its system file.
export function useScrBanks(tiles: FileSource[]) {
  const [bank, setBank] = useState(0);
  const [bankKeys, setBankKeys] = useState<string[]>(DEFAULT_BANK_KEYS);

  const banks = useMemo(() => bankKeys.map((key) => tiles.find((tile) => tile.key === key)?.file), [bankKeys, tiles]);

  function setBankKey(key: string) {
    setBankKeys((current) => current.map((existing, index) => (index === bank ? key : existing)));
  }

  return { bank, setBank, bankKey: bankKeys[bank], setBankKey, banks };
}

export type ScrBanking = ReturnType<typeof useScrBanks>;
