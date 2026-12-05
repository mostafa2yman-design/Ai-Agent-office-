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
const POLL_MS = 420;

// الصف ١ = حالة الواجهة (بتملكها الصفحة). الصف ٢ = الجسر (بيملكه وكيل Instinct).
const BRIDGE_ROW = 2;

const hasCloud = () => Boolean(SUPABASE_URL && SUPABASE_KEY);
const headers = () => ({ apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' });

/* ====================== الجسر (bridge) ======================
   الجسر صف تاني في نفس الجدول. الصفحة بتقراه ومبتكتبهوش غير في ٣ لحظات:
   إنشاء أوردر (plan_request)، اعتماد الخطة (exec_request)، اعتماد الاستلام (closed).
   وكيل Instinct هو اللي بيكتب الخطة والنتيجة والـheartbeat.
   الفصل ده مقصود: الوكيل عمره ما بيكتب حالة الواجهة، فمستحيل يمسح أوردراتك. */

export type PlanMode = 'regenerate' | 'modify' | 'alternative' | 'accumulate';

export type JobStage = 'plan_request' | 'plan_ready' | 'plan_change_request' | 'exec_request' | 'dispatching' | 'executing' | 'result_ready' | 'closed' | 'canceled' | 'error';

export type JobHire = { agentId: string; name: string; role: string; reason: string };
export type JobShared = { officeId: string; officeName: string; line: string };
export type JobPlan = { steps: string[]; hires?: JobHire[]; shared?: JobShared[]; assign?: { name: string; line: string }[]; note?: string };
export type JobResult = { summary: string; points?: string[]; link?: string; linkLabel?: string; pendingApproval?: string[] };

// خطوة متوزّعة على وكيل حقيقي: الجسر بيكتبها بعد اعتماد الخطة، والوكيل بيكتب نتيجتها.
export type JobStepStatus = 'queued' | 'running' | 'done' | 'failed';
export type JobStep = {
    i: number;
    text: string;
    role: string;
    roleLine?: string;
    agentId?: string;
    agentName?: string;
    tools?: string[];
    status: JobStepStatus;
    queuedAt?: number;
    claimedBy?: string;
    startedAt?: number;
    doneAt?: number;
    result?: { summary: string; points?: string[]; link?: string; linkLabel?: string; needsApproval?: string[]; notes?: string };
    error?: string;
};

export type Job = {
    id: string;
    stage: JobStage;
    room?: string;
    roomName?: string;
    ceo?: string;
    ceoRole?: string;
    about?: string;
    text?: string;
    files?: { name: string; size: number }[];
    pool?: { id: string; name: string; role: string; handles: string }[];
    createdAt?: number;
    plan?: JobPlan;
    planAt?: number;
    approvedAt?: number;
    steps?: JobStep[];
    dispatchAt?: number;
    result?: JobResult;
    resultAt?: number;
    trace?: { at: number; text: string }[];
    error?: string;
    closedAt?: number;
    canceledAt?: number;
    confirmedAt?: number;
    changeNotes?: { at: number; note: string }[];
    planMode?: PlanMode;
    updatedAt?: number;
};

export type Bridge = { v?: number; heartbeat?: string; worker?: string; intervalMin?: number; jobs: Record<string, Job> };

export type SyncMeta = { online: boolean; lastSync: number; lastWrite: number; bridge: Bridge | null; bridgeReadAt: number };

function normalizeBridge(data: any): Bridge {
    const jobs = data && typeof data.jobs === 'object' && data.jobs ? data.jobs : {};
    return { ...data, jobs };
}

function readLocal(): OfficeState {
    try { const raw = localStorage.getItem(LS); return raw ? (JSON.parse(raw) as OfficeState) : EMPTY; } catch { return EMPTY; }
}
function writeLocal(s: OfficeState) {
    try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* private mode */ }
}

async function readCloud(): Promise<{ state: OfficeState; bridge: Bridge | null }> {
    if (!hasCloud()) throw new Error('no cloud');
    const r = await fetch(`${SUPABASE_URL}/rest/v1/state?id=in.(1,2)&select=id,data,updated_at`, { headers: headers(), cache: 'no-store' });
    if (!r.ok) throw new Error('read ' + r.status);
    const rows = await r.json();
    const row1 = Array.isArray(rows) ? rows.find((x: any) => Number(x.id) === 1) : null;
    const row2 = Array.isArray(rows) ? rows.find((x: any) => Number(x.id) === BRIDGE_ROW) : null;
    const data = row1?.data;
    const state = data && typeof data === 'object' ? ({ orders: data.orders || [], hired: data.hired || {} } as OfficeState) : EMPTY;
    const bridge = row2 && row2.data && typeof row2.data === 'object' ? normalizeBridge(row2.data) : null;
    return { state, bridge };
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

// كتابة على صف الجسر بقفل تفاؤلي (optimistic lock) عشان كتابة الواجهة وكتابة الوكيل ما يضيعوش بعض.
export async function updateBridge(mutate: (b: Bridge) => Bridge): Promise<boolean> {
    if (!hasCloud()) return false;
    let last: Bridge | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
        let row: any = null;
        try {
            const r = await fetch(`${SUPABASE_URL}/rest/v1/state?id=eq.${BRIDGE_ROW}&select=id,data,updated_at`, { headers: headers(), cache: 'no-store' });
            if (!r.ok) return false;
            const rows = await r.json();
            row = Array.isArray(rows) ? rows[0] : null;
        } catch { return false; }
        const cur = row?.data && typeof row.data === 'object' ? normalizeBridge(row.data) : ({ v: 1, jobs: {} } as Bridge);
        const next = mutate(JSON.parse(JSON.stringify(cur)));
        next.v = 1;
        last = next;
        const now = new Date().toISOString();
        if (!row) {
            try {
                const ins = await fetch(`${SUPABASE_URL}/rest/v1/state`, {
                    method: 'POST',
                    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=representation' },
                    body: JSON.stringify([{ id: BRIDGE_ROW, data: next, updated_at: now }]),
                });
                if (ins.ok) return true;
            } catch { /* retry */ }
            continue;
        }
        try {
            const up = await fetch(`${SUPABASE_URL}/rest/v1/state?id=eq.${BRIDGE_ROW}&updated_at=eq.${encodeURIComponent(row.updated_at)}`, {
                method: 'PATCH',
                headers: { ...headers(), Prefer: 'return=representation' },
                body: JSON.stringify({ data: next, updated_at: now }),
            });
            if (up.ok) {
                const out = await up.json();
                if (Array.isArray(out) && out.length > 0) return true;
            }
        } catch { /* retry */ }
        await new Promise((res) => setTimeout(res, 150 * (attempt + 1)));
    }
    // آخر محاولة: كتابة مباشرة بالقيمة المدمجة من آخر قراءة (أحسن ما يضيع اعتماد المستخدم)
    if (!last) return false;
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/state?id=eq.${BRIDGE_ROW}`, {
            method: 'PATCH',
            headers: headers(),
            body: JSON.stringify({ data: last, updated_at: new Date().toISOString() }),
        });
        return r.ok;
    } catch { return false; }
}

// إرسال أوردر جديد للجسر
export async function sendJob(job: Job): Promise<boolean> {
    return updateBridge((b) => ({ ...b, jobs: { ...b.jobs, [job.id]: { ...(b.jobs[job.id] || {}), ...job, updatedAt: Date.now() } } }));
}

// تعديل أوردر على الجسر (اعتماد خطة / اعتماد استلام / إضافة سطر للتتبع)
export async function patchJob(id: string, patch: (job: Job) => Partial<Job>): Promise<boolean> {
    return updateBridge((b) => {
        const cur = b.jobs[id];
        if (!cur) return b;
        const next: Job = { ...cur, ...patch(cur), id, updatedAt: Date.now() };
        return { ...b, jobs: { ...b.jobs, [id]: next } };
    });
}

// مزامنة: كتابة فورية عند أي تغيير + سحب كل أقل من ثانية + مزامنة محلية بين التابات
export function useOfficeState() {
    const [state, setState] = useState<OfficeState>(() => readLocal());
    const [meta, setMeta] = useState<SyncMeta>({ online: false, lastSync: 0, lastWrite: 0, bridge: null, bridgeReadAt: 0 });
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
                if (cloud.state && JSON.stringify(cloud.state) !== JSON.stringify(ref.current)) {
                    setState(cloud.state);
                    ref.current = cloud.state;
                    writeLocal(cloud.state);
                }
                setMeta((m) => ({ ...m, online: true, lastSync: Date.now(), bridge: cloud.bridge, bridgeReadAt: Date.now() }));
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
