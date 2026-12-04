import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Closing, FileCard, Group, Header } from '@instinct/files';
import { useOfficeState, sendJob, patchJob, Job, JobStage, PlanMode } from './store';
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
    status: 'plan' | 'running' | 'review' | 'closed' | 'canceled';
    plan: string[];
    hires: Hire[];
    shared: SharedReq[];
    assign: { name: string; line: string }[];
    startedAt?: number;
    closedAt?: number;
    result?: string;
    real?: boolean;
    bridgeError?: string;
    confirmed?: boolean;
    canceledAt?: number;
};
type View = Order & { job?: Job; stage?: JobStage; planReal: boolean; resultReal: boolean; trace: { at: number; text: string }[]; resultLink?: string; resultLinkLabel?: string; resultPoints: string[]; planNote?: string };

const STATE_LABEL: Record<Order['status'], string> = {
    plan: 'خطة بانتظار اعتمادك',
    running: 'قيد التنفيذ',
    review: 'التنفيذ جاهز — محتاج اعتماد استلامك',
    closed: 'مقبول ومقفول',
    canceled: 'ملغي',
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
function agoText(ms: number) {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return `قبل ${s} ثانية`;
    const m = Math.round(s / 60);
    if (m < 60) return `قبل ${m} دقيقة`;
    const h = Math.round(m / 60);
    return `قبل ${h} ساعة`;
}
function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
}

// دمج الأوردر (اللي كتبته) مع شغل الجسر (اللي كتبه Instinct) في حاجة واحدة للعرض
function mergeOrder(o: Order, job?: Job): View {
    const stage = job?.stage;
    const steps = job?.plan?.steps?.length ? job.plan.steps : (o.plan || []);
    const hires: Hire[] = job?.plan?.hires?.length
        ? job.plan.hires.map((h) => ({ roomId: o.roomId, agentId: h.agentId, name: h.name, role: h.role, bio: h.reason, reason: h.reason }))
        : (o.hires || []);
    const shared = job?.plan?.shared?.length ? job.plan.shared : (o.shared || []);
    const assign = job?.plan?.assign?.length ? job.plan.assign : (o.assign || []);
    let status: Order['status'] = o.status;
    if (o.status === 'closed') status = 'closed';
    else if (o.status === 'canceled' || stage === 'canceled') status = 'canceled';
    else if (stage === 'result_ready') status = 'review';
    else if (o.status === 'running' || stage === 'exec_request' || stage === 'executing') status = 'running';
    const result = job?.result?.summary ? job.result.summary : o.result;
    return {
        ...o, status, plan: steps, hires, shared, assign, result,
        confirmed: o.confirmed !== false,
        job, stage,
        planReal: Boolean(job?.plan?.steps?.length),
        resultReal: Boolean(job?.result?.summary),
        trace: job?.trace || [],
        resultPoints: job?.result?.points || [],
        resultLink: job?.result?.link,
        resultLinkLabel: job?.result?.linkLabel,
        planNote: job?.plan?.note,
    };
}

function stateLabel(v: View) {
    if (v.status === 'closed') return 'مقبول ومقفول';
    if (v.status === 'canceled') return 'ملغي';
    if (v.stage === 'error') return 'الجسر وقف — محتاج تدخل';
    if (v.stage === 'result_ready') return 'النتيجة جاهزة — اعتمد الاستلام';
    if (v.status === 'review') return 'النتيجة جاهزة — اعتمد الاستلام';
    if (v.status === 'running') return v.stage === 'executing' ? 'قيد التنفيذ على الجسر' : 'اعتمدت — مستني الجسر يبدأ';
    if (v.planReal) return 'خطة Instinct جاهزة — اعتمدها';
    return 'بانتظار خطة Instinct';
}

