import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Closing, FileCard, Group, Header, useFileContext, useLiveItems, useLocalState, useWakeAgent } from '@instinct/files';
import { Agent, RoomDef, W, D, baseRooms, hireCandidates, newOffice, palette } from './data';
import { World, roomBounds, roomOrigin, worldBounds } from './scene';

const SHOW_OWNER_TOOLS_FOR_RENDER = false;

type Task = { title: string; status: string; source: string; due?: string; detail?: string };
type Brief = { status?: string; text?: string };
type AgentData = { id: string; tasks?: Task[]; briefing?: Brief; questions?: { text: string; since?: string }[] };
type Meta = { id: string; asofLabel?: string; asofIso?: string; sources?: string[] };
const STATUS: Record<string, string> = { todo: 'To do', doing: 'In progress', done: 'Done', blocked: 'Waiting for you', ongoing: 'Ongoing', idle: 'Nothing open' };
const SOURCE: Record<string, string> = { sheet: 'Your sheet', orders: 'Orders sheet', chat: 'Your chat', note: 'Earlier note', demo: 'Placeholder' };

type Cam = { x: number; y: number; s: number };
type Extra = { id: string; name: string; accent: string; desks: number };

function fitBounds(b: { x0: number; x1: number; y0: number; y1: number }, w: number, h: number, margin = 0.9): Cam {
    const s = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0)) * margin;
    return { s, x: w / 2 - s * (b.x0 + b.x1) / 2, y: h / 2 - s * (b.y0 + b.y1) / 2 };
}

function OrderBox({ roomName, ceoId, ceoName, onAgain }: { roomName: string; ceoId: string; ceoName: string; onAgain: () => void }) {
    const wake = useWakeAgent();
    const [text, setText] = useState('');
    const finished = ['accepted', 'forbidden', 'invalid', 'conflict', 'unavailable'].includes(wake.status);
    const send = () => {
        const t = text.trim();
        if (!t && !wake.canRetry) return;
        if (wake.canRetry) { void wake.retry(); return; }
        void wake.wakeAgent({ content: { type: 'agents-office.order', office: roomName, ceoId, ceo: ceoName, text: t } });
    };
    return <div className="of-order">
        <h4 className="of-h">Give {ceoName} an order</h4>
        <textarea className="of-input of-ta" rows={3} maxLength={1500} value={text} disabled={wake.busy || finished} placeholder="Write the order for this office" onChange={(e) => setText(e.target.value)} />
        <button type="button" className="of-add" disabled={wake.busy || wake.retryAfterMs > 0 || finished || (!text.trim() && !wake.canRetry)} onClick={send}>
            {wake.busy ? 'Sending...' : wake.status === 'accepted' ? 'Sent to your agent' : wake.canRetry ? 'Retry' : 'Send order'}
        </button>
        <p className="of-sub" role="status">{wake.message || 'This sends your order to your agent, who passes it to this CEO and the team.'}</p>
        {wake.status === 'accepted' && <button type="button" className="of-link" onClick={onAgain}>Write another order</button>}
    </div>;
}

function ageText(iso?: string, now = Date.now()) {
    if (!iso) return { text: 'not loaded', old: true };
    const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
    const text = m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago';
    return { text, old: m > 40 };
}

