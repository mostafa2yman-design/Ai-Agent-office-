import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Closing, FileCard, Group } from '@instinct/files';
import { useOfficeState, sendJob, patchJob, Job, JobStage, JobStep, PlanMode } from './store';
import { Agent, RoomDef, baseRooms } from './data';
import { OfficeFloor, Person, Kind } from './office';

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
type View = Order & { job?: Job; stage?: JobStage; planReal: boolean; resultReal: boolean; trace: { at: number; text: string }[]; resultLink?: string; resultLinkLabel?: string; resultPoints: string[]; planNote?: string; stepState: JobStep[]; pendingApproval: string[] };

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
    else if (o.status === 'running' || stage === 'exec_request' || stage === 'executing' || stage === 'dispatching') status = 'running';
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
        stepState: job?.steps || [],
        pendingApproval: job?.result?.pendingApproval || [],
    };
}

function stateLabel(v: View) {
    if (v.status === 'closed') return 'مقبول ومقفول';
    if (v.status === 'canceled') return 'ملغي';
    if (v.stage === 'error') return 'الجسر وقف — محتاج تدخل';
    if (v.stage === 'result_ready') return 'النتيجة جاهزة — اعتمد الاستلام';
    if (v.status === 'review') return 'النتيجة جاهزة — اعتمد الاستلام';
    if (v.status === 'running') {
        if (v.stage === 'dispatching') return 'قيد التنفيذ على وكلاء Instinct';
        return v.stage === 'executing' ? 'قيد التنفيذ على الجسر' : 'اعتمدت — مستني الجسر يبدأ';
    }
    if (v.planReal) return 'خطة Instinct جاهزة — اعتمدها';
    return 'بانتظار خطة Instinct';
}

