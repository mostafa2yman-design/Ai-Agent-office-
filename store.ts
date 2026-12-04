import { useEffect, useRef, useState } from 'react';

// كل حالة المكتب في مكان واحد: الأوردرات + اللي اتعيّن + حالة الاتصال.
export type OfficeState = { orders: any[]; hired: Record<string, string[]> };

const EMPTY: OfficeState = { orders: [], hired: {} };

// إعدادات Supabase (بتتحدد وقت البناء من env لو موجودة، وإلا القيم دي)
const ENV = (import.meta as any).env || {};
export const SUPABASE_URL: string = ENV.VITE_SUPABASE_URL || 'https://ycrnehsxvvgangkqxiso.supabase.co';
export const SUPABASE_KEY: string = ENV.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inljcm5laHN4dnZnYW5na3F4aXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDMxMTIsImV4cCI6MjExMTkxOTExMn0.yywjBYE_d__7A2EhAWNOIzEVrys23ZSJJzdYIhWOtkY';

const LS = 'agents-office:state.v4';
const CH = 'agents-office-state';
const POLL_MS = 900;

const hasCloud = () => Boolean(SUPABASE_URL && SUPABASE_KEY);
const headers = () => ({ apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' });

export type SyncMeta = { online: boolean; lastSync: number; lastWrite: number };

function readLocal(): OfficeState {
    try { const raw = localStorage.getItem(LS); return raw ? (JSON.parse(raw) as OfficeState) : EMPTY; } catch { return EMPTY; }
}
function writeLocal(s: OfficeState) {
    try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* private mode */ }
}

async function readCloud(): Promise<OfficeState | null> {
    if (!hasCloud()) return null;
    const r = await fetch(`${SUPABASE_URL}/rest/v1/state?id=eq.1&select=data`, { headers: headers(), cache: 'no-store' });
    if (!r.ok) throw new Error('read ' + r.status);
    const rows = await r.json();
    const data = rows?.[0]?.data;
    return data && typeof data === 'object' ? ({ orders: data.orders || [], hired: data.hired || {} } as OfficeState) : EMPTY;
}

async function writeCloud(s: OfficeState) {
    if (!hasCloud()) return false;
    const r = await fetch(`${SUPABASE_URL}/rest/v1/state`, {
        method: 'POST',
        headers: { ...headers(), Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify([{ id: 1, data: s, updated_at: new Date().toISOString() }]),
    });
    return r.ok;
}

// مزامنة: كتابة فورية عند أي تغيير + سحب كل أقل من ثانية + مزامنة محلية بين التابات
export function useOfficeState() {
    const [state, setState] = useState<OfficeState>(() => readLocal());
    const [meta, setMeta] = useState<SyncMeta>({ online: false, lastSync: 0, lastWrite: 0 });
    const ref = useRef(state);
    ref.current = state;
    const busy = useRef(false);

    const set = (next: OfficeState | ((prev: OfficeState) => OfficeState)) => {
        const value = typeof next === 'function' ? (next as (p: OfficeState) => OfficeState)(ref.current) : next;
        setState(value);
        ref.current = value;
        writeLocal(value);
        try { new BroadcastChannel(CH).postMessage(value); } catch { /* unsupported */ }
        setMeta((m) => ({ ...m, lastWrite: Date.now() }));
        void writeCloud(value).then((ok) => setMeta((m) => ({ ...m, online: ok ? true : m.online }))).catch(() => {});
    };

    useEffect(() => {
        let ch: BroadcastChannel | null = null;
        try {
            ch = new BroadcastChannel(CH);
            ch.onmessage = (e) => { if (e.data) { setState(e.data); writeLocal(e.data); } };
        } catch { /* unsupported */ }
        return () => ch?.close();
    }, []);

    useEffect(() => {
        let alive = true;
        const pull = async () => {
            if (busy.current) return;
            busy.current = true;
            try {
                const cloud = await readCloud();
                if (!alive) return;
                if (cloud && JSON.stringify(cloud) !== JSON.stringify(ref.current)) {
                    setState(cloud);
                    ref.current = cloud;
                    writeLocal(cloud);
                }
                setMeta((m) => ({ ...m, online: true, lastSync: Date.now() }));
            } catch {
                if (alive) setMeta((m) => ({ ...m, online: false }));
            } finally {
                busy.current = false;
            }
        };
        void pull();
        const t = window.setInterval(pull, POLL_MS);
        return () => { alive = false; window.clearInterval(t); };
    }, []);

    return [state, set, meta] as const;
}