export function App() {
    const { isOwnerUser } = useFileContext();
    const owner = isOwnerUser || SHOW_OWNER_TOOLS_FOR_RENDER;
    const [extras, setExtras, saved] = useLocalState<Extra[]>('extra-offices.v1', []);
    const taskItems = useLiveItems('agent-tasks') as unknown as AgentData[];
    const metaItems = useLiveItems('feed-meta') as unknown as Meta[];
    const meta = metaItems[0];
    const dataById = useMemo(() => Object.fromEntries(taskItems.map((it) => [it.id, it])), [taskItems]);
    const tasksOf = (id: string): Task[] => dataById[id]?.tasks || [];
    const [hireState, setHireState, hireSaved] = useLocalState<Record<string, string>>('hires.v1', {});
    const hireStatus = (id: string) => (hireCandidates[id] ? hireState[id] || 'pending' : 'none');
    const rooms: RoomDef[] = useMemo(() => [...baseRooms.map((r) => (hireCandidates[r.id] && hireState[r.id] === 'approved' ? { ...r, agents: [...r.agents, hireCandidates[r.id].agent] } : r)), ...extras.map((e) => newOffice(e.id, e.name, e.accent, e.desks))], [extras, hireState]);
    const hires: Record<string, boolean> = useMemo(() => Object.fromEntries(Object.keys(hireCandidates).map((id) => [id, hireStatus(id) === 'pending'])), [hireState]);

    const boxRef = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ w: 1000, h: 640 });
    const [cam, setCam] = useState<Cam>(() => fitBounds(worldBounds(baseRooms.length), 1000, 640, 0.98));
    const [anim, setAnim] = useState(true);
    const [sel, setSel] = useState<string | null>(null);
    const [focus, setFocus] = useState<string | null>(null);
    const [tick, setTick] = useState(0);
    const [orderKey, setOrderKey] = useState(0);
    const camRef = useRef(cam);
    camRef.current = cam;
    const sizeRef = useRef(size);
    sizeRef.current = size;
    const inited = useRef(false);

    useEffect(() => {
        const el = boxRef.current;
        if (!el) return;
        const apply = () => {
            const r = el.getBoundingClientRect();
            setSize({ w: r.width, h: r.height });
            if (!inited.current && r.width > 0) { inited.current = true; setAnim(false); setCam(fitBounds(worldBounds(baseRooms.length), r.width, r.height, 0.98)); setTimeout(() => setAnim(true), 50); }
        };
        apply();
        const ro = new ResizeObserver(apply);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => { const t = setInterval(() => setTick((v) => v + 1), 4000); return () => clearInterval(t); }, []);

    const zoomBy = (k: number, cx = sizeRef.current.w / 2, cy = sizeRef.current.h / 2) => {
        const c = camRef.current;
        const s = Math.max(0.18, Math.min(3, c.s * k));
        const kk = s / c.s;
        setCam({ s, x: cx - (cx - c.x) * kk, y: cy - (cy - c.y) * kk });
    };

    useEffect(() => {
        const el = boxRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const r = el.getBoundingClientRect();
            setAnim(false);
            zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const moved = useRef(0);
    const pinch = useRef(0);
    const onDown = (e: React.PointerEvent) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved.current = 0;
        setAnim(false);
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        if (pointers.current.size === 2) { const [a, b] = [...pointers.current.values()]; pinch.current = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const onMove = (e: React.PointerEvent) => {
        const p = pointers.current.get(e.pointerId);
        if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved.current += Math.abs(dx) + Math.abs(dy);
        if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            const r = boxRef.current!.getBoundingClientRect();
            if (pinch.current > 0) zoomBy(dist / pinch.current, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
            pinch.current = dist;
        } else {
            setCam((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
        }
    };
    const onUp = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); pinch.current = 0; };

    const fitAll = () => { setAnim(true); setFocus(null); setCam(fitBounds(worldBounds(rooms.length), size.w, size.h, 0.98)); };
    const focusRoom = (i: number) => {
        const [ox, oy] = roomOrigin(i);
        setAnim(true); setFocus(rooms[i].id);
        setCam(fitBounds(roomBounds(ox, oy), size.w, size.h, 0.92));
    };

    const agents: Agent[] = useMemo(() => [...rooms.flatMap((r) => r.agents), { id: 'you', name: 'Mostafa Ayman', role: 'Founder & CEO', skin: '', hair: '', shirt: '', tasks: [] }], [rooms]);
    const picked = agents.find((a) => a.id === sel) || null;
    const pickedRoom = picked ? rooms.find((r) => r.agents.some((a) => a.id === picked.id)) : null;
    const pickedIdx = picked ? agents.findIndex((a) => a.id === picked.id) : 0;
    const onPick = (id: string) => { if (moved.current > 5) return; setSel((v) => (v === id ? null : id)); };

    // owner form
    const [name, setName] = useState('');
    const [accent, setAccent] = useState(palette[4]);
    const [desks, setDesks] = useState(2);
    const [confirmDel, setConfirmDel] = useState<string | null>(null);
    const addOffice = () => {
        const nm = name.trim();
        if (!nm || !saved.ready) return;
        const id = 'office-' + Date.now().toString(36);
        setExtras([...extras, { id, name: nm, accent, desks }]);
        setName('');
        const idx = baseRooms.length + extras.length;
        setTimeout(() => { setFocus(id); const [ox, oy] = roomOrigin(idx); setAnim(true); setCam(fitBounds(roomBounds(ox, oy), sizeRef.current.w, sizeRef.current.h, 0.92)); }, 80);
    };

    const feed = rooms.flatMap((r) => r.agents.map((a) => { const open = tasksOf(a.id).find((t) => t.status === 'doing' || t.status === 'todo' || t.status === 'blocked' || t.status === 'ongoing') || tasksOf(a.id)[0]; return { room: r, a, task: open }; })).filter((f) => f.task);
    const allTasks = rooms.flatMap((r) => r.agents.flatMap((a) => tasksOf(a.id)));
    const demoCount = allTasks.filter((t) => t.source === 'demo').length;
    const cardRef = useRef<HTMLDivElement>(null);
    const pickFromList = (id: string) => { setSel(id); setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); };

    return <FileCard>
        <Header title="Agents office" fact={`${rooms.length} offices, ${rooms.reduce((n, r) => n + r.agents.length, 0)} agents, ${rooms.length} CEOs`} intro="A top-down view of your agent company, one room per business. Each office has a CEO (gold star) who takes your orders and hands them to the team. Drag to move, pinch or use +/- to zoom, tap a person to see their task." />
        <div className="of-wrap">
            <div className="of-scene" ref={boxRef}>
                <svg width="100%" height="100%" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClick={(e) => { if (e.target === e.currentTarget && moved.current < 5) setSel(null); }}>
                    <g style={{ transform: `translate(${cam.x}px,${cam.y}px) scale(${cam.s})`, transformOrigin: '0 0', transition: anim ? 'transform .7s cubic-bezier(.3,.7,.2,1)' : 'none' }}>
                        <World rooms={rooms} sel={sel} onPick={onPick} scale={cam.s} tick={tick} hires={hires} />
                    </g>
                </svg>
                <div className="of-zoom">
                    <button type="button" aria-label="Zoom in" onClick={() => { setAnim(true); zoomBy(1.35); }}>+</button>
                    <button type="button" aria-label="Zoom out" onClick={() => { setAnim(true); zoomBy(1 / 1.35); }}>&minus;</button>
                </div>
                <div className="of-badge"><span className="of-live" style={ageText(meta?.asofIso).old ? { background: '#e0a23a' } : undefined} />Updated {ageText(meta?.asofIso).text}</div>
            </div>
            <div className="of-chips">
                <button type="button" className={'of-chip' + (focus === null ? ' is-on' : '')} onClick={fitAll}>Whole office</button>
                {rooms.map((r, i) => <button type="button" key={r.id} className={'of-chip' + (focus === r.id ? ' is-on' : '')} onClick={() => focusRoom(i)}><span className="of-sw" style={{ background: r.accent }} />{r.name}</button>)}
            </div>
        </div>

        {picked && <Group label="Selected" heading>
            <div className="of-card" ref={cardRef}>
                <div className="of-card-h"><strong>{picked.name}</strong><span>{picked.role}</span></div>
                {picked.id === 'you' ? <p>You sit at the HQ desk in the middle of the plaza, between all offices.</p> : <>
                    <p className="of-sub">Office: {pickedRoom?.name}. {picked.ceo ? `Takes your orders, then assigns them to ${(pickedRoom?.agents.length || 1) - 1} team member${(pickedRoom?.agents.length || 1) - 1 === 1 ? '' : 's'}. Asks you before hiring.` : `Reports to ${pickedRoom?.agents.find((a) => a.ceo)?.name}.`}</p>
                    <h4 className="of-h">Tasks ({tasksOf(picked.id).length})</h4>
                    {tasksOf(picked.id).length === 0 ? <p className="of-sub">No tasks loaded for this person yet.</p> : <ul className="of-tasks">
                        {tasksOf(picked.id).map((t, i) => <li key={i}>
                            <span className={'of-st of-st-' + t.status}>{STATUS[t.status] || t.status}</span>
                            <div><p>{t.title}</p><p className="of-sub">{[t.due ? 'Due ' + t.due : '', t.detail || ''].filter(Boolean).join('. ')}</p></div>
                            <span className={'of-src' + (t.source === 'demo' ? ' is-demo' : '')}>{SOURCE[t.source] || t.source}</span>
                        </li>)}
                    </ul>}
                    {picked.ceo && <>
                        <h4 className="of-h">Briefing</h4>
                        <p className="of-sub">{dataById[picked.id]?.briefing?.text || 'Not briefed yet. You will brief this CEO on the project and the work in full.'}</p>
                        {owner && pickedRoom && <OrderBox key={picked.id + orderKey} roomName={pickedRoom.name} ceoId={picked.id} ceoName={picked.name} onAgain={() => setOrderKey((k) => k + 1)} />}
                        <h4 className="of-h">Questions for you</h4>
                        {(dataById[picked.id]?.questions || []).length === 0 ? <p className="of-sub">None right now. When the CEO needs to know something, it asks you here and you answer.</p> : <ul className="of-q">
                            {(dataById[picked.id]?.questions || []).map((q, i) => <li key={i}><p>{q.text}</p>{q.since && <p className="of-sub">Open since {q.since}</p>}</li>)}
                        </ul>}
                    </>}
                </>}
                <button type="button" className="of-link" onClick={() => setSel(null)}>Close</button>
            </div>
        </Group>}

        <Group label="How an order moves" heading>
            <ul className="of-flow">
                {rooms.map((r) => { const ceo = r.agents.find((a) => a.ceo); const staff = r.agents.filter((a) => !a.ceo); const hs = hireStatus(r.id); return <li key={r.id}>
                    <div className="of-flow-h"><span className="of-sw" style={{ background: r.accent }} /><strong>{r.name}</strong>{hs === 'pending' && <span className="of-pill">Hire request</span>}</div>
                    <div className="of-flow-row">
                        <button type="button" className="of-node" onClick={() => pickFromList('you')}>You</button><span className="of-arrow" aria-hidden="true">&rarr;</span>
                        <button type="button" className="of-node of-ceo" onClick={() => ceo && pickFromList(ceo.id)}>{ceo?.name}</button><span className="of-arrow" aria-hidden="true">&rarr;</span>
                        <span className="of-node-list">{staff.length ? staff.map((a) => <button type="button" className="of-node" key={a.id} onClick={() => pickFromList(a.id)}>{a.name}</button>) : <span className="of-sub">No staff yet</span>}</span>
                    </div>
                </li>; })}
            </ul>
        </Group>

        <Group label="Hire requests" heading>
            {Object.keys(hireCandidates).map((id) => { const room = rooms.find((r) => r.id === id)!; const c = hireCandidates[id]; const st = hireStatus(id); return <div className="of-card" key={id}>
                <div className="of-card-h"><strong>{room.name} CEO asks to hire: {c.title}</strong><span>{c.reason}</span></div>
                {st === 'pending' && (owner ? <div className="of-row" style={{ marginTop: 10 }}>
                    <button type="button" className="of-add of-sm" disabled={!hireSaved.ready} onClick={() => setHireState({ ...hireState, [id]: 'approved' })}>Approve hire</button>
                    <button type="button" className="of-chip" disabled={!hireSaved.ready} onClick={() => setHireState({ ...hireState, [id]: 'declined' })}>Decline</button>
                </div> : <p className="of-sub">Waiting for the owner to decide.</p>)}
                {st === 'approved' && <p className="of-task"><span className="of-dot-s" style={{ background: '#73a89a' }} />Approved: {c.title} now sits in {room.name}.{owner && <button type="button" className="of-link" onClick={() => setHireState({ ...hireState, [id]: 'pending' })}>Undo</button>}</p>}
                {st === 'declined' && <p className="of-sub">Declined. {owner && <button type="button" className="of-link" onClick={() => setHireState({ ...hireState, [id]: 'pending' })}>Undo</button>}</p>}
            </div>; })}
            <p className="of-sub">Demo request. Only {rooms.find((r) => r.id === 'boslah')?.name} has an open desk, so it is the only one asking. Your choice is saved in this browser only.</p>
        </Group>

        <Group label="Open work" heading>
            <ul className="of-feed">
                {feed.slice(0, 40).map((f) => <li key={f.a.id}><span className="of-sw" style={{ background: f.room.accent }} /><div><button type="button" className="of-name" onClick={() => pickFromList(f.a.id)}>{f.a.name}</button><span> in {f.room.name}</span><p>{f.task.title}</p></div><span className={'of-st of-st-' + f.task.status}>{STATUS[f.task.status] || f.task.status}</span></li>)}
            </ul>
            <Callout title={`Data from ${meta?.asofLabel || 'not loaded'}`}>{allTasks.length === 0 ? 'No task data has been loaded into this page yet.' : `${allTasks.length - demoCount} of ${allTasks.length} tasks come from your own records (${(meta?.sources || []).join('; ')}). ${demoCount} are placeholders, tagged "Placeholder". The page does not update by itself: your agent refreshes the data when it re-reads your sheets. The people and their roles are my own setup.`}</Callout>
        </Group>

        {owner && <Group label="Owner controls" heading>
            <div className="of-form">
                <label htmlFor="of-name">New office name</label>
                <input id="of-name" className="of-input" value={name} maxLength={28} placeholder="For example: Real Estate" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addOffice(); }} />
                <label>Colour</label>
                <div className="of-row">{palette.map((c) => <button type="button" key={c} aria-label={'Colour ' + c} className={'of-color' + (accent === c ? ' is-on' : '')} style={{ background: c }} onClick={() => setAccent(c)} />)}</div>
                <label>Desks</label>
                <div className="of-row">{[1, 2, 3, 4].map((n) => <button type="button" key={n} className={'of-chip' + (desks === n ? ' is-on' : '')} onClick={() => setDesks(n)}>{n}</button>)}</div>
                <button type="button" className="of-add" disabled={!name.trim() || !saved.ready} onClick={addOffice}>Add office</button>
                <p className="of-sub">{saved.message || 'Only you see this panel. New offices are saved in this browser only.'}</p>
            </div>
            {extras.length > 0 && <ul className="of-feed">
                {extras.map((e) => <li key={e.id}><span className="of-sw" style={{ background: e.accent }} /><div><strong>{e.name}</strong><span> {e.desks} desks</span></div>
                    <button type="button" className="of-link" onClick={() => { if (confirmDel === e.id) { setExtras(extras.filter((x) => x.id !== e.id)); setConfirmDel(null); fitAll(); } else setConfirmDel(e.id); }}>{confirmDel === e.id ? 'Tap again to remove' : 'Remove'}</button></li>)}
            </ul>}
        </Group>}
        <Closing>{meta?.asofLabel ? `Tasks as of ${meta.asofLabel} (${ageText(meta.asofIso).text}). Refreshed from your sheets about every 15 minutes.` : 'Prototype.'}</Closing>
    </FileCard>;
}
