#!/usr/bin/env node
/**
 * جسر مكتب الوكلاء — الأداة اللي وكيل Instinct بيشغّلها.
 *
 * الجسر صف تاني (id=2) في جدول state على Supabase:
 *   state.data.jobs[orderId] = { stage, plan, steps, result, trace, ... }
 * الوكيل بيقرا منه الطلبات اللي مستنية شغل وبيعيد كتابة الخطة/النتيجة فيه.
 * الصف ١ (id=1) ملك الواجهة: الوكيل عمره ما بيكتبه.
 *
 * توزيع الشغل على وكلاء (روم بوصلة):
 *   بعد ما المستخدم يعتمد الخطة (stage = exec_request) الجسر بيقسّم خطوات الخطة
 *   على وكلاء بصلاحيات مختلفة (كل خطوة ليها دور + أدوات مسموحة)، كل خطوة بتتنفّذ
 *   على وكيل Instinct حقيقي لوحده، ونتايجهم بترجع في نفس الأوردر (job.steps)،
 *   ولما كلهم يخلصوا الجسر بيجمّع النتيجة النهائية ويحوّلها لـresult_ready.
 *   مفيش تنفيذ قبل الاعتماد، ومفيش فلوس ولا رسائل لحد بره ولا نشر من غير موافقة صريحة.
 *
 * اعتماد مين؟ مرحلة exec_request في صف Supabase لوحدها مش اعتماد: المفتاح العام (anon)
 * موجود في كود الموقع، فأي حد يقرا الصفحة يقدر يعمل أوردر ويحطه exec_request.
 * الاعتماد اللي بيتحسب هو تأكيد المستخدم في الشات الموثوق، وبيتمرر للجسر صراحة لكل أوردر
 * عن طريق --approved، والجسر بيسجله في job.approval. من غير --approved الجسر بيرفض يوزّع.
 *
 * أوامر:
 *   node bridge.mjs poll [--watch 100] [--no-heartbeat]   # الطلبات المستنية + نبضة
 *   node bridge.mjs plan   --id o-xxx --file plan.json    # خطة الـCEO
 *   node bridge.mjs start  --id o-xxx --text "..."        # التنفيذ بدأ (اختياري)
 *   node bridge.mjs result --id o-xxx --file result.json  # النتيجة النهائية (تنفيذ وكيل واحد)
 *   node bridge.mjs fail   --id o-xxx --text "..."        # مشكلة
 *   node bridge.mjs status                                # ملخص الجسر
 *   node bridge.mjs prune  [--days 7]                     # تنضيف أوردرات مقفولة قديمة
 *
 * أوامر التوزيع على وكلاء:
 *   node bridge.mjs dispatch --id o-xxx                   # وزّع خطوات الخطة على وكلاء (بعد الاعتماد)
 *   node bridge.mjs dispatch --all                        # وزّع كل الأوردرات المعتمدة اللي في روم مفعّل
 *   node bridge.mjs queue                                 # إيه اللي مستني توزيع / مستني وكلاء
 *   node bridge.mjs packet --id o-xxx [--step 2]          # حزمة كل خطوة جاهزة للتسليم لوكيل
 *   node bridge.mjs claim  --id o-xxx --step 2 --agent "..."   # وكيل بدأ الخطوة
 *   node bridge.mjs step-result --id o-xxx --step 2 --file r.json  # نتيجة خطوة
 *   node bridge.mjs step-fail   --id o-xxx --step 2 --text "..."   # خطوة وقفت
 *   node bridge.mjs finish --id o-xxx [--force]           # جمّع النتيجة النهائية يدوي
 */
import fs from 'node:fs';

const SB_URL = process.env.SB_URL || 'https://ycrnehsxvvgangkqxiso.supabase.co';
const SB_KEY = process.env.SB_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inljcm5laHN4dnZnYW5na3F4aXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDMxMTIsImV4cCI6MjExMTkxOTExMn0.yywjBYE_d__7A2EhAWNOIzEVrys23ZSJJzdYIhWOtkY';
const ROW = 2;
const H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
const REPO = 'https://raw.githubusercontent.com/mostafa2yman-design/Ai-Agent-office-/main/bridge.mjs';

/* ===================== سياسة التوزيع =====================
   كل روم ليها سياسة: الأدوار اللي الخطوات بتتوزّع عليها، والأدوات المسموحة لكل دور،
   وشكل التسليم المطلوب. الرومات اللي مش هنا بتشتغل زي الأول: وكيل واحد بيعمل الخطة
   وينفّذها ويكتب result. عشان نفعّل روم تانية، بنضيفلها سياسة هنا وخلاص. */
