// Stand-in for "@instinct/files", the runtime that only exists inside the
// Instinct Files host. The page source is written against that runtime; this
// file gives the same components and hooks a static shape so the very same
// source files can be built and served on a normal web host.
//
// What changes outside the host:
//   - useLiveItems returns nothing, so no task data is shown (the office
//     layout itself comes from data.ts and renders in full).
//   - useLocalState keeps values in this browser's localStorage.
//   - useWakeAgent cannot reach an agent, so the order box explains that.
//   - useFileContext reports a visitor, not the owner.
import React, { createContext, useContext, useState } from 'react';

export function FileRouter({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

const FileContext = createContext<{ isOwnerUser: boolean }>({ isOwnerUser: false });

export function useFileContext() {
  return useContext(FileContext);
}

export function useLiveItems(_collection: string): Array<{ id: string } & Record<string, unknown>> {
  return [];
}

type LocalStateStatus = { ready: boolean; message?: string };

export function useLocalState<T>(key: string, initial: T): [T, (next: T) => void, LocalStateStatus] {
  const storageKey = 'agents-office:' + key;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  const set = (next: T) => {
    setValue(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* private mode: keep the value in memory only */
    }
  };
  return [value, set, { ready: true, message: 'Saved in this browser only (static copy of the page).' }];
}

type WakeState = {
  status: string;
  busy: boolean;
  canRetry: boolean;
  retryAfterMs: number;
  message: string;
  retry: () => Promise<void>;
  wakeAgent: (payload: unknown) => Promise<void>;
};

export function useWakeAgent(): WakeState {
  return {
    status: 'unavailable',
    busy: false,
    canRetry: false,
    retryAfterMs: 0,
    message: 'Orders are off in this static copy: sending one needs the live Instinct page.',
    retry: async () => {},
    wakeAgent: async () => {},
  };
}

export function FileCard({ children }: { children?: React.ReactNode }) {
  return <main className="if-card">{children}</main>;
}

export function Header({ title, fact, intro }: { title?: React.ReactNode; fact?: React.ReactNode; intro?: React.ReactNode }) {
  return (
    <header className="if-head">
      {title ? <h1 className="if-title">{title}</h1> : null}
      {fact ? <p className="if-fact">{fact}</p> : null}
      {intro ? <p className="if-intro">{intro}</p> : null}
    </header>
  );
}

export function Group({ label, heading, children }: { label?: React.ReactNode; heading?: boolean; children?: React.ReactNode }) {
  return (
    <section className="if-group">
      {label ? (heading ? <h2 className="if-label">{label}</h2> : <p className="if-label">{label}</p>) : null}
      {children}
    </section>
  );
}

export function Callout({ title, children }: { title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="if-callout">
      {title ? <p className="if-callout-title">{title}</p> : null}
      <div>{children}</div>
    </div>
  );
}

export function Closing({ children }: { children?: React.ReactNode }) {
  return <footer className="if-closing">{children}</footer>;
}
