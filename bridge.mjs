#!/usr/bin/env node
/**
 * جسر مكتب الوكلاء — الأداة اللي وكيل Instinct بيشغّلها.
 *
 * الجسر صف تاني (id=2) في جدول state على Supabase:
 *   state.data.jobs[orderId] = { stage, plan, result, trace, ... }
 * الوكيل بيقرا منه الطلبات اللي مستنية شغل وبيعيد كتابة الخطة/النتيجة فيه.
 * الصف ١ (id=1) ملك الواجهة: الوكيل عمره ما بيكتبه.
 *
 * أوامر:
 *   node bridge.mjs poll [--watch 100] [--no-heartbeat]   # الطلبات المستنية + نبضة
 *   node bridge.mjs plan   --id o-xxx --file plan.json    # خطة الـCEO
 *   node bridge.mjs start  --id o-xxx --text "..."        # التنفيذ بدأ (اختياري)
 *   node bridge.mjs result --id o-xxx --file result.json  # النتيجة النهائية
 *   node bridge.mjs fail   --id o-xxx --text "..."        # مشكلة
 *   node bridge.mjs status                                # ملخص الجسر
 *   node bridge.mjs prune  [--days 7]                     # تنضيف أوردرات مقفولة قديمة
 */
import fs from 'node:fs';

const SB_URL = process.env.SB_URL || 'https://ycrnehsxvvgangkqxiso.supabase.co';
const SB_KEY = process.env.SB_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inljcm5laHN4dnZnYW5na3F4aXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDMxMTIsImV4cCI6MjExMTkxOTExMn0.yywjBYE_d__7A2EhAWNOIzEVrys23ZSJJzdYIhWOtkY';
const ROW = 2;
const H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const out = (o) => process.stdout.write(JSON.stringify(o, null, 2) + '\n');
const die = (msg, code = 1) => { process.stderr.write(String(msg) + '\n'); process.exit(code); };
const argVal = (argv, flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };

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
            out({
                ok: true, now: nowIso(), bridgeHeartbeat: data.heartbeat, intervalMin: data.intervalMin || 5,
                pendingCount: pending.length, pending,
                jobs: Object.fromEntries(Object.values(data.jobs || {}).map((j) => [j.id, { stage: j.stage, roomName: j.roomName, updatedAt: j.updatedAt }])),
                hint: pending.length
                    ? 'اقرا كل job: plan_request = اكتب خطة بـ plan · plan_change_request = المستخدم طالب تعديل، اقرا planMode (regenerate = خطة جديدة من الصفر · modify = عدّل على الخطة حسب changeNotes · alternative = طريق تاني خالص لنفس الهدف · accumulate = اعتبر كل changeNotes متراكمة وأعد التفكير) واكتب الخطة بـ plan · exec_request = نفّذ الشغل واكتب النتيجة بـ result.'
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

async function cmdPlan(argv) {
    const id = argVal(argv, '--id');
    if (!id) die('محتاج --id <orderId>');
    const plan = readJson(argVal(argv, '--file'), 'plan');
    if (!Array.isArray(plan.steps) || !plan.steps.length || plan.steps.some((s) => typeof s !== 'string' || !s.trim())) {
        die('الخطة لازم يكون فيها steps: مصفوفة نصوص مش فاضية');
    }
    const clean = {
        steps: plan.steps.map((s) => String(s).trim()).slice(0, 12),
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
        const MODE_AR = { regenerate: 'خطة جديدة من الصفر', modify: 'تعديل على الخطة', alternative: 'خطة بديلة', accumulate: 'إعادة تفكير في ' + notes.length + ' ملاحظة متراكمة' };
        trace(job, mode
            ? 'Instinct كتب ' + (MODE_AR[mode] || 'خطة جديدة') + (lastNote ? ' — ملاحظتك: ' + lastNote : '') + ' · ' + clean.steps.length + ' خطوة' + (clean.hires.length ? ' · تعيين ' + clean.hires.length : '')
            : 'Instinct كتب الخطة (' + clean.steps.length + ' خطوة' + (clean.hires.length ? ' · تعيين ' + clean.hires.length : '') + ')');
        return d;
    });
    out({ ok: true, id, stage: 'plan_ready', steps: clean.steps.length, hires: clean.hires.length, bridgeHeartbeat: data.heartbeat });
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
            id: j.id, stage: j.stage, roomName: j.roomName, text: (j.text || '').slice(0, 80),
            createdAt: j.createdAt, planAt: j.planAt, resultAt: j.resultAt, closedAt: j.closedAt,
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
const table = { poll: cmdPoll, plan: cmdPlan, start: cmdStart, result: cmdResult, fail: cmdFail, status: cmdStatus, prune: cmdPrune };
if (!table[cmd]) die('أمر غير معروف: ' + (cmd || '(فاضي)') + '\nالأوامر: ' + Object.keys(table).join(', '));
try { await table[cmd](rest); } catch (e) { die('خطأ: ' + (e && e.message ? e.message : e)); }