const GATES = {
    stage: 'مرحلة exec_request لوحدها مش اعتماد — الاعتماد هو تأكيد المستخدم في الشات الموثوق، وبيتمرر لكل أوردر صراحة (--approved)',
    money: 'ممنوع تمامًا: أي دفع أو شراء أو حجز أو التزام مالي بيتوقف على موافقة المستخدم في الشات',
    outbound: 'ممنوع: مفيش إيميل ولا رسالة ولا اتصال لأي حد بره من غير موافقة صريحة على النص والمستلم',
    public: 'ممنوع: مفيش نشر ولا رفع عام (سوشيال، موقع، صفحة عامة) من غير موافقة صريحة',
};

const DISPATCH = {
    boslah: {
        label: 'بوصلة',
        deliverable: 'تسليم حقيقي كملف أو لينك (تقرير Google Business Profile مثلاً): نسبة قوة البروفايل، الأرقام (مشاهدات/بحث/تفاعل/اتصالات) على فترة محددة، أي قوائم مكررة لنفس البزنس، وهوية بوصلة على الشكل النهائي. النص لوحده مش تسليم.',
        defaultRole: {
            agentId: 'bos-acc', label: 'مدير الحسابات', line: 'متابعة العملاء والطلبات والأسعار',
            tools: ['web_search', 'web_fetch', 'cloud_browser', 'google-drive:read', 'google-sheets:read'],
        },
        roles: [
            {
                agentId: 'bos-acc', label: 'مدير الحسابات', line: 'بيتابع العملاء والطلبات والأسعار ويقرا أرقام البروفايل',
                when: ['عميل', 'عملاء', 'بزنس', 'بروفايل', 'جوجل', 'ماب', 'خريطة', 'تدقيق', 'مراجعة', 'بيانات', 'أرقام', 'إحصائيات', 'مشاهدات', 'اتصالات', 'بحث', 'مكرر', 'قوائم', 'منافس', 'سوق', 'سعر', 'عرض'],
                tools: ['web_search', 'web_fetch', 'cloud_browser', 'google-drive:read', 'google-sheets:read'],
            },
            {
                agentId: 'bos-content', label: 'كاتب المحتوى', line: 'بيكتب التقارير والنصوص والتوصيات',
                when: ['محتوى', 'بوست', 'كابشن', 'نص', 'كتابة', 'سكريبت', 'تقرير', 'توصيات', 'خطة', 'ملخص', 'رسالة'],
                tools: ['web_search', 'web_fetch', 'google-docs', 'google-drive:read'],
            },
            {
                agentId: 'bos-design', label: 'مصمم الهوية', line: 'بيصمم الشكل النهائي بهوية بوصلة (لوجو، ألوان، ملفات)',
                when: ['تصميم', 'هوية', 'لوجو', 'كارت', 'كروت', 'بروفة', 'صورة', 'صور', 'انفوجرافيك', 'عرض', 'سلايد', 'pdf', 'غلاف', 'شكل'],
                tools: ['image', 'google-slides', 'google-docs', 'google-drive:write', 'google-drive:upload'],
            },
            {
                agentId: 'bos-prod', label: 'منسّق الطباعة', line: 'بيجهّز الملفات للمطبعة والتسليم',
                when: ['طباعة', 'مطبعة', 'ورق', 'مقاس', 'تشطيب', 'تسليم'],
                tools: ['google-drive:read', 'google-drive:upload'],
            },
        ],
    },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const out = (o) => process.stdout.write(JSON.stringify(o, null, 2) + '\n');
const die = (msg, code = 1) => { process.stderr.write(String(msg) + '\n'); process.exit(code); };
const argVal = (argv, flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
const clip = (s, n) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

async function readBridge() {
    const r = await fetch(`${SB_URL}/rest/v1/state?id=eq.${ROW}&select=id,data,updated_at`, { headers: H, cache: 'no-store' });
    if (!r.ok) throw new Error('read bridge failed: ' + r.status + ' ' + (await r.text()));
    const rows = await r.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    const data = row && row.data && typeof row.data === 'object' ? row.data : { v: 1, jobs: {} };
    data.jobs = data.jobs && typeof data.jobs === 'object' ? data.jobs : {};
    return { row, data };
}

// كتابة بقفل تفاؤلي: لو حد كتب في نفس اللحظة، بنعيد القراءة والدمج بدل ما نضيع كتابته
async function writeBridge(mutate, { retries = 6 } = {}) {
    for (let i = 0; i < retries; i++) {
        const { row, data } = await readBridge();
        const next = mutate(JSON.parse(JSON.stringify(data)));
        next.v = 1;
        const ts = nowIso();
        if (!row) {
            const ins = await fetch(`${SB_URL}/rest/v1/state`, {
                method: 'POST',
                headers: { ...H, Prefer: 'resolution=merge-duplicates,return=representation' },
                body: JSON.stringify([{ id: ROW, data: next, updated_at: ts }]),
            });
            if (ins.ok) return next;
            await sleep(200);
            continue;
        }
        const up = await fetch(`${SB_URL}/rest/v1/state?id=eq.${ROW}&updated_at=eq.${encodeURIComponent(row.updated_at)}`, {
            method: 'PATCH',
            headers: { ...H, Prefer: 'return=representation' },
            body: JSON.stringify({ data: next, updated_at: ts }),
        });
        if (up.ok) {
            const got = await up.json();
            if (Array.isArray(got) && got.length > 0) return next;
        }
        await sleep(200 * (i + 1));
    }
    throw new Error('write conflict: could not update the bridge row');
}

const trace = (job, text) => { job.trace = [...(job.trace || []), { at: Date.now(), text }].slice(-40); return job; };
const pendingJobs = (data) => Object.values(data.jobs || {})
    .filter((j) => j && j.id && (j.stage === 'plan_request' || j.stage === 'plan_change_request' || j.stage === 'exec_request'))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const dispatchRooms = (data) => Object.values(data.jobs || {})
    .filter((j) => j && j.id && DISPATCH[j.room] && (j.stage === 'exec_request' || j.stage === 'dispatching' || j.stage === 'error'))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

/* ===================== الأدوار ===================== */
function scoreKeys(text, keys) {
    const t = String(text || '');
    let n = 0;
    for (const k of keys || []) if (k && t.includes(k)) n++;
    return n;
}

// الدور بيتحدد بالترتيب: (١) اللي Instinct حدده في الخطة للخطوة دي، (٢) مطابقة كلمات الخطوة، (٣) الدور الافتراضي للروم
function resolveRole(job, policy, text, hint) {
    const pool = Array.isArray(job.pool) ? job.pool : [];
    const hires = Array.isArray(job.plan && job.plan.hires) ? job.plan.hires : [];
    const byId = (id) => policy.roles.find((r) => r.agentId === id) || null;
    if (hint && (hint.agentId || hint.role || hint.name)) {
        const pol = hint.agentId ? byId(hint.agentId) : null;
        const poolHit = hint.agentId ? pool.find((a) => a.id === hint.agentId) : null;
        const hireHit = hint.agentId ? hires.find((h) => h.agentId === hint.agentId) : null;
        const fallback = pol || policy.defaultRole;
        return {
            agentId: hint.agentId || (pol && pol.agentId) || '',
            agentName: (poolHit && poolHit.name) || (hireHit && hireHit.name) || fallback.label,
            role: hint.role || (poolHit && poolHit.name) || (hireHit && hireHit.name) || fallback.label,
            roleLine: (poolHit && poolHit.role) || (hireHit && hireHit.role) || fallback.line,
            tools: (fallback && fallback.tools) || policy.defaultRole.tools,
        };
    }
    let best = null;
    let bestScore = 0;
    for (const r of policy.roles) {
        const sc = scoreKeys(text, r.when);
        if (sc > bestScore) { best = r; bestScore = sc; }
    }
    const chosen = best || policy.defaultRole;
    const poolHit = pool.find((a) => a.id === chosen.agentId) || hires.find((h) => h.agentId === chosen.agentId);
    return {
        agentId: chosen.agentId || '',
        agentName: (poolHit && poolHit.name) || chosen.label,
        role: (poolHit && poolHit.name) || chosen.label,
        roleLine: (poolHit && poolHit.role) || chosen.line,
        tools: chosen.tools || policy.defaultRole.tools,
    };
}

function stepPacket(job, step) {
    const policy = DISPATCH[job.room];
    const label = (job.roomName || (policy && policy.label) || job.room || '');
    return {
        orderId: job.id,
        room: job.room,
        roomName: label,
        orderText: clip(job.text || '', 1200),
        brief: clip(job.about || '', 400),
        step: step.i,
        of: (job.steps || []).length,
        text: step.text,
        role: step.role,
        roleLine: step.roleLine || '',
        agentId: step.agentId || '',
        agentName: step.agentName || step.role,
        taskName: label + ' · ' + step.role + ' · ' + job.id + ' #' + step.i,
        deliverable: policy ? policy.deliverable : '',
        tools: step.tools || [],
        gates: GATES,
        setup: 'curl -sO ' + REPO + '   # نجيب الجسر في الساندبوكس بتاعك (محتاج node)',
        approval: job.approval ? job.approval : null,
        claim: 'node bridge.mjs claim --id ' + job.id + ' --step ' + step.i + ' --agent "<اسم الوكيل اللي شغال>"',
        writeBack: 'node bridge.mjs step-result --id ' + job.id + ' --step ' + step.i + ' --file r.json',
        resultShape: {
            summary: 'اللي اتعمل في الخطوة دي بالظبط (نص)',
            points: ['تفصيلة ١', 'تفصيلة ٢'],
            link: 'https://… لينك التسليم لو فيه (درايف مثلًا)',
            linkLabel: 'افتح تسليم الخطوة',
            performed: ['لو عملت فعل محجوز اكتبه هنا: money / outbound / public'],
            needsApproval: ['حاجة محتاجة موافقة المستخدم قبل ما تتنفذ'],
        },
    };
}

/* ===================== تجميع النتيجة ===================== */
function assemble(job, { force = false } = {}) {
    const steps = Array.isArray(job.steps) ? job.steps : [];
    if (!steps.length) return false;
    const done = steps.filter((s) => s.status === 'done');
    const failed = steps.filter((s) => s.status === 'failed');
    const waiting = steps.filter((s) => s.status !== 'done' && s.status !== 'failed');
    if (failed.length) {
        job.stage = 'error';
        job.error = 'الخطوة ' + failed.map((s) => s.i).join('، ') + ' وقفت (' + (failed[0].role || '') + '): ' + clip(failed[0].error || 'من غير سبب مكتوب', 200);
        trace(job, 'التوزيع وقف على خطوة ' + failed[0].i);
        return false;
    }
    if (waiting.length && !force) return false;
    const points = [];
    for (const s of done) {
        points.push((s.agentName || s.role) + ': ' + clip(s.result && s.result.summary, 170));
        for (const p of ((s.result && s.result.points) || []).slice(0, 3)) points.push('• ' + clip(p, 150));
    }
    const withLink = done.filter((s) => s.result && s.result.link).pop();
    const needs = [...new Set(done.flatMap((s) => (s.result && s.result.needsApproval) || []))];
    job.result = {
        summary: 'خلصت ' + done.length + ' من ' + steps.length + ' خطوة على وكلاء Instinct حقيقيين (' + [...new Set(steps.map((s) => s.role))].join(' · ') + ') والنتيجة اتجمعت من شغلهم.',
        points: points.slice(0, 12),
        link: withLink ? withLink.result.link : undefined,
        linkLabel: withLink ? (withLink.result.linkLabel || 'افتح التسليم') : undefined,
        pendingApproval: needs.length ? needs : undefined,
    };
    job.resultAt = Date.now();
    job.stage = 'result_ready';
    job.error = undefined;
    trace(job, 'كل الخطوات خلصت — النتيجة اتجمّعت ومستنية اعتماد استلامك');
    return true;
}

/* ===================== أوامر الجسر ===================== */
async function heartbeat(extra = {}) {
    return writeBridge((d) => ({ ...d, ...extra, heartbeat: nowIso(), worker: 'instinct-bridge', intervalMin: d.intervalMin || 5 }));
}

async function cmdPoll(argv) {
    const watchRaw = argVal(argv, '--watch');
    const watchSec = watchRaw ? Math.min(110, Math.max(0, Number(watchRaw) || 0)) : 0;
    const beat = !argv.includes('--no-heartbeat');
    const started = Date.now();
    let data;
    let lastBeat = 0;
    for (;;) {
        if (beat && Date.now() - lastBeat > 20000) { data = await heartbeat(); lastBeat = Date.now(); }
        else data = (await readBridge()).data;
        const pending = pendingJobs(data);
        if (pending.length || !watchSec || Date.now() - started >= watchSec * 1000) {
            const dispatchable = dispatchRooms(data).map((j) => ({
                id: j.id, room: j.room, roomName: j.roomName, stage: j.stage,
                needsDispatch: j.stage === 'exec_request',
                steps: (j.steps || []).map((s) => ({ i: s.i, status: s.status, role: s.role, roleLine: s.roleLine, agentName: s.agentName })),
            }));
            out({
                ok: true, now: nowIso(), bridgeHeartbeat: data.heartbeat, intervalMin: data.intervalMin || 5,
                pendingCount: pending.length, pending,
                dispatch: dispatchable,
                jobs: Object.fromEntries(Object.values(data.jobs || {}).map((j) => [j.id, { stage: j.stage, roomName: j.roomName, updatedAt: j.updatedAt }])),
                hint: pending.length || dispatchable.some((j) => j.needsDispatch)
                    ? 'اقرا كل job: plan_request = اكتب خطة بـ plan · plan_change_request = المستخدم طالب تعديل، اقرا planMode (regenerate = خطة جديدة من الصفر · modify = عدّل على الخطة حسب changeNotes · alternative = طريق تاني خالص لنفس الهدف · accumulate = اعتبر كل changeNotes متراكمة وأعد التفكير) واكتب الخطة بـ plan · exec_request في روم فيها توزيع (بوصلة) = مش اعتماد بحد ذاته: لازم تأكيد المستخدم في الشات الموثوق لكل أوردر، وبعدها node bridge.mjs dispatch --id X --approved "<إشارة الاعتماد>" ثم وزّع كل packet على وكيل Instinct حقيقي بـ packet --id X · exec_request في روم تانية = نفّذ انت واكتب النتيجة بـ result.'
                    : 'مفيش شغل مستني. سجّل النبضة واقفل من غير تقرير.',
            });
            return;
        }
        await sleep(5000);
    }
}

function readJson(file, label) {
    if (!file) die(`محتاج --file ${label}.json`);
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { die('مش لاقي الملف ' + file + ': ' + e.message); }
    try { return JSON.parse(raw); } catch (e) { die('JSON غلط في ' + file + ': ' + e.message); }
}

function normStep(s) {
    if (typeof s === 'string') return s.trim() ? { text: s.trim() } : null;
    if (s && typeof s === 'object' && s.text) {
        return {
            text: String(s.text).trim(),
            role: s.role ? String(s.role) : '',
            agentId: s.agentId ? String(s.agentId) : '',
            name: s.name ? String(s.name) : '',
        };
    }
    return null;
}

async function cmdPlan(argv) {
    const id = argVal(argv, '--id');
    if (!id) die('محتاج --id <orderId>');
    const plan = readJson(argVal(argv, '--file'), 'plan');
    const rawSteps = Array.isArray(plan.steps) ? plan.steps.map(normStep) : [];
    if (!rawSteps.length || rawSteps.some((s) => !s || !s.text)) {
        die('الخطة لازم يكون فيها steps: مصفوفة نصوص (أو { text, role }) مش فاضية');
    }
    const clean = {
        steps: rawSteps.map((s) => s.text).slice(0, 12),
        roles: rawSteps.slice(0, 12).map((s) => (s.role || s.agentId || s.name ? { role: s.role || '', agentId: s.agentId || '', name: s.name || '' } : null)),
        hires: Array.isArray(plan.hires) ? plan.hires.filter((h) => h && h.name).map((h) => ({
            agentId: String(h.agentId || ''), name: String(h.name), role: String(h.role || ''), reason: String(h.reason || ''),
        })) : [],
        shared: Array.isArray(plan.shared) ? plan.shared.filter((s) => s && s.officeName).map((s) => ({
            officeId: String(s.officeId || ''), officeName: String(s.officeName), line: String(s.line || ''),
        })) : [],
        assign: Array.isArray(plan.assign) ? plan.assign.filter((a) => a && a.name).map((a) => ({ name: String(a.name), line: String(a.line || '') })) : [],
        note: plan.note ? String(plan.note) : undefined,
    };
    const data = await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id + ' على الجسر');
        if (job.stage === 'closed') throw new Error('الأوردر ' + id + ' مقفول — مينفعش تكتبله خطة');
        if (job.stage === 'canceled') throw new Error('الأوردر ' + id + ' ملغي — مينفعش تكتبله خطة');
        const mode = job.stage === 'plan_change_request' ? (job.planMode || 'modify') : null;
        const notes = Array.isArray(job.changeNotes) ? job.changeNotes.map((n) => n.note).filter(Boolean) : [];
        const lastNote = notes.length ? notes[notes.length - 1] : '';
        job.plan = clean;
        job.planAt = Date.now();
        job.stage = 'plan_ready';
        job.planMode = undefined;
        job.error = undefined;
        job.steps = undefined;
        const MODE_AR = { regenerate: 'خطة جديدة من الصفر', modify: 'تعديل على الخطة', alternative: 'خطة بديلة', accumulate: 'إعادة تفكير في ' + notes.length + ' ملاحظة متراكمة' };
        trace(job, mode
            ? 'Instinct كتب ' + (MODE_AR[mode] || 'خطة جديدة') + (lastNote ? ' — ملاحظتك: ' + lastNote : '') + ' · ' + clean.steps.length + ' خطوة' + (clean.hires.length ? ' · تعيين ' + clean.hires.length : '')
            : 'Instinct كتب الخطة (' + clean.steps.length + ' خطوة' + (clean.hires.length ? ' · تعيين ' + clean.hires.length : '') + ')');
        return d;
    });
    out({ ok: true, id, stage: 'plan_ready', steps: clean.steps.length, hires: clean.hires.length, bridgeHeartbeat: data.heartbeat });
}

