import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Closing, FileCard, Group, Header } from '@instinct/files';
import { useOfficeState } from './store';
import { Agent, RoomDef, baseRooms } from './data';

type Hire = { roomId: string; agentId: string; name: string; reason: string; status: 'proposed' | 'approved' };
type SharedReq = { officeId: string; officeName: string; line: string };
type Attach = { name: string; size: number };
type Order = {
    id: string;
    roomId: string;
    text: string;
    at: number;
    files: Attach[];
    status: 'hiring' | 'pending' | 'approved';
    hires: Hire[];
    shared: SharedReq[];
    assign: { name: string; line: string }[];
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

const HIRE_LABEL = { proposed: 'محتاج تعيينك', approved: 'اتعيّن' } as const;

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
    return pick.map((a) => ({ roomId: room.id, agentId: a.id, name: a.name, reason: `الأوردر ده محتاج حد شغال في ${a.handles}`, status: 'proposed' as const }));
}

// لو الأوردر محتاج تخصص من مكتب مشترك، الـCEO بيطلبه من المكتب بدل ما يعيّن جواه
function sharedFor(text: string): SharedReq[] {
    const out: SharedReq[] = [];
    if (/تصميم|لوجو|بوست|ستوري|كارت|هوية|إعلان|موشن|فيديو/.test(text)) out.push({ officeId: 'design', officeName: 'مكتب التصميم', line: 'تصميم الشغل المطلوب وتسليمه للـCEO' });
    if (/محتوى|نصوص|نص|كوبي|سكريبت|كتابة|كابشن/.test(text)) out.push({ officeId: 'content', officeName: 'مكتب المحتوى', line: 'كتابة المحتوى المطلوب وتسليمه للـCEO' });
    return out;
}

