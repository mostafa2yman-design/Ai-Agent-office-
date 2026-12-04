import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Closing, FileCard, Group, Header } from '@instinct/files';
import { useOfficeState } from './store';
import { Agent, RoomDef, baseRooms } from './data';

type Hire = { roomId: string; agentId: string; name: string; role: string; bio: string; reason: string };
type SharedReq = { officeId: string; officeName: string; line: string };
type Attach = { name: string; size: number };
type Order = {
    id: string;
    roomId: string;
    text: string;
    at: number;
    files: Attach[];
    status: 'plan' | 'running' | 'review' | 'closed';
    plan: string[];
    hires: Hire[];
    shared: SharedReq[];
    assign: { name: string; line: string }[];
    startedAt?: number;
    closedAt?: number;
    result?: string;
};

const RUN_MS = 12000;
const STATE_LABEL: Record<Order['status'], string> = {
    plan: 'خطة بانتظار اعتمادك',
    running: 'قيد التنفيذ',
    review: 'التنفيذ جاهز — محتاج اعتماد استلامك',
    closed: 'مقبول ومقفول',
};

const SHARED: RoomDef[] = [
    {
        id: 'design', name: 'مكتب التصميم', desc: 'خدمة مشتركة لكل الشركات', accent: '#7a5c2e', image: './rooms/design.jpg', shared: true,
        about: 'مكتب خدمة مشتركة: التصميم الجرافيكي لكل الشركات — سوشيال وبرنت وموشن. الـCOO بياخد الطلب من أي CEO ويعيّن اللي ناقص جواه.',
        ceoAt: { x: 0.34, y: 0.34 },
        slots: [{ x: 0.58, y: 0.38 }, { x: 0.44, y: 0.58 }, { x: 0.72, y: 0.55 }, { x: 0.24, y: 0.56 }],
        ceo: { id: 'design-coo', name: 'COO التصميم', role: 'الـCOO. بياخد طلبات التصميم من كل الشركات ويعيّن اللي ناقص', handles: 'إدارة مكتب التصميم وتوزيع الطلبات', past: [{ title: 'سلّم ٤ طلبات تصميم', date: 'أمس' }, { title: 'عيّن مصمم سوشيال', date: 'قبل يومين' }], now: { title: 'مستني طلبات جديدة', status: 'جاهز' } },
        pool: [
            { id: 'design-social', name: 'مصمم سوشيال', role: 'بوستات وستوريز وإعلانات', handles: 'تصميم السوشيال', keys: ['سوشيال', 'بوست', 'ستوري', 'إعلان', 'انستجرام', 'فيس'], past: [{ title: 'صمّم ٦ بوستات', date: 'أمس' }, { title: 'جهّز ستوري عرض', date: 'قبل يومين' }], now: { title: 'بيصمم بوستات الأسبوع', status: 'شغال' } },
            { id: 'design-print', name: 'مصمم برنت', role: 'كروت وبروشورات وملفات طباعة', handles: 'تصميم المطبوعات', keys: ['برنت', 'طباعة', 'كارت', 'كروت', 'بروشور', 'لوجو', 'هوية'], past: [{ title: 'صمّم كارت لعميل', date: 'قبل ٣ أيام' }, { title: 'جهّز ملف طباعة', date: 'أمس' }], now: { title: 'بيراجع مقاسات ملف', status: 'شغال' } },
            { id: 'design-motion', name: 'موشن جرافيك', role: 'فيديوهات قصيرة ومونتاج', handles: 'الموشن والمونتاج', keys: ['موشن', 'فيديو', 'ريل', 'مونتاج', 'أنيميشن'], past: [{ title: 'عمل ريل ٢٠ ثانية', date: 'أمس' }, { title: 'مونتاج فيديو عرض', date: 'قبل ٤ أيام' }], now: { title: 'فاضي', status: 'جاهز' } },
        ],
    },
    {
        id: 'content', name: 'مكتب المحتوى', desc: 'خدمة مشتركة لكل الشركات', accent: '#3b4a6b', image: './rooms/content.jpg', shared: true,
        about: 'مكتب خدمة مشتركة: كتابة المحتوى لكل الشركات — كوبي، سوشيال، وسكريبتات. الـCOO بياخد الطلب ويعيّن اللي ناقص جواه.',
        ceoAt: { x: 0.36, y: 0.36 },
        slots: [{ x: 0.60, y: 0.40 }, { x: 0.46, y: 0.58 }, { x: 0.74, y: 0.54 }, { x: 0.26, y: 0.56 }],
        ceo: { id: 'content-coo', name: 'COO المحتوى', role: 'الـCOO. بياخد طلبات الكتابة من كل الشركات ويعيّن اللي ناقص', handles: 'إدارة مكتب المحتوى وتوزيع الطلبات', past: [{ title: 'سلّم تقويم محتوى لبراند', date: 'أمس' }, { title: 'عيّن كوبي رايتر', date: 'قبل ٣ أيام' }], now: { title: 'مستني طلبات جديدة', status: 'جاهز' } },
        pool: [
            { id: 'content-copy', name: 'كوبي رايتر', role: 'نصوص إعلانات وصفحات', handles: 'كتابة النصوص الإعلانية', keys: ['نص', 'نصوص', 'كوبي', 'إعلان', 'صفحة', 'كابشن'], past: [{ title: 'كتب نصوص ٣ إعلانات', date: 'أمس' }, { title: 'كتب صفحة هبوط', date: 'قبل ٤ أيام' }], now: { title: 'بيكتب نص إعلان', status: 'شغال' } },
            { id: 'content-social', name: 'سوشيال ميديا', role: 'تقويم وبوستات ومتابعة', handles: 'إدارة السوشيال والمحتوى', keys: ['سوشيال', 'بوست', 'تقويم', 'محتوى', 'متابعة'], past: [{ title: 'جهّز تقويم ديسمبر', date: 'أمس' }, { title: 'كتب ٨ بوستات', date: 'قبل يومين' }], now: { title: 'بيكتب بوستات الأسبوع', status: 'شغال' } },
            { id: 'content-script', name: 'سكريبت ومونتاج', role: 'سكريبتات الفيديو والمونتاج', handles: 'سكريبتات الفيديو', keys: ['سكريبت', 'فيديو', 'ريل', 'مونتاج'], past: [{ title: 'كتب سكريبت ريل', date: 'قبل يومين' }, { title: 'راجع مونتاج', date: 'أمس' }], now: { title: 'فاضي', status: 'جاهز' } },
        ],
    },
];

