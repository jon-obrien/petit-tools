"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Notify = (message: string) => void;

const NOTIFY_DURATION_MS = 2000;

const NotifyContext = createContext<Notify>(() => {});

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notify = useCallback<Notify>((next) => {
    setMessage(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), NOTIFY_DURATION_MS);
  }, []);

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      {message && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
        >
          {message}
        </div>
      )}
    </NotifyContext.Provider>
  );
}

export function useNotify() {
  return useContext(NotifyContext);
}