function Avatar({ name, accent, size = 34 }: { name: string; accent: string; size?: number }) {
    return <span className="of-av" style={{ width: size, height: size, background: accent, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

function OrderCard({ order, onApproveHire, onApprove }: { order: Order; onApproveHire: (o: Order, h: Hire) => void; onApprove: (o: Order) => void }) {
    const room = byId(order.roomId);
    const pendingHires = order.hires.filter((h) => h.status === 'proposed');
    const label = order.status === 'approved' ? 'معتمد منك' : pendingHires.length ? `محتاج موافقتك على ${pendingHires.length} تعيين` : 'بانتظار اعتمادك';
    return <div className={'of-order-card' + (order.status === 'approved' ? ' is-approved' : '')}>
        <div className="of-order-top">
            <span className="of-sw" style={{ background: room.accent }} />
            <strong>{room.name}</strong>
            <span className="of-order-time">{timeText(order.at)}</span>
            <span className={'of-pill-st ' + (order.status === 'approved' ? 'is-approved' : order.status === 'hiring' ? 'is-hiring' : 'is-pending')}>{label}</span>
        </div>
        <p className="of-order-text">{order.text}</p>
        {order.files.length > 0 && <div className="of-files">{order.files.map((f, i) => <span className="of-file" key={i}><span className="of-file-n">{f.name}</span><span className="of-file-s">{sizeText(f.size)}</span></span>)}</div>}
        <p className="of-order-sub">{room.ceo.name} وزّع الأوردر كده:</p>
        <ul className="of-assign">
            {order.assign.map((a, i) => <li key={'a' + i}><strong>{a.name}</strong><span>{a.line}</span></li>)}
            {order.hires.map((h) => <li key={h.agentId} className={h.status === 'approved' ? 'is-ok' : 'is-wait'}>
                <strong>{h.name}</strong><span>{h.reason}</span>
                {h.status === 'proposed'
                    ? <button type="button" className="of-mini" onClick={() => onApproveHire(order, h)}>اعتمد التعيين</button>
                    : <em className="of-ok">{HIRE_LABEL.approved}</em>}
            </li>)}
            {order.shared.map((s) => <li key={s.officeId} className="is-shared"><strong>{s.officeName}</strong><span>{s.line}</span><em className="of-tag">مكتب مشترك</em></li>)}
        </ul>
        {order.status !== 'approved' && <button type="button" className="of-approve" disabled={pendingHires.length > 0} onClick={() => onApprove(order)}>
            {pendingHires.length > 0 ? 'اعتمد التعيينات الأول' : 'اعتمد الطلب'}
        </button>}
        {order.status === 'approved' && <p className="of-order-sub">اتعتمد. النسخة دي عرض للهيكل — مفيش وكيل بينفّذ فعلاً لسه.</p>}
    </div>;
}

function PersonPanel({ room, agent, orders, hired, onClose, onCreate, onApproveHire, onApprove }:
    { room: RoomDef; agent: Agent; orders: Order[]; hired: string[]; onClose: () => void; onCreate: (text: string, files: Attach[]) => void; onApproveHire: (o: Order, h: Hire) => void; onApprove: (o: Order) => void }) {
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
                {list.map((o) => <OrderCard key={o.id} order={o} onApproveHire={onApproveHire} onApprove={onApprove} />)}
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
    const setOrders = (next: Order[]) => setState({ ...state, orders: next });
    const setHiredMap = (next: Record<string, string[]>) => setState({ ...state, hired: next });
    const [sel, setSel] = useState<{ roomId: string; agentId: string } | null>(null);
    const [roomId, setRoomId] = useState(baseRooms[0].id);

    const room = byId(roomId);
    const hired = hiredMap[room.id] || [];
    const hiredAll = (id: string) => hiredMap[id] || [];
    const pending = orders.filter((o) => o.status !== 'approved');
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
            status: hires.length ? 'hiring' : 'pending', hires, shared, assign,
        };
        setOrders([o, ...orders]);
    };
    const approveHire = (o: Order, h: Hire) => {
        setHiredMap({ ...hiredMap, [h.roomId]: [...(hiredAll(h.roomId)), h.agentId] });
        setOrders(orders.map((x) => {
            if (x.id !== o.id) return x;
            const hires = x.hires.map((k) => (k.agentId === h.agentId ? { ...k, status: 'approved' as const } : k));
            return { ...x, hires, status: hires.every((k) => k.status === 'approved') ? 'pending' as const : x.status };
        }));
    };
    const approveOrder = (o: Order) => setOrders(orders.map((x) => (x.id === o.id ? { ...x, status: 'approved' as const } : x)));

    const people = [{ agent: room.ceo, at: room.ceoAt, isCeo: true }, ...hired.map((id, i) => ({ agent: room.pool.find((a) => a.id === id)!, at: room.slots[i % room.slots.length], isCeo: false }))].filter((p) => p.agent);
    const selected = sel && sel.roomId === room.id ? agentOf(room, sel.agentId) : null;
    const companies = baseRooms, shared = SHARED;

    return <FileCard>
        <div dir="rtl" className="of-root">
            <Header title="مكتب الوكلاء" fact={`${companies.length} شركات · ${shared.length} مكاتب مشتركة · ${pending.length} طلب بانتظار اعتمادك`}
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
                    onCreate={(t, f) => createOrder(room, t, f)} onApproveHire={approveHire} onApprove={approveOrder} />}
            </div>

            <Group label="طلبات بانتظار اعتمادك" heading>
                {pending.length === 0
                    ? <p className="of-sub">مفيش طلبات دلوقتي. اختار روم، دوس على الـCEO، واكتب «عايز مني إيه؟».</p>
                    : <div className="of-orders">{pending.map((o) => <OrderCard key={o.id} order={o} onApproveHire={approveHire} onApprove={approveOrder} />)}</div>}
            </Group>

            <Group label="إزاي الأوردر بيمشي" heading>
                <ul className="of-flow">
                    <li><div className="of-flow-h"><strong>١</strong><span>تدوس على الـCEO وتكتب الأوردر (ومعاه مرفقات لو عايز).</span></div></li>
                    <li><div className="of-flow-h"><strong>٢</strong><span>الـCEO يوزّعه على اللي تحته. لو محتاج تخصص، يعرض «محتاج أعيّن حد شغال في كذا» بسبب الأوردر.</span></div></li>
                    <li><div className="of-flow-h"><strong>٣</strong><span>انت تعتمد التعيين، فالشخص يظهر جوه الروما وياخد مهامه.</span></div></li>
                    <li><div className="of-flow-h"><strong>٤</strong><span>الطلب يفضل «بانتظار اعتمادك» لحد ما تعتمده، وبعدها بس يبقى معتمد.</span></div></li>
                </ul>
                <Callout title="طبقة الخدمات المشتركة">{'مكاتب مشتركة (تصميم، محتوى) لكل الشركات: كل مكتب له COO بيعيّن فريقه، والشركات تطلب منه بدل ما تعيّن نفس التخصص جواها.'}</Callout>
            </Group>

            <Closing>نسخة عرض للهيكل: رومات isometric، CEO لكل مكتب، تعيين عند الحاجة، أوردر ومرفقات واعتماد. مفيش وكيل بينفّذ فعلاً في النسخة دي.</Closing>
        </div>
    </FileCard>;
}