const ALL = [...baseRooms, ...SHARED];
const byId = (id: string) => ALL.find((r) => r.id === id)!;
const agentOf = (room: RoomDef, id: string): Agent | null => (room.ceo.id === id ? room.ceo : room.pool.find((a) => a.id === id) || null);


function sizeText(b: number) {
    if (b < 1024) return b + ' بايت';
    if (b < 1024 * 1024) return Math.round(b / 1024) + ' كيلو';
    return (b / (1024 * 1024)).toFixed(1) + ' ميجا';
}
function timeText(ms: number) {
    const d = new Date(ms);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}`;
}
function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
}

// الـCEO بيختار مين محتاج يعيّنه حسب كلام الأوردر
function proposeHires(room: RoomDef, text: string, hired: string[]): Hire[] {
    const free = room.pool.filter((a) => !hired.includes(a.id));
    const hit = free.filter((a) => (a.keys || []).some((k) => text.includes(k)));
    const pick = hit.length ? hit : free.slice(0, 2);
    return pick.map((a) => ({
        roomId: room.id, agentId: a.id, name: a.name, role: a.role,
        bio: `${a.handles}${a.past && a.past[0] ? ' · آخر شغل: ' + a.past[0].title : ''}`,
        reason: `الأوردر ده محتاج حد شغال في ${a.handles}`,
    }));
}

// لو الأوردر محتاج تخصص من مكتب مشترك، الـCEO بيطلبه من المكتب بدل ما يعيّن جواه
function sharedFor(text: string): SharedReq[] {
    const out: SharedReq[] = [];
    if (/تصميم|لوجو|بوست|ستوري|كارت|هوية|إعلان|موشن|فيديو/.test(text)) out.push({ officeId: 'design', officeName: 'مكتب التصميم', line: 'تصميم الشغل المطلوب وتسليمه للـCEO' });
    if (/محتوى|نصوص|نص|كوبي|سكريبت|كتابة|كابشن/.test(text)) out.push({ officeId: 'content', officeName: 'مكتب المحتوى', line: 'كتابة المحتوى المطلوب وتسليمه للـCEO' });
    return out;
}

function buildPlan(room: RoomDef, hires: Hire[], shared: SharedReq[], assign: { name: string; line: string }[]): string[] {
    const steps = [`${room.ceo.name} يراجع الطلب ويحدّد اللي محتاجه بالظبط`];
    if (hires.length) steps.push(`تعيين ${hires.map((h) => h.name).join('، ')} قبل التنفيذ`);
    if (shared.length) steps.push(`${shared.map((sh) => sh.officeName).join(' و ')} ينفّذ الجزء بتاعه ويسلّمه للـCEO`);
    if (assign.length) steps.push(`توزيع الشغل على ${assign.map((a) => a.name).join('، ')}`);
    steps.push('مراجعة النتيجة والتأكد إنها مطابقة للطلب');
    steps.push('تسليمك النتيجة عشان تعتمد الاستلام');
    return steps;
}

function buildResult(order: Order, room: RoomDef): string {
    const names = [...order.assign.map((a) => a.name), ...order.hires.map((h) => h.name)];
    const short = order.text.length > 90 ? order.text.slice(0, 90) + '…' : order.text;
    return `${room.ceo.name} سلّم: «${short}» — اتنفّذ${names.length ? ' بواسطة ' + names.join('، ') : ''}${order.files.length ? '، و' + order.files.length + ' مرفق اتراجع' : ''}. النتيجة جاهزة لاعتماد استلامك.`;
}

function Avatar({ name, accent, size = 34 }: { name: string; accent: string; size?: number }) {
    return <span className="of-av" style={{ width: size, height: size, background: accent, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

function OrderCard({ order, onApprovePlan, onApproveDelivery }: { order: Order; onApprovePlan: (o: Order) => void; onApproveDelivery: (o: Order) => void }) {
    const room = byId(order.roomId);
    const st = order.status;
    return <div className={'of-order-card is-' + st}>
        <div className="of-order-top">
            <span className="of-sw" style={{ background: room.accent }} />
            <strong>{room.name}</strong>
            <span className="of-order-time">{timeText(order.at)}</span>
            <span className={'of-pill-st is-' + st}>{STATE_LABEL[st]}</span>
        </div>
        <p className="of-order-text">{order.text}</p>
        {order.files.length > 0 && <div className="of-files">{order.files.map((f, i) => <span className="of-file" key={i}><span className="of-file-n">{f.name}</span><span className="of-file-s">{sizeText(f.size)}</span></span>)}</div>}

        <h5 className="of-h5">خطوات التنفيذ</h5>
        <ol className="of-plan">{order.plan.map((step, i) => <li key={i}>{step}</li>)}</ol>

        {order.hires.length > 0 && <>
            <h5 className="of-h5">التعيينات المطلوبة ({order.hires.length})</h5>
            <ul className="of-hires">
                {order.hires.map((h) => <li key={h.agentId}>
                    <strong>{h.name}</strong>
                    <span className="of-hire-role">{h.role}</span>
                    <span className="of-bio">{h.bio}</span>
                </li>)}
            </ul>
        </>}
        {order.shared.length > 0 && <ul className="of-assign">
            {order.shared.map((sh) => <li key={sh.officeId} className="is-shared"><strong>{sh.officeName}</strong><span>{sh.line}</span><em className="of-tag">مكتب مشترك</em></li>)}
        </ul>}

        {st === 'plan' && <div className="of-act">
            <button type="button" className="of-approve" onClick={() => onApprovePlan(order)}>اعتمد الخطة وابدأ التنفيذ</button>
            <span className="of-sub">بالاعتماد ده بيتعيّن الموظفون المطلوبين ويبدأ التنفيذ. اعتماد الاستلام حاجة تانية خالص.</span>
        </div>}

        {st === 'running' && <div className="of-act">
            <span className="of-running"><span className="of-spin" />الـCEO والفريق بينفّذوا الخطة… هيعرضوا النتيجة عليك لما تخلص.</span>
        </div>}

        {st === 'review' && <div className="of-act">
            <h5 className="of-h5">النتيجة</h5>
            <p className="of-result">{order.result}</p>
            <button type="button" className="of-approve is-dark" onClick={() => onApproveDelivery(order)}>اعتمد الاستلام واقفل الأوردر</button>
        </div>}

        {st === 'closed' && <div className="of-act">
            <h5 className="of-h5">النتيجة المسلّمة</h5>
            <p className="of-result">{order.result}</p>
            <p className="of-sub">مقبول ومقفول{order.closedAt ? ' · ' + timeText(order.closedAt) : ''}. مفيش حاجة مفتوحة على الأوردر ده.</p>
        </div>}
    </div>;
}

function PersonPanel({ room, agent, orders, hired, onClose, onCreate, onApprovePlan, onApproveDelivery }:
    { room: RoomDef; agent: Agent; orders: Order[]; hired: string[]; onClose: () => void; onCreate: (text: string, files: Attach[]) => void; onApprovePlan: (o: Order) => void; onApproveDelivery: (o: Order) => void }) {
    const isCeo = agent.id === room.ceo.id;
    const [text, setText] = useState('');
    const [files, setFiles] = useState<Attach[]>([]);
    const fileRef = useRef<HTMLInputElement>(null);
    const mine = orders.filter((o) => o.roomId === room.id);
    const incoming = orders.filter((o) => o.shared.some((s) => s.officeId === room.id));
    const list = room.shared ? incoming : mine;
    const send = () => { const t = text.trim(); if (!t) return; onCreate(t, files); setText(''); setFiles([]); if (fileRef.current) fileRef.current.value = ''; };
    const addFiles = (fl: FileList | null) => {
        if (!fl) return;
        const next = Array.from(fl).map((f) => ({ name: f.name, size: f.size }));
        setFiles((v) => [...v, ...next].slice(0, 6));
    };

    return <div className="of-panel" role="dialog" aria-label={agent.name}>
        <div className="of-panel-h">
            <Avatar name={agent.name} accent={room.accent} size={42} />
            <div>
                <strong>{agent.name}</strong>
                <span>{agent.role}</span>
            </div>
            <button type="button" className="of-x" aria-label="إغلاق" onClick={onClose}>×</button>
        </div>
        <p className="of-about">{room.about}</p>

        {isCeo ? <>
            <h4 className="of-h of-ask">عايز مني إيه؟</h4>
            <textarea className="of-input of-ta" rows={3} maxLength={1500} value={text} placeholder="اكتب الطلب اللي عايزه من المكتب ده" onChange={(e) => setText(e.target.value)} />
            <div className="of-attach-row">
                <button type="button" className="of-chip of-chip-sm" onClick={() => fileRef.current?.click()}>أضف مرفقات</button>
                <input ref={fileRef} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
                <span className="of-sub of-attach-hint">صور أو ملفات أو ZIP</span>
            </div>
            {files.length > 0 && <div className="of-files">{files.map((f, i) => <span className="of-file" key={i}>
                <span className="of-file-n">{f.name}</span><span className="of-file-s">{sizeText(f.size)}</span>
                <button type="button" className="of-file-x" aria-label={'امسح ' + f.name} onClick={() => setFiles(files.filter((_, k) => k !== i))}>×</button>
            </span>)}</div>}
            <button type="button" className="of-add" disabled={!text.trim()} onClick={send}>ابعت الأوردر للـCEO</button>
            <p className="of-sub">الـCEO بيقسّمه على اللي تحته، ولو الطلب محتاج تخصص بيطلب تعيينه، والطلب بيفضل «بانتظار اعتمادك» لحد ما تعتمده.</p>
            {list.length > 0 && <>
                <h4 className="of-h">{room.shared ? 'طلبات جاية من الشركات' : 'طلبات المكتب'} ({list.length})</h4>
                {list.map((o) => <OrderCard key={o.id} order={o} onApprovePlan={onApprovePlan} onApproveDelivery={onApproveDelivery} />)}
            </>}
            <h4 className="of-h">{room.shared ? 'فريقه' : 'اللي اتعيّن جواه'} ({hired.length})</h4>
            {hired.length === 0
                ? <p className="of-sub">لسه فاضي — مفيش حد متعيّن غير الـCEO. أول أوردر محتاج تخصص هو اللي هيطلب التعيين.</p>
                : <ul className="of-team">{room.pool.filter((a) => hired.includes(a.id)).map((a) => <li key={a.id}><strong>{a.name}</strong><span>{a.handles}</span></li>)}</ul>}
        </> : <>
            <h4 className="of-h">شغله السابق</h4>
            <ul className="of-past">{(agent.past || []).map((p, i) => <li key={i}><span>{p.date}</span><strong>{p.title}</strong></li>)}</ul>
            <h4 className="of-h">شغال عليه دلوقتي</h4>
            <p className="of-now"><span className="of-st of-st-doing">{agent.now?.status || 'جاهز'}</span>{agent.now?.title || 'مفيش شغل مفتوح'}</p>
        </>}
    </div>;
}

export function App() {
    const [state, setState, sync] = useOfficeState();
    const [, setBeat] = useState(0);
    useEffect(() => { const t = setInterval(() => setBeat((v) => v + 1), 1000); return () => clearInterval(t); }, []);
    const orders = state.orders as Order[];
    const hiredMap = state.hired as Record<string, string[]>;
    const setOrders = (next: Order[]) => setState((prev: any) => ({ ...prev, orders: next }));
    const [sel, setSel] = useState<{ roomId: string; agentId: string } | null>(null);
    const [roomId, setRoomId] = useState(baseRooms[0].id);

    const room = byId(roomId);
    const hired = hiredMap[room.id] || [];
    const hiredAll = (id: string) => hiredMap[id] || [];
    const planN = orders.filter((o) => o.status === 'plan').length;
    const reviewN = orders.filter((o) => o.status === 'review').length;
    const awaiting = planN + reviewN;
    const pending = orders.filter((o) => o.status !== 'closed');
    const closed = orders.filter((o) => o.status === 'closed');
    const pendingByRoom = useMemo(() => pending.reduce((m, o) => {
        const ids = [o.roomId, ...o.shared.map((s) => s.officeId)];
        ids.forEach((id) => { m[id] = (m[id] || 0) + 1; });
        return m;
    }, {} as Record<string, number>), [orders]);

    const createOrder = (r: RoomDef, text: string, files: Attach[]) => {
        const already = hiredAll(r.id);
        const hires = r.shared ? [] : proposeHires(r, text, already);
        const shared = sharedFor(text);
        const assign = r.pool.filter((a) => already.includes(a.id)).slice(0, 3).map((a) => ({ name: a.name, line: a.handles }));
        const o: Order = {
            id: 'o-' + Date.now().toString(36), roomId: r.id, text, at: Date.now(), files,
            status: 'plan', plan: buildPlan(r, hires, shared, assign), hires, shared, assign,
        };
        setState((prev: any) => ({ ...prev, orders: [o, ...prev.orders] }));
    };
    // اعتماد الخطة: بيعيّن الموظفين ويحوّل الأوردر لـ«قيد التنفيذ» في نفس التحديث
    const approvePlan = (o: Order) => {
        const fresh = o.hires.map((h) => h.agentId);
        setState((prev: any) => {
            const have: string[] = prev.hired?.[o.roomId] || [];
            const nextHired = [...have, ...fresh.filter((id) => !have.includes(id))];
            return {
                ...prev,
                hired: { ...prev.hired, [o.roomId]: nextHired },
                orders: prev.orders.map((x: Order) => (x.id === o.id && x.status === 'plan' ? { ...x, status: 'running' as const, startedAt: Date.now() } : x)),
            };
        });
    };
    const approveDelivery = (o: Order) => setState((prev: any) => ({ ...prev, orders: prev.orders.map((x: Order) => (x.id === o.id && x.status === 'review' ? { ...x, status: 'closed' as const, closedAt: Date.now() } : x)) }));

    useEffect(() => {
        const t = setInterval(() => {
            const now = Date.now();
            const due = orders.some((o) => o.status === 'running' && o.startedAt && now - o.startedAt > RUN_MS);
            if (!due) return;
            setState((prev: any) => ({ ...prev, orders: prev.orders.map((o: Order) => (o.status === 'running' && o.startedAt && now - o.startedAt > RUN_MS
                ? { ...o, status: 'review' as const, result: buildResult(o, byId(o.roomId)) }
                : o)) }));
        }, 2000);
        return () => clearInterval(t);
    }, [orders]);

    const people = [{ agent: room.ceo, at: room.ceoAt, isCeo: true }, ...hired.map((id, i) => ({ agent: room.pool.find((a) => a.id === id)!, at: room.slots[i % room.slots.length], isCeo: false }))].filter((p) => p.agent);
    const selected = sel && sel.roomId === room.id ? agentOf(room, sel.agentId) : null;
    const companies = baseRooms, shared = SHARED;

    return <FileCard>
        <div dir="rtl" className="of-root">
            <Header title="مكتب الوكلاء" fact={`${companies.length} شركات · ${shared.length} مكاتب مشتركة · ${awaiting} مستني اعتمادك (${planN} خطة · ${reviewN} استلام)`}
                intro="كل business له روم لوحده بشكل isometric، جواه الـCEO بس في الأول. تدوس على الـCEO، تكتب «عايز مني إيه؟» وتبعت الأوردر، وهو يوزّعه ولو محتاج تخصص بيطلب تعيينه — ومفيش حاجة بتتعتمد غير لما تعتمدها." />

            <div className={'of-sync' + (sync.online ? ' is-on' : '')}>
                <span className="of-sync-dot" />
                {sync.online
                    ? 'متصل · ' + (sync.lastSync ? `آخر تحديث قبل ${Math.max(0, Math.round((Date.now() - sync.lastSync) / 1000))} ثانية` : 'بيتزامن...')
                    : 'مش متصل بالسيرفر — بيحفظ على الجهاز ويرفع أول ما يرجع'}
            </div>
            <div className="of-tabs">
                <div className="of-tab-group"><span className="of-tab-l">الشركات</span>
                    {companies.map((r) => <button type="button" key={r.id} className={'of-chip' + (room.id === r.id ? ' is-on' : '')} onClick={() => { setRoomId(r.id); setSel(null); }}>
                        <span className="of-sw" style={{ background: r.accent }} />{r.name}{pendingByRoom[r.id] ? <span className="of-chip-n">{pendingByRoom[r.id]}</span> : null}
                    </button>)}
                </div>
                <div className="of-tab-group"><span className="of-tab-l">مكاتب مشتركة</span>
                    {shared.map((r) => <button type="button" key={r.id} className={'of-chip is-shared' + (room.id === r.id ? ' is-on' : '')} onClick={() => { setRoomId(r.id); setSel(null); }}>
                        <span className="of-sw" style={{ background: r.accent }} />{r.name}{pendingByRoom[r.id] ? <span className="of-chip-n">{pendingByRoom[r.id]}</span> : null}
                    </button>)}
                </div>
            </div>

            <div className={'of-room' + (room.shared ? ' is-shared' : '')} style={{ ['--room' as any]: room.accent }}>
                <img className="of-room-img" src={room.image} alt={room.name} draggable={false} />
                <div className="of-room-tag"><span className="of-sw" style={{ background: room.accent }} />{room.name}<em>{room.desc}</em></div>
                {people.map((p) => <button type="button" key={p.agent.id}
                    className={'of-hot' + (p.isCeo ? ' is-ceo' : '') + (sel?.agentId === p.agent.id ? ' is-sel' : '')}
                    style={{ left: (p.at.x * 100) + '%', top: (p.at.y * 100) + '%' }}
                    onClick={() => setSel({ roomId: room.id, agentId: p.agent.id })}>
                    <span className="of-hot-dot" style={{ background: room.accent }}>{initials(p.agent.name)}</span>
                    <span className="of-hot-name">{p.isCeo ? 'CEO · ' : ''}{p.agent.name}</span>
                </button>)}
                {hired.length === 0 && <div className="of-empty">الروم فيها الـCEO بس. ابدأ بأوردر وهو هيطلب تعيين اللي ناقص.</div>}
                {selected && <PersonPanel room={room} agent={selected} orders={orders} hired={hired} onClose={() => setSel(null)}
                    onCreate={(t, f) => createOrder(room, t, f)} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} />}
            </div>

            <Group label={`أوردرات مفتوحة${awaiting ? ` · ${awaiting} مستني اعتمادك` : ''}`} heading>
                {pending.length === 0
                    ? <p className="of-sub">مفيش أوردرات مفتوحة. اختار روم، دوس على الـCEO، واكتب «عايز مني إيه؟».</p>
                    : <div className="of-orders">{[...pending].sort((a, b) => (a.status === 'running' ? 1 : 0) - (b.status === 'running' ? 1 : 0) || b.at - a.at).map((o) => <OrderCard key={o.id} order={o} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} />)}</div>}
            </Group>

            {closed.length > 0 && <Group label={`أوردرات مقفولة · ${closed.length}`}>
                <div className="of-orders">{[...closed].sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).map((o) => <OrderCard key={o.id} order={o} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} />)}</div>
            </Group>}

            <Group label="إزاي الأوردر بيمشي" heading>
                <ul className="of-flow">
                    <li><div className="of-flow-h"><strong>١</strong><span>تدوس على الـCEO وتكتب الأوردر (ومعاه مرفقات لو عايز).</span></div></li>
                    <li><div className="of-flow-h"><strong>٢</strong><span>الـCEO يرد بخطة مكتوبة: «التعيينات المطلوبة» بالأسماء والمسميات، و«خطوات التنفيذ».</span></div></li>
                    <li><div className="of-flow-h"><strong>٣</strong><span>انت تعتمد الخطة → الموظفين الجدد يتعيّنوا ويظهروا جوه الروم، والتنفيذ يبدأ.</span></div></li>
                    <li><div className="of-flow-h"><strong>٤</strong><span>لما التنفيذ يخلص يعرض عليك النتيجة → انت تعتمد الاستلام → الأوردر يتقفل.</span></div></li>
                </ul>
                <Callout title="طبقة الخدمات المشتركة">{'مكاتب مشتركة (تصميم، محتوى) لكل الشركات: كل مكتب له COO بيعيّن فريقه، والشركات تطلب منه بدل ما تعيّن نفس التخصص جواها.'}</Callout>
            </Group>

            <Closing>نسخة عرض للهيكل: رومات isometric، CEO لكل مكتب، تعيين عند الحاجة، أوردر ومرفقات واعتماد. مفيش وكيل بينفّذ فعلاً في النسخة دي.</Closing>
        </div>
    </FileCard>;
}