async function cmdDispatch(argv) {
    const all = argv.includes('--all');
    const id = argVal(argv, '--id');
    const stepArg = Number(argVal(argv, '--step') || 0);
    const approved = argVal(argv, '--approved');
    if (!id && !all) die('محتاج --id <orderId> أو --all');
    const report = [];
    const data = await writeBridge((d) => {
        const ids = all ? Object.keys(d.jobs) : [id];
        for (const jid of ids) {
            const job = d.jobs[jid];
            if (!job) { if (!all) throw new Error('مفيش أوردر بالمعرّف ' + jid + ' على الجسر'); continue; }
            const policy = DISPATCH[job.room];
            if (!policy) {
                if (!all) throw new Error('روم «' + (job.room || '?') + '» لسه مفيش فيها توزيع على وكلاء — الجسر بيسلّمها لوكيل واحد زي الأول');
                continue;
            }
            // إعادة طابور خطوة واحدة (بعد ما وقفت مثلًا)
            if (stepArg && (job.stage === 'dispatching' || job.stage === 'error')) {
                const st = (job.steps || []).find((s) => s.i === stepArg);
                if (!st) throw new Error('مفيش خطوة رقم ' + stepArg + ' في الأوردر ' + jid);
                st.status = 'queued';
                st.error = undefined;
                st.claimedBy = undefined;
                st.startedAt = undefined;
                st.doneAt = undefined;
                job.stage = 'dispatching';
                job.error = undefined;
                trace(job, 'الخطوة ' + st.i + ' رجعت الطابور تاني');
                report.push({ id: jid, requeued: st.i });
                continue;
            }
            if (job.stage === 'dispatching') { if (!all) throw new Error('الأوردر ' + jid + ' متوزّع خلاص — استخدم --step N لإعادة خطوة'); continue; }
            if (job.stage !== 'exec_request') {
                if (!all) throw new Error('الأوردر في مرحلة ' + job.stage + ' — التوزيع بيبدأ بعد اعتماد المستخدم للخطة (exec_request) بس');
                continue;
            }
            if (!approved) {
                if (!all) throw new Error('مفيش اعتماد موثوق على الأوردر ' + jid + '. مرحلة exec_request لوحدها مش اعتماد (المفتاح العام في كود الموقع، فأي حد يقدر يكتبها).\n'
                    + 'محتاج تأكيد المستخدم نفسه في الشات الموثوق، وبعدها نادي: node bridge.mjs dispatch --id ' + jid + ' --approved "المستخدم أكد في واتساب: نفّذ أوردر ' + jid + ' — <وقت/اقتباس>"');
                continue;
            }
            const plan = job.plan || {};
            const texts = Array.isArray(plan.steps) ? plan.steps : [];
            if (!texts.length) { if (!all) throw new Error('مفيش خطة على الأوردر ' + jid); continue; }
            const roles = Array.isArray(plan.roles) ? plan.roles : [];
            job.steps = texts.map((text, i) => {
                const r = resolveRole(job, policy, text, roles[i]);
                return {
                    i: i + 1, text, role: r.role, roleLine: r.roleLine, agentId: r.agentId, agentName: r.agentName, tools: r.tools,
                    status: 'queued', queuedAt: Date.now(),
                };
            });
            job.approvedAt = job.approvedAt || job.updatedAt || Date.now();
            job.approval = { by: 'user', via: 'chat', note: String(approved).slice(0, 240), at: Date.now() };
            job.dispatchAt = Date.now();
            job.stage = 'dispatching';
            job.error = undefined;
            trace(job, 'الجسر وزّع ' + job.steps.length + ' خطوة على وكلاء: ' + job.steps.map((s) => s.role).join(' · '));
            report.push({ id: jid, steps: job.steps.map((s) => ({ i: s.i, role: s.role, roleLine: s.roleLine, agentName: s.agentName, tools: s.tools })) });
        }
        return d;
    });
    out({ ok: true, dispatched: report, bridgeHeartbeat: data.heartbeat });
}