function Avatar({ name, accent, size = 34 }: { name: string; accent: string; size?: number }) {
    return <span className="of-av" style={{ width: size, height: size, background: accent, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

const PLAN_MODE: Record<PlanMode, { label: string; hint: string; cls: string; icon: string; needsNote?: boolean }> = {
    regenerate: { label: 'أعد التفكير', hint: 'خطة جديدة من الصفر لنفس الطلب — محاولة مختلفة', cls: 'is-regen', icon: '↻' },
    modify: { label: 'غيّر الخطة', hint: 'اكتب اللي عايز تغيّره وأنا أعدّل الخطة', cls: 'is-mod', icon: '✎', needsNote: true },
    alternative: { label: 'خطة بديلة', hint: 'طريق تاني خالص لنفس الهدف — مش تعديل', cls: 'is-alt', icon: '⇄' },
    accumulate: { label: 'ضيف تعديلات وأعد التفكير', hint: 'راكم أكتر من ملاحظة وأنا أعيد التفكير فيها كلها', cls: 'is-acc', icon: '＋', needsNote: true },
};

function OrderCard({ view, bridgeNote, onApprovePlan, onApproveDelivery, onToReal, onConfirm, onCancel, onChangePlan }: {
    view: View; bridgeNote: string;
    onApprovePlan: (o: Order) => void; onApproveDelivery: (o: Order) => void; onToReal: (o: Order) => void;
    onConfirm: (o: Order) => void; onCancel: (o: Order) => void; onChangePlan: (o: Order, req: { mode: PlanMode; note?: string }) => void;
}) {
    const [askCancel, setAskCancel] = useState(false);
    const [noteMode, setNoteMode] = useState<PlanMode | null>(null);
    const [ask, setAsk] = useState<{ mode: PlanMode; note?: string } | null>(null);
    const [note, setNote] = useState('');
    const order = view;
    const room = byId(order.roomId);
    const st = view.status;
    const isReal = Boolean(view.job) || Boolean(order.real);
    const hasPlan = view.plan.length > 0;
    const prevNotes = (view.job?.changeNotes || []).map((n) => n.note);
    return <div className={'of-order-card is-' + st}>
        <div className="of-order-top">
            <span className="of-sw" style={{ background: room.accent }} />
            <strong>{room.name}</strong>
            <span className="of-order-time">{timeText(order.at)}</span>
            <span className={'of-pill-st is-' + st}>{stateLabel(view)}</span>
        </div>
        <div className="of-badges">
            {isReal
                ? <span className="of-badge is-real">تنفيذ حقيقي · Instinct</span>
                : <span className="of-badge is-sim">محاكاة قديمة — مفيش وكيل حقيقي ورا الأوردر ده</span>}
            {view.job && <span className="of-badge">{bridgeStageText(view.job.stage)}</span>}
            {view.job?.stage === 'plan_change_request' && <span className="of-badge is-wait">مطلوب من Instinct: {PLAN_MODE[view.job.planMode || 'modify'].label}</span>}
        </div>
        <p className="of-order-text">{order.text}</p>
        {order.files.length > 0 && <div className="of-files">{order.files.map((f, i) => <span className="of-file" key={i}><span className="of-file-n">{f.name}</span><span className="of-file-s">{sizeText(f.size)}</span></span>)}</div>}
        {order.bridgeError && <p className="of-err">{order.bridgeError}</p>}

        {st !== 'closed' && st !== 'canceled' && <div className="of-ctl">
            {!order.confirmed
                ? <button type="button" className="of-ctl-btn is-primary" onClick={() => onConfirm(view)}>أكد إن الطلب ده هو اللي قصدته</button>
                : <span className="of-ctl-ok">الطلب متأكد ✓</span>}
            {!askCancel
                ? <button type="button" className="of-ctl-btn is-danger" onClick={() => setAskCancel(true)}>إلغاء الأوردر</button>
                : <span className="of-ctl-ask">متأكد إنك عايز تلغي؟
                    <button type="button" className="of-ctl-btn is-danger" onClick={() => { setAskCancel(false); onCancel(view); }}>أيوه الغيه</button>
                    <button type="button" className="of-ctl-btn" onClick={() => setAskCancel(false)}>رجوع</button>
                </span>}
        </div>}
        {st === 'plan' && <div className="of-planops">
            <span className="of-planops-l">الخطة</span>
            {(Object.keys(PLAN_MODE) as PlanMode[]).map((m) => (
                <button type="button" key={m} title={PLAN_MODE[m].hint}
                    className={'of-ctl-btn of-planop ' + PLAN_MODE[m].cls}
                    onClick={() => { setAsk(null); if (PLAN_MODE[m].needsNote) { setNoteMode(m); } else if (hasPlan) { setAsk({ mode: m }); } else { onChangePlan(view, { mode: m }); } }}>
                    <span aria-hidden="true">{PLAN_MODE[m].icon}</span> {PLAN_MODE[m].label}
                </button>
            ))}
        </div>}
        {noteMode && st === 'plan' && <div className="of-changebox">
            <span className="of-changehint">{PLAN_MODE[noteMode].hint}</span>
            {noteMode === 'accumulate' && prevNotes.length > 0 && <ul className="of-notes">
                {prevNotes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>}
            <textarea className="of-input of-ta" rows={2} value={note} maxLength={400} placeholder={noteMode === 'accumulate' ? 'ضيف ملاحظة جديدة — القديمة بتتحفظ وتتحسب معاها' : 'اكتب اللي عايز تغيّره في الخطة (مثال: خطوات أقل، أو مش عايز تعيين حد)'} onChange={(e) => setNote(e.target.value)} />
            <div className="of-ctl">
                <button type="button" className="of-ctl-btn is-primary" disabled={!note.trim()} onClick={() => {
                    const n = note.trim(); if (!n) return;
                    if (hasPlan) { setAsk({ mode: noteMode, note: n }); setNoteMode(null); }
                    else { onChangePlan(view, { mode: noteMode, note: n }); setNote(''); setNoteMode(null); }
                }}>ابعت للـCEO</button>
                <button type="button" className="of-ctl-btn" onClick={() => { setNoteMode(null); setNote(''); }}>رجوع</button>
            </div>
        </div>}
        {ask && st === 'plan' && <div className="of-ctl-ask is-planask">
            <span>ده هيستبدل الخطة الحالية بـ«{PLAN_MODE[ask.mode].label}»{ask.note ? ' — ملاحظتك: ' + ask.note : ''}. متأكد؟</span>
            <button type="button" className="of-ctl-btn is-primary" onClick={() => { onChangePlan(view, ask); setAsk(null); setNote(''); }}>أيوه اعملها</button>
            <button type="button" className="of-ctl-btn" onClick={() => setAsk(null)}>رجوع</button>
        </div>}
        {st === 'canceled' && <p className="of-sub">الأوردر ملغي{order.canceledAt ? ' · ' + timeText(order.canceledAt) : ''} — مفيش تنفيذ هيحصل عليه.</p>}

        <h5 className="of-h5">خطوات التنفيذ{view.planReal && <em className="of-src">مكتوبة بواسطة Instinct</em>}</h5>
        {view.plan.length > 0
            ? <ol className="of-plan">{view.plan.map((step, i) => <li key={i}>{step}</li>)}</ol>
            : <p className="of-sub">{st === 'closed' ? 'مفيش خطة مسجّلة.' : bridgeNote}</p>}
        {view.planNote && <p className="of-sub">{view.planNote}</p>}

        {view.hires.length > 0 && <>
            <h5 className="of-h5">التعيينات المطلوبة ({view.hires.length})</h5>
            <ul className="of-hires">
                {view.hires.map((h) => <li key={h.agentId || h.name}>
                    <strong>{h.name}</strong>
                    <span className="of-hire-role">{h.role}</span>
                    <span className="of-bio">{h.bio}</span>
                </li>)}
            </ul>
        </>}
        {view.shared.length > 0 && <ul className="of-assign">
            {view.shared.map((sh) => <li key={sh.officeId} className="is-shared"><strong>{sh.officeName}</strong><span>{sh.line}</span><em className="of-tag">مكتب مشترك</em></li>)}
        </ul>}
        {view.assign.length > 0 && <ul className="of-assign">
            {view.assign.map((a, i) => <li key={i}><strong>{a.name}</strong><span>{a.line}</span></li>)}
        </ul>}

        {view.trace.length > 0 && <>
            <h5 className="of-h5">اللي حصل فعلاً</h5>
            <ul className="of-trace">
                {view.trace.slice(-6).map((t, i) => <li key={i}><span>{timeText(t.at)}</span>{t.text}</li>)}
            </ul>
        </>}

        {view.job?.error && <p className="of-err">{view.job.error}</p>}

        {st === 'plan' && view.planReal && <div className="of-act">
            <button type="button" className="of-approve" disabled={!order.confirmed} onClick={() => onApprovePlan(view)}>اعتمد الخطة وابدأ التنفيذ</button>
            <span className="of-sub">{order.confirmed ? 'بالاعتماد ده بيتعيّن الموظفون المطلوبين ويبدأ التنفيذ على الجسر. اعتماد الاستلام حاجة تانية خالص.' : 'أكد الطلب الأول — الاعتماد بيشغّل تنفيذ حقيقي على الجسر.'}</span>
        </div>}
        {!isReal && (st === 'plan' || st === 'review') && <div className="of-act">
            <button type="button" className="of-approve" onClick={() => onToReal(view)}>حوّله لتنفيذ حقيقي على Instinct</button>
            <span className="of-sub">الأوردر ده من النسخة القديمة (محاكاة). التحويل بيبعت نصه للجسر عشان Instinct يكتب خطة حقيقية وينفّذ، والنتيجة القديمة بتتشال.</span>
        </div>}

        {st === 'running' && <div className="of-act">
            <span className="of-running"><span className="of-spin" />{view.stage === 'executing' ? 'Instinct بينفّذ الخطة… النتيجة هتظهر هنا لما تخلص.' : 'الخطة معتمدة — مستني الجسر يبدأ التنفيذ.'}</span>
        </div>}

        {(st === 'review' || st === 'closed') && (view.result || view.resultPoints.length > 0) && <div className="of-act">
            <h5 className="of-h5">النتيجة{view.resultReal && <em className="of-src">تنفيذ حقيقي بواسطة Instinct</em>}{!view.resultReal && <em className="of-src is-sim">محاكاة</em>}</h5>
            {view.result && <p className="of-result">{view.result}</p>}
            {view.resultPoints.length > 0 && <ul className="of-plan">{view.resultPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>}
            {view.resultLink && <p className="of-sub"><a className="of-result-link" href={view.resultLink} target="_blank" rel="noreferrer">{view.resultLinkLabel || 'افتح التسليم'}</a></p>}
        </div>}

        {st === 'review' && <div className="of-act">
            <button type="button" className="of-approve is-dark" onClick={() => onApproveDelivery(view)}>اعتمد الاستلام واقفل الأوردر</button>
        </div>}
        {st === 'closed' && <div className="of-act">
            <p className="of-sub">مقبول ومقفول{order.closedAt ? ' · ' + timeText(order.closedAt) : ''}. مفيش حاجة مفتوحة على الأوردر ده.</p>
        </div>}
    </div>;
}

function bridgeStageText(stage?: JobStage) {
    switch (stage) {
        case 'plan_request': return 'الجسر: مستني يقرا الطلب';
        case 'plan_ready': return 'الجسر: الخطة اترجعت';
        case 'exec_request': return 'الجسر: التنفيذ مطلوب';
        case 'executing': return 'الجسر: بينفّذ';
        case 'result_ready': return 'الجسر: النتيجة اترجعت';
        case 'closed': return 'الجسر: مقفول';
        case 'plan_change_request': return 'الجسر: مستني يعدّل الخطة';
        case 'canceled': return 'الجسر: ملغي';
        case 'error': return 'الجسر: خطأ';
        default: return 'مفيش أثر على الجسر';
    }
}

function PersonPanel({ room, agent, views, bridgeNote, hired, onClose, onCreate, onApprovePlan, onApproveDelivery, onToReal, onConfirm, onCancel, onChangePlan }:
    { room: RoomDef; agent: Agent; views: View[]; bridgeNote: string; hired: string[]; onClose: () => void; onCreate: (text: string, files: Attach[]) => void; onApprovePlan: (o: Order) => void; onApproveDelivery: (o: Order) => void; onToReal: (o: Order) => void; onConfirm: (o: Order) => void; onCancel: (o: Order) => void; onChangePlan: (o: Order, note: string) => void }) {
    const isCeo = agent.id === room.ceo.id;
    const [text, setText] = useState('');
    const [files, setFiles] = useState<Attach[]>([]);
    const fileRef = useRef<HTMLInputElement>(null);
    const mine = views.filter((o) => o.roomId === room.id);
    const incoming = views.filter((o) => o.shared.some((s) => s.officeId === room.id));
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
            <p className="of-sub">الأوردر بيتبعت لجسر Instinct اللي بيقرا المكتب، وInstinct نفسه هو اللي بيكتب الخطة وينفّذ. {bridgeNote}</p>
            {list.length > 0 && <>
                <h4 className="of-h">{room.shared ? 'طلبات جاية من الشركات' : 'طلبات المكتب'} ({list.length})</h4>
                {list.map((o) => <OrderCard key={o.id} view={o} bridgeNote={bridgeNote} onApprovePlan={onApprovePlan} onApproveDelivery={onApproveDelivery} onToReal={onToReal} onConfirm={onConfirm} onCancel={onCancel} onChangePlan={onChangePlan} />)}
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


/* ===================== الحركة الحية =====================
   كل شخص عنده حركة هادية مستمرة، بسرعة ومسار مختلف (مشتقة من الـid عشان تبقى ثابتة مش عشوائية كل رندر)،
   واللي بيشتغل فعلًا بيتحرك أسرع وباين عليه إنه شغال. */

function hash01(s: string, salt: number) {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 1000) / 1000;
}

type Live = { busy: boolean; hired: boolean; note: string; kind: Kind };

function liveOf(room: RoomDef, agent: Agent, views: View[], hiredIds: string[]): Live {
    const isCeo = agent.id === room.ceo.id;
    const short = (t: string) => (t.length > 34 ? t.slice(0, 34) + '…' : t);
    const inRoom = views.filter((o) => o.roomId === room.id || o.shared.some((s) => s.officeId === room.id));
    const open = inRoom.filter((o) => o.status === 'plan' || o.status === 'running' || o.status === 'review');
    if (isCeo) {
        const running = open.find((o) => o.status === 'running');
        if (running) return { busy: true, hired: true, kind: 'run', note: 'بيدير تنفيذ: ' + short(running.text) };
        const planning = open.find((o) => o.status === 'plan');
        if (planning) return { busy: true, hired: true, kind: 'plan', note: 'بيراجع أوردر جديد: ' + short(planning.text) };
        const waiting = open.find((o) => o.status === 'review');
        if (waiting) return { busy: false, hired: true, kind: 'done', note: 'مستني اعتمادك على النتيجة' };
        return { busy: false, hired: true, kind: 'wait', note: 'مستني أوردر جديد' };
    }
    const isHired = hiredIds.includes(agent.id);
    const mine = open.find((o) => o.hires.some((h) => h.agentId === agent.id) || o.assign.some((a) => a.name === agent.name));
    if (mine && mine.status === 'running') return { busy: true, hired: isHired, kind: 'run', note: 'بيشتغل على: ' + short(mine.text) };
    if (mine && mine.status === 'review') return { busy: false, hired: isHired, kind: 'done', note: 'سلّم شغله — مستني اعتمادك' };
    if (isHired) return { busy: false, hired: true, kind: 'wait', note: 'مستني شغل' };
    return { busy: false, hired: false, kind: 'empty', note: 'مقعد فاضي — لسه ما اتعيّنش' };
}

function LiveDot({ name, accent, busy, size = 36, k, range = 14, ceo = false }: { name: string; accent: string; busy: boolean; size?: number; k: string; range?: number; ceo?: boolean }) {
    const dx = (0.55 + hash01(k, 1) * 0.9) * range;
    const dy = (0.45 + hash01(k, 2) * 0.8) * range;
    const dur = 9 + hash01(k, 3) * 8;
    const delay = -hash01(k, 4) * 14;
    const style = { '--dx': dx.toFixed(1) + 'px', '--dy': dy.toFixed(1) + 'px', '--dur': dur.toFixed(1) + 's', '--delay': delay.toFixed(1) + 's' } as any;
    return <span className={'of-live' + (busy ? ' is-busy' : '') + (ceo ? ' is-ceo' : '')} style={style}>
        <span className="of-live-in">
            <span className="of-live-dot" style={{ width: size, height: size, background: accent, fontSize: size * 0.36 }}>{initials(name)}</span>
            {busy && <span className="of-live-ring" style={{ borderColor: accent }} />}
        </span>
    </span>;
}

/* ===================== العرض من فوق ===================== */

function CompanyPlan({ room, views, hired, onPick }: { room: RoomDef; views: View[]; hired: string[]; onPick: (agentId: string) => void }) {
    const ceoLive = liveOf(room, room.ceo, views, hired);
    const team = room.pool;
    return <div className="of-plan">
        <div className="of-plan-floor">
            <div className="of-plan-zone is-ceo" style={{ ['--acc' as any]: room.accent }}>
                <span className="of-plan-l">مكتب الـCEO</span>
                <button type="button" className="of-plan-person" onClick={() => onPick(room.ceo.id)}>
                    <LiveDot name={room.ceo.name} accent={room.accent} busy={ceoLive.busy} ceo size={46} k={room.ceo.id} range={26} />
                    <span className="of-plan-n">{room.ceo.name}</span>
                    <span className="of-plan-s">{ceoLive.note}</span>
                </button>
            </div>
            <div className="of-plan-zone is-meet">
                <span className="of-plan-l">الاستقبال والاجتماعات</span>
                <span className="of-plan-meet">مكان مشترك للاجتماعات وتسليم الشغل بين الأقسام</span>
            </div>
            <div className="of-plan-team">
                {team.map((a) => {
                    const lv = liveOf(room, a, views, hired);
                    return <button type="button" key={a.id} disabled={!lv.hired}
                        className={'of-plan-desk' + (lv.hired ? '' : ' is-empty') + (lv.busy ? ' is-busy' : '')}
                        onClick={() => lv.hired && onPick(a.id)}>
                        <span className="of-plan-l">{a.handles}</span>
                        <span className="of-plan-body">
                            {lv.hired
                                ? <LiveDot name={a.name} accent={room.accent} busy={lv.busy} size={38} k={a.id} range={30} />
                                : <span className="of-plan-vac">مقعد فاضي</span>}
                            <span className="of-plan-n">{a.name}</span>
                            <span className="of-plan-s">{lv.note}</span>
                        </span>
                    </button>;
                })}
            </div>
            <span className="of-plan-tag">{room.name} — من فوق</span>
        </div>
    </div>;
}

/* ===================== خريطة المكتب: أشخاص صغيرة بتتحرك ===================== */

type Kind = 'run' | 'plan' | 'done' | 'wait' | 'empty';

const KIND_LABEL: Record<Kind, string> = { run: 'شغال', plan: 'بيخطّط', done: 'سلّم', wait: 'مستني', empty: 'فاضي' };
const KIND_COLOR: Record<Kind, string> = { run: '#1f8a5b', plan: '#c0832f', done: '#2f5d8a', wait: '#9a9384', empty: '#cfc7ba' };

function useTick(ms: number) {
    const [t, setT] = useState(0);
    useEffect(() => { const id = window.setInterval(() => setT((v) => v + 1), ms); return () => window.clearInterval(id); }, [ms]);
    return t;
}

/* إزاحة المشي: نقطة داخل دايرة صغيرة حوالين المكتب. بتتغيّر كل نبضة والـCSS بينقلها بنعومة،
   فالشخص بيبان ماشي مش قافز. اللي شغال بيتحرك أوسع وأسرع، واللي مستني بيتنطّط حوالين مكتبه بس. */
function walkOffset(id: string, tick: number, kind: Kind) {
    const rad = kind === 'run' ? 20 : kind === 'plan' ? 13 : kind === 'done' ? 8 : 4;
    const a = hash01(id + ':' + tick, 7) * Math.PI * 2;
    const r = rad * (0.45 + hash01(id + ':' + tick, 11) * 0.8);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.72 };
}

const DESK_SLOTS = [{ x: 22, y: 62 }, { x: 50, y: 82 }, { x: 78, y: 62 }, { x: 50, y: 46 }];
const CEO_AT = { x: 50, y: 30 };
const shortName = (n: string) => n.split(' ').slice(0, 2).join(' ');

function MapPerson({ room, agent, at, ceo, live, tick, sel, onPick }: {
    room: RoomDef; agent: Agent; at: { x: number; y: number }; ceo: boolean; live: Live; tick: number; sel: boolean; onPick: () => void;
}) {
    const o = walkOffset(agent.id, tick, live.kind);
    const o1 = walkOffset(agent.id, tick - 1, live.kind);
    const o2 = walkOffset(agent.id, tick - 2, live.kind);
    const pos = { left: at.x + '%', top: at.y + '%' } as any;
    return <>
        <span className="of-ghost" style={{ ...pos, opacity: 0.16, background: room.accent, transform: `translate(-50%,-50%) translate(${o2.x.toFixed(1)}px,${o2.y.toFixed(1)}px)` }} />
        <span className="of-ghost" style={{ ...pos, opacity: 0.34, background: room.accent, transform: `translate(-50%,-50%) translate(${o1.x.toFixed(1)}px,${o1.y.toFixed(1)}px)` }} />
        <button type="button" title={agent.name + ' — ' + live.note}
            className={'of-per is-' + live.kind + (ceo ? ' is-ceo' : '') + (sel ? ' is-sel' : '')}
            style={{ ...pos, transform: `translate(-50%,-50%) translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)` }}
            onClick={(e) => { e.stopPropagation(); onPick(); }}>
            <span className="of-per-fig" style={{ background: room.accent }}><i style={{ background: room.accent }} /></span>
            <span className="of-per-n">{ceo ? (room.shared ? 'COO' : 'CEO') : shortName(agent.name)}</span>
        </button>
    </>;
}

function OfficeMap({ views, hiredMap, sel, onPickPerson, onPickRoom }: {
    views: View[]; hiredMap: Record<string, string[]>; sel: string | null;
    onPickPerson: (roomId: string, agentId: string) => void; onPickRoom: (roomId: string) => void;
}) {
    const tick = useTick(1150);
    const everyone = ALL.flatMap((r) => {
        const h = hiredMap[r.id] || [];
        return [{ room: r, agent: r.ceo, live: liveOf(r, r.ceo, views, h), ceo: true, at: CEO_AT }]
            .concat(r.pool.filter((a) => h.includes(a.id)).map((a, i) => ({
                room: r, agent: a, live: liveOf(r, a, views, h), ceo: false, at: DESK_SLOTS[r.pool.indexOf(a) % 4],
            })));
    });
    const movingN = everyone.filter((p) => p.live.kind === 'run' || p.live.kind === 'plan').length;
    return <div className="of-mapwrap">
        <div className="of-map">
            <div className="of-map-bar">
                <span className="of-map-live"><i />live</span>
                <span>{everyone.length} شخص في المكتب · {movingN} بيتحركوا دلوقتي</span>
                <span>دوس على أي حد تشوف اسمه وشغله، أو دوس على الشركة تدخلها</span>
            </div>
            <div className="of-map-grid">
                {ALL.map((r) => {
                    const h = hiredMap[r.id] || [];
                    const open = views.filter((o) => o.status !== 'closed' && o.status !== 'canceled' && (o.roomId === r.id || o.shared.some((s) => s.officeId === r.id)));
                    const crew = [{ agent: r.ceo, ceo: true, at: CEO_AT }].concat(
                        r.pool.filter((a) => h.includes(a.id)).map((a) => ({ agent: a, ceo: false, at: DESK_SLOTS[r.pool.indexOf(a) % 4] })));
                    return <div key={r.id} role="button" tabIndex={0} className={'of-zone' + (r.shared ? ' is-shared' : '')}
                        style={{ gridArea: r.id, borderColor: r.accent + '55', background: r.accent + '0a' }}
                        onClick={() => onPickRoom(r.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter') onPickRoom(r.id); }}>
                        <div className="of-zone-h">
                            <span className="of-sw" style={{ background: r.accent }} />{r.name}
                            <em>{crew.length} شخص</em>
                            {open.length ? <b>{open.length} شغال</b> : null}
                        </div>
                        <div className="of-zone-f">
                            {r.pool.map((a) => {
                                const slot = DESK_SLOTS[r.pool.indexOf(a) % 4];
                                const taken = h.includes(a.id);
                                return <span key={'d-' + a.id} className={'of-desk' + (taken ? ' is-taken' : '')}
                                    style={{ left: slot.x + '%', top: slot.y + '%', borderColor: taken ? r.accent + '66' : undefined }}
                                    title={taken ? a.name + ' — ' + a.role : 'مقعد فاضي — ' + a.name} />;
                            })}
                            {crew.map((p) => (
                                <MapPerson key={p.agent.id} room={r} agent={p.agent} at={p.at} ceo={p.ceo}
                                    live={liveOf(r, p.agent, views, h)} tick={tick} sel={sel === p.agent.id}
                                    onPick={() => onPickPerson(r.id, p.agent.id)} />
                            ))}
                        </div>
                    </div>;
                })}
                <div className="of-zone is-hall" style={{ gridArea: 'hall' }}>
                    <div className="of-hall-in">
                        <strong>الممر والاستقبال</strong>
                        <span>الشركات بتسلّم لبعض هنا. المكاتب المشتركة (التصميم والمحتوى) بتخدم كل الشركات.</span>
                    </div>
                </div>
            </div>
            <div className="of-map-legend">
                {(Object.keys(KIND_LABEL) as Kind[]).filter((k) => k !== 'empty').map((k) => (
                    <span key={k}><i style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span>
                ))}
                <span><i className="is-desk" />مقعد فاضي</span>
            </div>
        </div>
        <aside className="of-roster">
            <div className="of-roster-h">مين بيعمل إيه دلوقتي</div>
            {ALL.map((r) => {
                const h = hiredMap[r.id] || [];
                const crew = [{ agent: r.ceo, ceo: true }].concat(r.pool.filter((a) => h.includes(a.id)).map((a) => ({ agent: a, ceo: false })));
                return <div className="of-roster-room" key={r.id}>
                    <div className="of-roster-rh"><span className="of-sw" style={{ background: r.accent }} />{r.name}</div>
                    {crew.map((c) => {
                        const lv = liveOf(r, c.agent, views, h);
                        return <button type="button" key={c.agent.id} className="of-roster-row" onClick={() => onPickPerson(r.id, c.agent.id)}>
                            <span className="of-roster-dot" style={{ background: KIND_COLOR[lv.kind] }} />
                            <span className="of-roster-n">{c.agent.name}</span>
                            <span className="of-roster-s">{lv.note}</span>
                        </button>;
                    })}
                </div>;
            })}
        </aside>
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
    const [viewMode, setViewMode] = useState<'map' | 'company' | 'room'>('map');

    const bridge = sync.bridge;
    const beatAge = bridge?.heartbeat ? Date.now() - Date.parse(bridge.heartbeat) : null;
    const bridgeAlive = beatAge !== null && beatAge < 15 * 60 * 1000;
    const everyMin = bridge?.intervalMin || 5;
    const bridgeNote = bridge
        ? (bridgeAlive
            ? `الجسر شغال — آخر نبضة ${agoText(Date.parse(bridge.heartbeat!))}، بيفحص كل ${everyMin} دقايق.`
            : `الجسر واقف من ${agoText(Date.parse(bridge.heartbeat!))} — الطلبات هتستنى لحد ما يرجع.`)
        : 'الجسر لسه ما اتوصلش — الطلبات هتستنى لحد ما وكيل Instinct يقرا.';

    const views = useMemo(() => orders.map((o) => mergeOrder(o, bridge?.jobs?.[o.id])), [orders, bridge]);
    const room = byId(roomId);
    const hired = hiredMap[room.id] || [];
    const hiredAll = (id: string) => hiredMap[id] || [];
    const planN = views.filter((o) => o.status === 'plan').length;
    const reviewN = views.filter((o) => o.status === 'review').length;
    const awaiting = planN + reviewN;
    const pending = views.filter((o) => o.status !== 'closed' && o.status !== 'canceled');
    const closed = views.filter((o) => o.status === 'closed');
    const canceled = views.filter((o) => o.status === 'canceled');
    const pendingByRoom = useMemo(() => pending.reduce((m, o) => {
        const ids = [o.roomId, ...o.shared.map((s) => s.officeId)];
        ids.forEach((id) => { m[id] = (m[id] || 0) + 1; });
        return m;
    }, {} as Record<string, number>), [pending]);

    const setOrderError = (id: string, msg: string) => setState((prev: any) => ({
        ...prev, orders: prev.orders.map((x: Order) => (x.id === id ? { ...x, bridgeError: msg } : x)),
    }));

    const jobFor = (r: RoomDef, o: Order): Job => ({
        id: o.id, stage: 'plan_request',
        room: r.id, roomName: r.name, ceo: r.ceo.name, ceoRole: r.ceo.role, about: r.about,
        text: o.text, files: o.files,
        pool: r.pool.map((a) => ({ id: a.id, name: a.name, role: a.role, handles: a.handles })),
        createdAt: Date.now(),
        trace: [{ at: Date.now(), text: 'الأوردر وصل جسر Instinct — مستني الخطة' }],
    });

    const createOrder = (r: RoomDef, text: string, files: Attach[]) => {
        const o: Order = {
            id: 'o-' + Date.now().toString(36), roomId: r.id, text, at: Date.now(), files,
            status: 'plan', plan: [], hires: [], shared: [], assign: [], real: true,
        };
        setState((prev: any) => ({ ...prev, orders: [o, ...prev.orders] }));
        void sendJob(jobFor(r, o)).then((ok) => { if (!ok) setOrderError(o.id, 'الأوردر اتحفظ بس مالوش وصول للجسر — جرّب تبعته تاني.'); });
    };

    // اعتماد الخطة: بيعيّن الموظفين ويحوّل الأوردر لـ«قيد التنفيذ» ويبلّغ الجسر
    const approvePlan = (o: Order) => {
        const fresh = (o.hires || []).map((h) => h.agentId).filter(Boolean);
        void patchJob(o.id, (j) => ({
            stage: 'exec_request' as JobStage, approvedAt: Date.now(),
            trace: [...(j.trace || []), { at: Date.now(), text: 'اعتمدت الخطة — التنفيذ اتبعت للجسر' }],
        })).then((ok) => {
            if (!ok) { setOrderError(o.id, 'اعتماد الخطة مالمسش الجسر — جرّب تاني.'); return; }
            setState((prev: any) => {
                const have: string[] = prev.hired?.[o.roomId] || [];
                const nextHired = [...have, ...fresh.filter((id) => !have.includes(id))];
                return {
                    ...prev,
                    hired: { ...prev.hired, [o.roomId]: nextHired },
                    orders: prev.orders.map((x: Order) => (x.id === o.id && x.status === 'plan' ? { ...x, status: 'running' as const, startedAt: Date.now(), bridgeError: undefined } : x)),
                };
            });
        });
    };

    const approveDelivery = (o: Order) => {
        void patchJob(o.id, (j) => ({
            stage: 'closed' as JobStage, closedAt: Date.now(),
            trace: [...(j.trace || []), { at: Date.now(), text: 'اعتمدت الاستلام — الأوردر اتقفل' }],
        }));
        setState((prev: any) => ({ ...prev, orders: prev.orders.map((x: Order) => (x.id === o.id ? { ...x, status: 'closed' as const, closedAt: Date.now() } : x)) }));
    };

    // تحويل أوردر قديم (محاكاة) لأوردر حقيقي على الجسر
    const toReal = (o: Order) => {
        const r = byId(o.roomId);
        const fresh: Order = { ...o, real: true, status: 'plan', plan: [], hires: [], shared: [], assign: [], result: undefined, closedAt: undefined, bridgeError: undefined };
        setState((prev: any) => ({ ...prev, orders: prev.orders.map((x: Order) => (x.id === o.id ? fresh : x)) }));
        void sendJob(jobFor(r, fresh)).then((ok) => { if (!ok) setOrderError(o.id, 'التحويل مالمسش الجسر — جرّب تاني.'); });
    };

    const confirmOrder = (o: Order) => {
        setState((prev: any) => ({ ...prev, orders: prev.orders.map((x: Order) => (x.id === o.id ? { ...x, confirmed: true } : x)) }));
        void patchJob(o.id, (j) => ({ confirmedAt: Date.now(), trace: [...(j.trace || []), { at: Date.now(), text: 'أكدت إن الطلب ده هو اللي قصدته' }] }));
    };

    const cancelOrder = (o: Order) => {
        void patchJob(o.id, (j) => ({ stage: 'canceled' as JobStage, canceledAt: Date.now(), trace: [...(j.trace || []), { at: Date.now(), text: 'لغيت الأوردر — مفيش تنفيذ هيحصل' }] }));
        setState((prev: any) => ({ ...prev, orders: prev.orders.map((x: Order) => (x.id === o.id ? { ...x, status: 'canceled' as const, canceledAt: Date.now() } : x)) }));
    };

    const changePlan = (o: Order, req: { mode: PlanMode; note?: string }) => {
        const label = PLAN_MODE[req.mode].label;
        void patchJob(o.id, (j) => ({
            stage: 'plan_change_request' as JobStage,
            planMode: req.mode,
            changeNotes: [...(j.changeNotes || []), ...(req.note ? [{ at: Date.now(), note: req.note }] : [])],
            trace: [...(j.trace || []), { at: Date.now(), text: 'طلبت ' + label + (req.note ? ': ' + req.note : '') }],
        })).then((ok) => { if (!ok) setOrderError(o.id, 'طلب تعديل الخطة مالمسش الجسر — جرّب تاني.'); });
    };

    const people = [{ agent: room.ceo, at: room.ceoAt, isCeo: true }, ...hired.map((id, i) => ({ agent: room.pool.find((a) => a.id === id)!, at: room.slots[i % room.slots.length], isCeo: false }))].filter((p) => p.agent);
    const selected = sel && sel.roomId === room.id ? agentOf(room, sel.agentId) : null;
    const companies = baseRooms, shared = SHARED;

    return <FileCard>
        <div dir="rtl" className="of-root">
            <Header title="مكتب الوكلاء" fact={`${companies.length} شركات · ${shared.length} مكاتب مشتركة · ${awaiting} مستني اعتمادك (${planN} خطة · ${reviewN} استلام)`}
                intro="المكتب كله من فوق في مشهد واحد: كل شركة منطقة، وكل موظف شخص صغير بتشوفه فين ورايح فين وبيعمل إيه دلوقتي. دوس على أي حد تشوف اسمه وشغله، أو دوس على الشركة تدخلها، وتدوس على الـCEO تكتب «عايز مني إيه؟» وتبعت الأوردر — وInstinct هو اللي بيكتب الخطة وينفّذ، ومفيش حاجة بتتعتمد غير لما تعتمدها." />

            <div className={'of-sync' + (sync.online ? ' is-on' : '')}>
                <span className="of-sync-dot" />
                {sync.online
                    ? 'متصل · ' + (sync.lastSync ? `آخر تحديث قبل ${Math.max(0, Math.round((Date.now() - sync.lastSync) / 1000))} ثانية` : 'بيتزامن...')
                    : 'مش متصل بالسيرفر — بيحفظ على الجهاز ويرفع أول ما يرجع'}
            </div>
            <div className={'of-bridge' + (bridgeAlive ? ' is-on' : '')}>
                <span className="of-bridge-dot" />
                <strong>جسر Instinct</strong>
                <span>{bridgeNote}</span>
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

            <div className="of-viewtabs">
                <button type="button" className={'of-viewtab' + (viewMode === 'map' ? ' is-on' : '')} onClick={() => { setViewMode('map'); setSel(null); }}>الخريطة</button>
                <button type="button" className={'of-viewtab' + (viewMode === 'company' ? ' is-on' : '')} onClick={() => { setViewMode('company'); setSel(null); }}>الشركة من فوق</button>
                <button type="button" className={'of-viewtab' + (viewMode === 'room' ? ' is-on' : '')} onClick={() => setViewMode('room')}>الروم</button>
                <span className="of-viewhint">{viewMode === 'map' ? 'المكتب كله من فوق: كل شركة منطقة، وكل موظف شخص صغير بتشوفه رايح فين وبيعمل إيه' : viewMode === 'company' ? 'الشركة كلها من فوق: الأقسام والموظفين في مشهد واحد' : 'الروم بالمنظور الداخلي — الموظفين بيتحركوا على حسب شغلهم'}</span>
            </div>

            <div className="of-stage">
                {viewMode === 'map'
                    ? <OfficeMap views={views} hiredMap={hiredMap} sel={sel?.agentId || null}
                        onPickPerson={(rid, aid) => { setRoomId(rid); setSel({ roomId: rid, agentId: aid }); }}
                        onPickRoom={(id) => { setRoomId(id); setViewMode('company'); setSel(null); }} />
                    : viewMode === 'company'
                        ? <CompanyPlan room={room} views={views} hired={hired} onPick={(agentId) => setSel({ roomId: room.id, agentId })} />
                        : <div className={'of-room' + (room.shared ? ' is-shared' : '')} style={{ ['--room' as any]: room.accent }}>
                            <img className="of-room-img" src={room.image} alt={room.name} draggable={false} />
                            <div className="of-room-tag"><span className="of-sw" style={{ background: room.accent }} />{room.name}<em>{room.desc}</em></div>
                            {people.map((p) => {
                                const lv = liveOf(room, p.agent, views, hired);
                                return <button type="button" key={p.agent.id}
                                    className={'of-hot' + (p.isCeo ? ' is-ceo' : '') + (sel?.agentId === p.agent.id ? ' is-sel' : '') + (lv.busy ? ' is-busy' : '')}
                                    style={{ left: (p.at.x * 100) + '%', top: (p.at.y * 100) + '%' }}
                                    title={lv.note}
                                    onClick={() => setSel({ roomId: room.id, agentId: p.agent.id })}>
                                    <span className="of-hot-body">
                                        <LiveDot name={p.agent.name} accent={room.accent} busy={lv.busy} ceo={p.isCeo} size={p.isCeo ? 50 : 38} k={p.agent.id} range={12} />
                                        <span className="of-hot-name">{p.isCeo ? 'CEO · ' : ''}{p.agent.name}</span>
                                    </span>
                                </button>;
                            })}
                            {hired.length === 0 && <div className="of-empty">الروم فيها الـCEO بس. ابدأ بأوردر وهو هيطلب تعيين اللي ناقص.</div>}
                        </div>}
                {selected && <PersonPanel room={room} agent={selected} views={views} bridgeNote={bridgeNote} hired={hired} onClose={() => setSel(null)}
                    onCreate={(t, f) => createOrder(room, t, f)} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} onToReal={toReal}
                    onConfirm={confirmOrder} onCancel={cancelOrder} onChangePlan={changePlan} />}
            </div>

            <Group label={`أوردرات مفتوحة${awaiting ? ` · ${awaiting} مستني اعتمادك` : ''}`} heading>
                {pending.length === 0
                    ? <p className="of-sub">مفيش أوردرات مفتوحة. اختار روم، دوس على الـCEO، واكتب «عايز مني إيه؟».</p>
                    : <div className="of-orders">{[...pending].sort((a, b) => (a.status === 'running' ? 1 : 0) - (b.status === 'running' ? 1 : 0) || b.at - a.at).map((o) => <OrderCard key={o.id} view={o} bridgeNote={bridgeNote} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} onToReal={toReal} onConfirm={confirmOrder} onCancel={cancelOrder} onChangePlan={changePlan} />)}</div>}
            </Group>

            {closed.length > 0 && <Group label={`أوردرات مقفولة · ${closed.length}`}>
                <div className="of-orders">{[...closed].sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).map((o) => <OrderCard key={o.id} view={o} bridgeNote={bridgeNote} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} onToReal={toReal} onConfirm={confirmOrder} onCancel={cancelOrder} onChangePlan={changePlan} />)}</div>
            </Group>}

            {canceled.length > 0 && <Group label={`أوردرات ملغية · ${canceled.length}`}>
                <div className="of-orders">{[...canceled].sort((a, b) => (b.canceledAt || 0) - (a.canceledAt || 0)).map((o) => <OrderCard key={o.id} view={o} bridgeNote={bridgeNote} onApprovePlan={approvePlan} onApproveDelivery={approveDelivery} onToReal={toReal} onConfirm={confirmOrder} onCancel={cancelOrder} onChangePlan={changePlan} />)}</div>
            </Group>}

            <Group label="إزاي الأوردر بيمشي" heading>
                <ul className="of-flow">
                    <li><div className="of-flow-h"><strong>١</strong><span>تدوس على الـCEO وتكتب الأوردر (ومعاه مرفقات لو عايز).</span></div></li>
                    <li><div className="of-flow-h"><strong>٢</strong><span>الأوردر بيتحفظ في Supabase، ووكيل Instinct بيقراه ويكتب خطة حقيقية: «التعيينات المطلوبة» و«خطوات التنفيذ».</span></div></li>
                    <li><div className="of-flow-h"><strong>٣</strong><span>انت تعتمد الخطة → الموظفين الجدد يتعيّنوا ويظهروا جوه الروم، والتنفيذ يبدأ على الجسر.</span></div></li>
                    <li><div className="of-flow-h"><strong>٤</strong><span>لما التنفيذ يخلص يعرض عليك النتيجة الحقيقية → انت تعتمد الاستلام → الأوردر يتقفل.</span></div></li>
                </ul>
                <Callout title="طبقة الخدمات المشتركة">{'مكاتب مشتركة (تصميم، محتوى) لكل الشركات: كل مكتب له COO بيعيّن فريقه، والشركات تطلب منه بدل ما تعيّن نفس التخصص جواها.'}</Callout>
            </Group>

            <Closing>النسخة دي مربوطة بجسر حقيقي: العقل اللي بيكتب الخطة وينفّذ هو Instinct، والواجهة بتعرض اللي حصل فعلاً. أي أوردر مكتوب عليه «محاكاة قديمة» جه من النسخة اللي كانت بتعدّ ١٢ ثانية وتقول «تم».</Closing>
        </div>
    </FileCard>;
}
