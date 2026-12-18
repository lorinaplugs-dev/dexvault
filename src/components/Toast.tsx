"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Kind = "success" | "error" | "info";
interface Toast { id: number; kind: Kind; message: string; detail?: string }

const Ctx = createContext<(message: string, kind?: Kind, detail?: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: Kind = "success", detail?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message, detail }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-md ${
              t.kind === "error"
                ? "border-rose-400/40 bg-rose-950/80 text-rose-100"
                : t.kind === "info"
                  ? "border-cyan-400/40 bg-cyan-950/80 text-cyan-50"
                  : "border-emerald-400/40 bg-emerald-950/80 text-emerald-50"
            }`}
          >
            <div className="font-medium">{t.message}</div>
            {t.detail && <div className="mt-0.5 font-mono text-xs opacity-70 break-all">{t.detail}</div>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