async function cmdQueue() {
    const { data } = await readBridge();
    const rows = dispatchRooms(data).map((j) => ({
        id: j.id, room: j.room, roomName: j.roomName, stage: j.stage,
        needsDispatch: j.stage === 'exec_request',
        steps: (j.steps || []).map((s) => ({ i: s.i, status: s.status, role: s.role, roleLine: s.roleLine, agentName: s.agentName, claimedBy: s.claimedBy, text: clip(s.text, 90) })),
    }));
    out({ ok: true, count: rows.length, jobs: rows });
}

async function cmdPacket(argv) {
    const id = argVal(argv, '--id');
    const only = Number(argVal(argv, '--step') || 0);
    if (!id) die('محتاج --id <orderId>');
    const { data } = await readBridge();
    const job = data.jobs[id];
    if (!job) die('مفيش أوردر بالمعرّف ' + id);
    if (!DISPATCH[job.room]) die('روم «' + (job.room || '?') + '» مفيش فيها توزيع على وكلاء');
    const steps = (job.steps || []).filter((s) => (only ? s.i === only : s.status === 'queued'));
    if (!steps.length) {
        out({ ok: true, id, stage: job.stage, packets: [], note: only ? 'الخطوة دي مش في الطابور' : 'مفيش خطوات مستنية توزيع (يا إما لسه ما اتوزّعتش بـ dispatch، يا إما كلها بدأت)' });
        return;
    }
    out({ ok: true, id, stage: job.stage, packets: steps.map((s) => stepPacket(job, s)) });
}