function Avatar({ name, accent, size = 34 }: { name: string; accent: string; size?: number }) {
    return <span className="of-av" style={{ width: size, height: size, background: accent, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

const STEP_STATUS: Record<string, string> = { queued: 'في الطابور', running: 'شغالة دلوقتي', done: 'خلصت', failed: 'وقفت' };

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

        {view.stepState.length > 0 && <>
            <h5 className="of-h5">التوزيع على الوكلاء ({view.stepState.filter((x) => x.status === 'done').length}/{view.stepState.length})</h5>
            <ul className="of-steps">
                {view.stepState.map((x) => <li key={x.i} className={'of-step is-' + x.status}>
                    <span className="of-step-i">{x.i}</span>
                    <span className="of-step-main">
                        <span className="of-step-head"><strong>{x.role}</strong>{x.claimedBy && <em className="of-step-agent">شغالة على: {x.claimedBy}</em>}</span>
                        {x.roleLine && <span className="of-step-line">{x.roleLine}</span>}
                        {x.result?.summary && <span className="of-step-res">{x.result.summary}</span>}
                        {x.result?.link && <a className="of-result-link" href={x.result.link} target="_blank" rel="noreferrer">{x.result.linkLabel || 'افتح تسليم الخطوة'}</a>}
                        {x.error && <span className="of-step-err">{x.error}</span>}
                    </span>
                    <span className={'of-step-st is-' + x.status}>{STEP_STATUS[x.status] || x.status}</span>
                </li>)}
            </ul>
        </>}
        {view.pendingApproval.length > 0 && <p className="of-gate">محتاج موافقتك قبل أي حاجة محجوزة: {view.pendingApproval.join(' · ')}</p>}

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
            <span className="of-running"><span className="of-spin" />{view.stage === 'dispatching' ? 'الجسر وزّع الخطوات على وكلاء Instinct — كل خطوة شغالة لوحدها ونتايجها بترجع هنا.' : view.stage === 'executing' ? 'Instinct بينفّذ الخطة… النتيجة هتظهر هنا لما تخلص.' : 'الخطة معتمدة — مستني الجسر يبدأ التنفيذ.'}</span>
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
        case 'dispatching': return 'الجسر: موزّع على وكلاء';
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


/* ===================== الحالة الحية لكل شخص =====================
   من بيانات الأوردرات الحقيقية: مين شغال على إيه، مين سلّم، ومين مستني. */

type Live = { busy: boolean; hired: boolean; note: string; kind: Kind };

function liveOf(room: RoomDef, agent: Agent, views: View[], hiredIds: string[]): Live {
    const isCeo = agent.id === room.ceo.id;
    const short = (t: string) => (t.length > 30 ? t.slice(0, 30) + '…' : t);
    const inRoom = views.filter((o) => o.roomId === room.id || o.shared.some((s) => s.officeId === room.id));
    const open = inRoom.filter((o) => o.status === 'plan' || o.status === 'running' || o.status === 'review');
    if (isCeo) {
        const running = open.find((o) => o.status === 'running');
        if (running) return { busy: true, hired: true, kind: 'run', note: 'بيدير تنفيذ' };
        const planning = open.find((o) => o.status === 'plan');
        if (planning) return { busy: true, hired: true, kind: 'plan', note: 'بيراجع أوردر جديد' };
        const waiting = open.find((o) => o.status === 'review');
        if (waiting) return { busy: false, hired: true, kind: 'done', note: 'مستني اعتمادك' };
        return { busy: false, hired: true, kind: 'wait', note: 'مستني أوردر جديد' };
    }
    const isHired = hiredIds.includes(agent.id);
    const mine = open.find((o) => o.hires.some((h) => h.agentId === agent.id) || o.assign.some((a) => a.name === agent.name));
    if (mine && mine.status === 'running') return { busy: true, hired: isHired, kind: 'run', note: 'بيشتغل على: ' + short(mine.text) };
    if (mine && mine.status === 'review') return { busy: false, hired: isHired, kind: 'done', note: 'سلّم شغله — مستني اعتمادك' };
    if (isHired) return { busy: false, hired: true, kind: 'wait', note: 'مستني شغل' };
    return { busy: false, hired: false, kind: 'empty', note: 'مقعد فاضي' };
}

const KIND_LABEL: Record<Kind, string> = { run: 'شغال', plan: 'بيخطّط', done: 'سلّم', wait: 'مستني', empty: 'فاضي' };
const KIND_COLOR: Record<Kind, string> = { run: '#1f8a5b', plan: '#c0832f', done: '#2f5d8a', wait: '#9a9384', empty: '#cfc7ba' };

export function App() {
    const [state, setState, sync] = useOfficeState();
    const [, setBeat] = useState(0);
    useEffect(() => { const t = setInterval(() => setBeat((v) => v + 1), 1000); return () => clearInterval(t); }, []);
    const orders = state.orders as Order[];
    const hiredMap = state.hired as Record<string, string[]>;
    const setOrders = (next: Order[]) => setState((prev: any) => ({ ...prev, orders: next }));
    const [sel, setSel] = useState<{ roomId: string; agentId: string } | null>(null);
    const [roomId, setRoomId] = useState(baseRooms[0].id);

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

    const people = useMemo<Person[]>(() => ALL.flatMap((r) => {
        const h = hiredMap[r.id] || [];
        const mk = (agent: Agent, ceo: boolean): Person => ({ roomId: r.id, room: r, agent, ceo, ...liveOf(r, agent, views, h) });
        return [mk(r.ceo, true), ...r.pool.map((a) => mk(a, false))];
    }), [views, hiredMap]);
    const busyN = people.filter((p) => p.kind === 'run' || p.kind === 'plan').length;
    const queueN = views.filter((o) => o.status === 'plan').length;
    const selected = sel && sel.roomId === room.id ? agentOf(room, sel.agentId) : null;
    const companies = baseRooms, shared = SHARED;

    return <FileCard>
        <div dir="rtl" className="of-root">
            <div className="of-hud">
                <div className="of-hud-r">
                    <h1 className="of-hud-t">المكتب</h1>
                    <p className="of-hud-s">مين شغال على إيه دلوقتي، ومين سلّم إيه لمين. دوس على أي حد تشوف شغله، ودوس على الـCEO تكتب «عايز مني إيه؟»</p>
                </div>
                <div className="of-hud-c">{bridgeNote}</div>
                <div className="of-hud-l" title={`${planN} خطة · ${reviewN} استلام`}>
                    <span className="of-pill"><i style={{ background: KIND_COLOR.run }} />{busyN} شغالين</span>
                    <span className="of-pill"><i style={{ background: KIND_COLOR.plan }} />{queueN} في الطوابير</span>
                    <span className={'of-pill' + (awaiting ? ' is-warn' : '')}><i style={{ background: KIND_COLOR.done }} />{awaiting} مستني اعتمادك</span>
                </div>
            </div>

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


            <div className="of-stage">
                <OfficeFloor rooms={ALL} people={people} roomId={room.id} sel={sel?.agentId || null}
                    onPickPerson={(rid, aid) => { setRoomId(rid); setSel({ roomId: rid, agentId: aid }); }}
                    onPickRoom={(id) => { setRoomId(id); setSel(null); }} />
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