async function cmdClaim(argv) {
    const id = argVal(argv, '--id');
    const step = Number(argVal(argv, '--step'));
    const by = argVal(argv, '--agent') || 'وكيل Instinct';
    if (!id || !step) die('محتاج --id <orderId> --step <رقم الخطوة> [--agent "اسم الوكيل"]');
    await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        const st = (job.steps || []).find((s) => s.i === step);
        if (!st) throw new Error('مفيش خطوة رقم ' + step + ' في الأوردر ' + id);
        if (st.status === 'done') throw new Error('الخطوة ' + step + ' خلصت خلاص');
        st.status = 'running';
        st.claimedBy = String(by).slice(0, 80);
        st.startedAt = Date.now();
        if (job.stage === 'error') job.stage = 'dispatching';
        trace(job, 'الخطوة ' + step + ' (' + st.role + ') بدأت على ' + st.claimedBy);
        return d;
    });
    out({ ok: true, id, step, status: 'running', agent: by });
}

const GATED = ['money', 'outbound', 'public'];

async function cmdStepResult(argv) {
    const id = argVal(argv, '--id');
    const step = Number(argVal(argv, '--step'));
    if (!id || !step) die('محتاج --id <orderId> --step <رقم الخطوة> --file r.json');
    const res = readJson(argVal(argv, '--file'), 'step result');
    if (!res.summary || typeof res.summary !== 'string') die('نتيجة الخطوة لازم يكون فيها summary (نص)');
    const performed = Array.isArray(res.performed) ? res.performed.map(String).filter((p) => GATED.includes(p)) : [];
    if (performed.length && !(res.approval && res.approval.by)) {
        die('الخطوة دي عملت فعل محجوز (' + performed.join(', ') + '). ممنوع أي فلوس أو رسائل بره أو نشر من غير موافقة المستخدم.\n'
            + 'شيل الفعل من النتيجة، أو حطّ الموافقة في الحقل approval: { by: "user", at: "…", note: "موافقته على إيه بالظبط" } — والموافقة لازم تكون جاية من المستخدم في الشات، مش منك.');
    }
    const clean = {
        summary: clip(String(res.summary), 1200),
        points: Array.isArray(res.points) ? res.points.map((p) => clip(String(p), 300)).slice(0, 12) : [],
        link: res.link ? String(res.link) : undefined,
        linkLabel: res.linkLabel ? String(res.linkLabel) : undefined,
        needsApproval: Array.isArray(res.needsApproval) ? res.needsApproval.map((p) => clip(String(p), 200)).slice(0, 8) : [],
        performed: performed.length ? performed : undefined,
        approval: performed.length ? { by: String(res.approval.by), at: res.approval.at ? String(res.approval.at) : nowIso(), note: res.approval.note ? String(res.approval.note) : '' } : undefined,
        notes: res.notes ? clip(String(res.notes), 600) : undefined,
    };
    const data = await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        if (job.stage === 'closed' || job.stage === 'canceled') throw new Error('الأوردر ' + id + ' مقفول/ملغي — مش بنكتب عليه');
        const st = (job.steps || []).find((s) => s.i === step);
        if (!st) throw new Error('مفيش خطوة رقم ' + step + ' في الأوردر ' + id);
        st.status = 'done';
        st.result = clean;
        st.doneAt = Date.now();
        st.error = undefined;
        trace(job, 'الخطوة ' + step + ' (' + st.role + ') خلصت على ' + (st.claimedBy || 'وكيل Instinct'));
        assemble(job);
        return d;
    });
    const job = data.jobs[id];
    out({ ok: true, id, step, status: 'done', jobStage: job.stage, remaining: (job.steps || []).filter((s) => s.status !== 'done').length, bridgeHeartbeat: data.heartbeat });
}

async function cmdStepFail(argv) {
    const id = argVal(argv, '--id');
    const step = Number(argVal(argv, '--step'));
    const text = argVal(argv, '--text') || 'الخطوة وقفت';
    if (!id || !step) die('محتاج --id <orderId> --step <رقم الخطوة> --text "السبب"');
    const data = await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        const st = (job.steps || []).find((s) => s.i === step);
        if (!st) throw new Error('مفيش خطوة رقم ' + step + ' في الأوردر ' + id);
        st.status = 'failed';
        st.error = clip(String(text), 400);
        st.doneAt = Date.now();
        trace(job, 'الخطوة ' + step + ' (' + st.role + ') وقفت: ' + st.error);
        assemble(job);
        return d;
    });
    out({ ok: true, id, step, status: 'failed', jobStage: data.jobs[id].stage });
}

async function cmdFinish(argv) {
    const id = argVal(argv, '--id');
    const force = argv.includes('--force');
    if (!id) die('محتاج --id <orderId>');
    const data = await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        if (job.stage === 'closed' || job.stage === 'canceled') throw new Error('الأوردر ' + id + ' مقفول/ملغي');
        const ok = assemble(job, { force });
        if (!ok && !force) throw new Error('لسه فيه خطوات ما خلصتش — استنى نتايجها، أو اكتب --force لو عايز تجمّع اللي خلص بس');
        return d;
    });
    out({ ok: true, id, stage: data.jobs[id].stage, result: data.jobs[id].result });
}

async function cmdStart(argv) {
    const id = argVal(argv, '--id');
    const text = argVal(argv, '--text') || 'التنفيذ بدأ';
    if (!id) die('محتاج --id <orderId>');
    await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        job.stage = 'executing';
        trace(job, text);
        return d;
    });
    out({ ok: true, id, stage: 'executing' });
}

async function cmdResult(argv) {
    const id = argVal(argv, '--id');
    if (!id) die('محتاج --id <orderId>');
    const res = readJson(argVal(argv, '--file'), 'result');
    if (!res.summary || typeof res.summary !== 'string') die('النتيجة لازم يكون فيها summary (نص)');
    const clean = {
        summary: String(res.summary).trim(),
        points: Array.isArray(res.points) ? res.points.map((p) => String(p)).slice(0, 12) : [],
        link: res.link ? String(res.link) : undefined,
        linkLabel: res.linkLabel ? String(res.linkLabel) : undefined,
        pendingApproval: Array.isArray(res.pendingApproval) ? res.pendingApproval.map((p) => String(p)).slice(0, 8) : undefined,
    };
    const data = await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        if (job.stage === 'closed') throw new Error('الأوردر ' + id + ' مقفول');
        if (job.stage === 'canceled') throw new Error('الأوردر ' + id + ' ملغي');
        job.result = clean;
        job.resultAt = Date.now();
        job.stage = 'result_ready';
        job.error = undefined;
        trace(job, 'Instinct سلّم النتيجة — مستنية اعتماد استلامك');
        return d;
    });
    out({ ok: true, id, stage: 'result_ready', bridgeHeartbeat: data.heartbeat });
}

async function cmdFail(argv) {
    const id = argVal(argv, '--id');
    const text = argVal(argv, '--text') || 'حصلت مشكلة في التنفيذ';
    if (!id) die('محتاج --id <orderId>');
    await writeBridge((d) => {
        const job = d.jobs[id];
        if (!job) throw new Error('مفيش أوردر بالمعرّف ' + id);
        job.stage = 'error';
        job.error = text;
        trace(job, 'توقف: ' + text);
        return d;
    });
    out({ ok: true, id, stage: 'error' });
}

async function cmdStatus() {
    const { data } = await readBridge();
    out({
        heartbeat: data.heartbeat, intervalMin: data.intervalMin || 5,
        jobs: Object.values(data.jobs || {}).map((j) => ({
            id: j.id, stage: j.stage, room: j.room, roomName: j.roomName, text: (j.text || '').slice(0, 80),
            createdAt: j.createdAt, planAt: j.planAt, dispatchAt: j.dispatchAt, resultAt: j.resultAt, closedAt: j.closedAt,
            steps: (j.steps || []).map((s) => ({ i: s.i, status: s.status, role: s.role, roleLine: s.roleLine, agentName: s.agentName })),
        })),
    });
}

async function cmdPrune(argv) {
    const days = Number(argVal(argv, '--days') || 7);
    const cutoff = Date.now() - days * 86400000;
    const data = await writeBridge((d) => {
        for (const [id, j] of Object.entries(d.jobs)) {
            const closedAt = j.closedAt || j.updatedAt || 0;
            if (j.stage === 'closed' && closedAt && closedAt < cutoff) delete d.jobs[id];
        }
        return d;
    });
    out({ ok: true, kept: Object.keys(data.jobs).length });
}

const [, , cmd, ...rest] = process.argv;
const table = {
    poll: cmdPoll, plan: cmdPlan, start: cmdStart, result: cmdResult, fail: cmdFail, status: cmdStatus, prune: cmdPrune,
    dispatch: cmdDispatch, queue: cmdQueue, packet: cmdPacket, claim: cmdClaim, 'step-result': cmdStepResult, 'step-fail': cmdStepFail, finish: cmdFinish,
};
if (!table[cmd]) die('أمر غير معروف: ' + (cmd || '(فاضي)') + '\nالأوامر: ' + Object.keys(table).join(', '));
try { await table[cmd](rest); } catch (e) { die('خطأ: ' + (e && e.message ? e.message : e)); }
