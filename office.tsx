import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Agent, RoomDef } from './data';

/* ===================== مكتب الوكلاء: مشهد بكسل من فوق =====================
   كل حاجة بترسم بوحدات «بكسل فني» جوه SVG، والكاميرا بتتحكم في الـviewBox
   (زووم وتحريك). النصوص كلها Handjet (فونت بكسل عربي) عشان تفضل مقروءة
   وهي بتكبر مع الزووم. */

export type Kind = 'run' | 'plan' | 'done' | 'wait' | 'empty';
export type Person = {
    roomId: string;
    room: RoomDef;
    agent: Agent;
    ceo: boolean;
    kind: Kind;
    note: string;
    hired: boolean;
};

/* ---------- مقاسات الشبكة ---------- */
const CELL_W = 150;
const CELL_H = 200;
const WALL_H = 20;
const CARPET_H = CELL_H - WALL_H;
const GAP = 10;
const PAD = 8;
const DESK_W = 62;
const DESK_H = 50;

/* ---------- ألوان ---------- */
export const PAL = {
    wall: '#efe3cb',
    wallDark: '#e3d5b8',
    wallLine: '#cdbda0',
    base: '#c9b998',
    wood1: '#e6ab6b',
    wood2: '#dda064',
    wood3: '#d1935a',
    woodSeam: '#bd7c40',
    deskTop: '#d9924f',
    deskTopHi: '#eab271',
    deskBody: '#ab6630',
    deskLeg: '#8a4f24',
    screen: '#1e1e28',
    screenBezel: '#2d2d38',
    screenGlow: '#3b4a5e',
    plate: '#ffffff',
    plateEdge: '#d9d0c0',
    ink: '#3a3128',
    ink2: '#8b8072',
    carpet: '#b6c9b2',
    carpetEdge: '#9cb298',
    carpetTile: '#adc1a9',
    sand: '#d8c38a',
    sandEdge: '#c3ac74',
    plant: '#4f9d5d',
    plantDark: '#3b7f49',
    pot: '#b0673a',
    skin: '#e8b48b',
    hair: '#3a2b22',
    legs: '#2f3446',
    sun: 'rgba(255,226,158,0.30)',
    shadow: 'rgba(60,38,18,0.16)',
};

/* ---------- زخارف ---------- */

function Window({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={26} height={13} fill="#cfc6b4" />
        <rect x={x + 1} y={y + 1} width={24} height={11} fill="#f3a24a" />
        <rect x={x + 1} y={y + 1} width={24} height={4} fill="#ffc46b" />
        <rect x={x + 1} y={y + 8} width={24} height={4} fill="#e08c39" />
        <rect x={x + 12} y={y + 1} width={2} height={11} fill="#cfc6b4" />
        <rect x={x} y={y + 12} width={26} height={1} fill="#b7ae9c" />
    </g>;
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
    return <g transform={`translate(${x},${y}) scale(${s})`}>
        <rect x={4} y={12} width={8} height={6} fill={PAL.pot} />
        <rect x={4} y={12} width={8} height={1} fill="#c87c47" />
        <rect x={5} y={4} width={6} height={8} fill={PAL.plantDark} />
        <rect x={2} y={6} width={3} height={4} fill={PAL.plant} />
        <rect x={11} y={5} width={3} height={4} fill={PAL.plant} />
        <rect x={6} y={1} width={4} height={4} fill={PAL.plant} />
        <rect x={5} y={8} width={2} height={2} fill="#63b072" />
    </g>;
}

function Alarm({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={10} height={13} fill="#c03a30" />
        <rect x={x + 1} y={y + 1} width={8} height={2} fill="#f2f0ea" />
        <rect x={x + 1} y={y + 5} width={8} height={2} fill="#f2f0ea" />
        <rect x={x + 1} y={y + 9} width={5} height={2} fill="#f2f0ea" />
    </g>;
}

function Picture({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={16} height={13} fill="#c9a870" />
        <rect x={x + 2} y={y + 2} width={12} height={9} fill="#f7f1e0" />
        <rect x={x + 3} y={y + 8} width={4} height={2} fill="#8fa87c" />
        <rect x={x + 7} y={y + 6} width={4} height={4} fill="#a8bd93" />
        <rect x={x + 10} y={y + 4} width={2} height={2} fill="#e0c060" />
    </g>;
}

function Clock({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={12} height={12} fill="#cdc2ab" />
        <rect x={x + 1} y={y + 1} width={10} height={10} fill="#fffdf6" />
        <rect x={x + 5} y={y + 3} width={1} height={4} fill={PAL.ink} />
        <rect x={x + 6} y={y + 6} width={3} height={1} fill={PAL.ink} />
    </g>;
}

function Shelf({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={28} height={22} fill="#a9683a" />
        <rect x={x + 2} y={y + 2} width={24} height={8} fill="#7f4b28" />
        <rect x={x + 2} y={y + 12} width={24} height={8} fill="#7f4b28" />
        <rect x={x + 3} y={y + 3} width={3} height={6} fill="#c8563f" />
        <rect x={x + 7} y={y + 4} width={3} height={5} fill="#e0b03a" />
        <rect x={x + 11} y={y + 3} width={3} height={6} fill="#4f7f9d" />
        <rect x={x + 17} y={y + 4} width={6} height={5} fill="#8b6f4a" />
        <rect x={x + 3} y={y + 13} width={4} height={6} fill="#e0b03a" />
        <rect x={x + 9} y={y + 13} width={3} height={6} fill="#6b8f5e" />
        <rect x={x + 15} y={y + 14} width={7} height={5} fill="#b6a48a" />
    </g>;
}

function PoolTable({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={62} height={34} fill="#6b4526" />
        <rect x={x + 2} y={y + 2} width={58} height={30} fill="#2f6b3f" />
        <rect x={x + 6} y={y + 6} width={2} height={2} fill="#1b3a24" />
        <rect x={x + 54} y={y + 6} width={2} height={2} fill="#1b3a24" />
        <rect x={x + 6} y={y + 26} width={2} height={2} fill="#1b3a24" />
        <rect x={x + 54} y={y + 26} width={2} height={2} fill="#1b3a24" />
        <rect x={x + 24} y={y + 14} width={3} height={3} fill="#f2f0ea" />
        <rect x={x + 34} y={y + 10} width={3} height={3} fill="#e0b03a" />
        <rect x={x + 30} y={y + 21} width={3} height={3} fill="#c8563f" />
        <rect x={x + 40} y={y + 18} width={3} height={3} fill="#4f7f9d" />
        <rect x={x + 19} y={y + 19} width={3} height={3} fill="#f2f0ea" />
        <rect x={x + 7} y={y + 34} width={3} height={6} fill="#5a3a1f" />
        <rect x={x + 52} y={y + 34} width={3} height={6} fill="#5a3a1f" />
    </g>;
}

function PingPong({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={44} height={24} fill="#efe9d6" />
        <rect x={x + 1} y={y + 1} width={42} height={22} fill="#2f7d5a" />
        <rect x={x + 1} y={y + 1} width={42} height={10} fill="#39906a" />
        <rect x={x + 21} y={y + 1} width={1} height={22} fill="#efe9d6" />
        <rect x={x + 4} y={y + 24} width={2} height={5} fill="#6b5a3a" />
        <rect x={x + 38} y={y + 24} width={2} height={5} fill="#6b5a3a" />
    </g>;
}

function Coffee({ x, y }: { x: number; y: number }) {
    return <g>
        <rect x={x} y={y} width={16} height={18} fill="#8f8a80" />
        <rect x={x + 1} y={y + 1} width={14} height={7} fill="#3c3a38" />
        <rect x={x + 4} y={y + 10} width={8} height={6} fill="#cfc9bd" />
        <rect x={x + 6} y={y + 12} width={4} height={4} fill="#7a4a22" />
    </g>;
}

/* ---------- الشخص: سبرايت ٧×١٣ بكسل ---------- */
function Sprite({ accent }: { accent: string }) {
    return <g>
        <rect x={1} y={0} width={5} height={2} fill={PAL.hair} />
        <rect x={0} y={2} width={1} height={2} fill={PAL.hair} />
        <rect x={1} y={2} width={5} height={3} fill={PAL.skin} />
        <rect x={2} y={3} width={1} height={1} fill={PAL.hair} />
        <rect x={4} y={3} width={1} height={1} fill={PAL.hair} />
        <rect x={1} y={5} width={5} height={4} fill={accent} />
        <rect x={0} y={5} width={1} height={3} fill={PAL.skin} />
        <rect x={6} y={5} width={1} height={3} fill={PAL.skin} />
        <rect x={1} y={9} width={2} height={4} fill={PAL.legs} />
        <rect x={4} y={9} width={2} height={4} fill={PAL.legs} />
        <rect x={1} y={12} width={2} height={1} fill="#1d2130" />
        <rect x={4} y={12} width={2} height={1} fill="#1d2130" />
    </g>;
}

const shortName = (n: string) => n.split(/\s+/).slice(0, 2).join(' ');
const shortNote = (n: string) => (n.length > 26 ? n.slice(0, 26) + '…' : n);

/* عرض النص بالتقريب: العربي في Handjet رفيع، واللاتيني أعرض */
const charW = (ch: string) => (/[A-Za-z0-9]/.test(ch) ? 0.58 : 0.46);
function textW(t: string, f: number) { return [...t].reduce((a, ch) => a + charW(ch) * f, 0); }
function fitText(t: string, f: number, maxW: number) {
    let s = t;
    while (s.length > 2 && textW(s + '…', f) > maxW) s = s.slice(0, -1);
    return s.length < t.length ? s.trimEnd() + '…' : s;
}

function Desk({ x, y, p, sel, onPick, seed }: {
    x: number; y: number; p: Person; sel: boolean; onPick: () => void; seed: number;
}) {
    const empty = p.kind === 'empty';
    const busy = p.kind === 'run' || p.kind === 'plan';
    const walk = p.kind === 'wait';
    const dur = 7 + (seed % 5);
    const delay = -(seed % 9);
    const f1 = empty ? 6.6 : 7.2;
    const f2 = 5.4;
    const t1 = fitText(shortName(p.agent.name), f1, 42);
    const t2 = empty ? '' : fitText(shortNote(p.note), f2, 46);
    const pw = Math.min(62, Math.max(34, Math.max(textW(t1, f1), textW(t2, f2)) + 13));
    const px = x + (DESK_W - pw) / 2;
    const ph = empty ? 15 : 22;
    return <g className="px-desk" onClick={(e) => { e.stopPropagation(); onPick(); }} style={{ cursor: 'pointer' }}>
        <rect x={x + 5} y={y + 47} width={52} height={3} fill={PAL.shadow} />
        {/* اللافتة */}
        <g opacity={empty ? 0.72 : 1}>
            <rect x={px} y={y + 2} width={pw} height={ph} rx={3} fill="rgba(90,60,30,0.13)" />
            <rect x={px} y={y + 1} width={pw} height={ph} rx={3} fill={PAL.plate}
                stroke={sel ? p.room.accent : PAL.plateEdge} strokeWidth={sel ? 1.6 : 0.9} />
            <rect x={px + pw - 5.6} y={y + (empty ? 7 : 6.5)} width={3.6} height={3.6} fill={p.room.accent} />
            <text x={px + pw - 7.4} y={y + (empty ? 12 : 10)} textAnchor="start" fontSize={f1} fontWeight={700}
                fill={empty ? PAL.ink2 : PAL.ink} className="px-t">{t1}</text>
            {!empty && <text x={px + pw - 7.4} y={y + 17.4} textAnchor="start" fontSize={f2}
                fill={PAL.ink2} className="px-t">{t2}</text>}
        </g>
        {/* الشاشة */}
        <rect x={x + 18} y={y + 23} width={26} height={12} fill={PAL.screenBezel} />
        <rect x={x + 19.5} y={y + 24.5} width={23} height={9} fill={PAL.screen} />
        {busy && <rect x={x + 21} y={y + 26} width={20} height={6} fill={PAL.screenGlow} className="px-flick" style={{ animationDelay: `${delay * 0.4}s` }} />}
        {busy && <rect x={x + 22} y={y + 27} width={6} height={1} fill="#7fd4b0" />}
        {busy && <rect x={x + 22} y={y + 29} width={11} height={1} fill="#9fc6e0" />}
        <rect x={x + 30} y={y + 35} width={2} height={2} fill={PAL.screenBezel} />
        <rect x={x + 26} y={y + 37} width={10} height={1.4} fill={PAL.screenBezel} />
        {/* المكتب */}
        <rect x={x + 6} y={y + 36} width={50} height={3} fill={PAL.deskTopHi} />
        <rect x={x + 6} y={y + 39} width={50} height={3} fill={PAL.deskTop} />
        <rect x={x + 6} y={y + 42} width={50} height={5} fill={PAL.deskBody} />
        <rect x={x + 12} y={y + 40} width={10} height={3} fill="#f7f0de" />
        <rect x={x + 25} y={y + 41} width={14} height={3} fill="#cbbfa8" />
        <rect x={x + 48} y={y + 37} width={4} height={3} fill="#e9d98f" />
        <rect x={x + 8} y={y + 47} width={3} height={5} fill={PAL.deskLeg} />
        <rect x={x + 51} y={y + 47} width={3} height={5} fill={PAL.deskLeg} />
        {/* الشخص */}
        {!empty && <g className={walk ? 'px-walk' : busy ? 'px-type' : 'px-stand'}
            style={{ animationDuration: walk ? `${dur}s` : undefined, animationDelay: walk ? `${delay}s` : undefined }}>
            <g transform={`translate(${x + 45},${y + 37})`}>
                <Sprite accent={p.room.accent} />
            </g>
        </g>}
        {p.kind === 'done' && <g>
            <rect x={x + 55} y={y + 1} width={6} height={6} fill="#2f7d6d" />
            <rect x={x + 57.4} y={y + 2.2} width={1.2} height={3.4} fill="#fff" />
            <rect x={x + 57.4} y={y + 5} width={1.2} height={1.2} fill="#fff" />
        </g>}
    </g>;
}

/* ---------- الروم: سجادة + لافتة + ٥ مكاتب ---------- */
function Zone({ room, people, sel, onPickPerson, onPickZone, active }: {
    room: RoomDef; people: Person[]; sel: string | null;
    onPickPerson: (agentId: string) => void; onPickZone: () => void; active: boolean;
}) {
    const ceo = people.find((p) => p.ceo)!;
    const pool = people.filter((p) => !p.ceo);
    const rw = Math.max(34, Math.min(96, textW(room.name, 7.6) + 13));
    const cols = [10, 78];
    const rows = [92, 144];
    return <g>
        <rect x={0} y={0} width={CELL_W} height={WALL_H} fill={PAL.wall} />
        <rect x={0} y={0} width={CELL_W} height={3} fill={PAL.wallDark} />
        <rect x={0} y={WALL_H - 3} width={CELL_W} height={3} fill={PAL.base} />
        <Window x={12} y={3} />
        <Window x={104} y={3} />
        <Clock x={46} y={4} />
        <Alarm x={64} y={3} />
        <Picture x={82} y={4} />
        <rect x={0} y={WALL_H} width={CELL_W} height={CARPET_H} fill={PAL.carpet} />
        <rect x={0} y={WALL_H} width={CELL_W} height={CARPET_H} fill="url(#carpetTiles)" />
        <rect x={0.7} y={WALL_H + 0.7} width={CELL_W - 1.4} height={CARPET_H - 1.4} fill="none"
            stroke={active ? room.accent : PAL.carpetEdge} strokeWidth={active ? 2.4 : 1.2} opacity={active ? 0.8 : 1} />
        {/* لافتة الروم */}
        <g onClick={(e) => { e.stopPropagation(); onPickZone(); }} style={{ cursor: 'pointer' }}>
            <rect x={CELL_W - 10 - rw} y={WALL_H + 5} width={rw} height={14} rx={2} fill="#fffdf5" stroke={room.accent} strokeWidth={1} />
            <rect x={CELL_W - 14.6} y={WALL_H + 10} width={4} height={4} fill={room.accent} />
            <text x={CELL_W - 17} y={WALL_H + 15.4} textAnchor="start" fontSize={7.6} fontWeight={700}
                fill={PAL.ink} className="px-t">{room.name}</text>
        </g>
        <Desk x={44} y={38} p={ceo} sel={sel === ceo.agent.id} onPick={() => onPickPerson(ceo.agent.id)} seed={ceo.agent.id.length} />
        {pool.slice(0, 4).map((p, i) => <Desk key={p.agent.id} x={cols[i % 2]} y={rows[Math.floor(i / 2)]} p={p}
            sel={sel === p.agent.id} onPick={() => onPickPerson(p.agent.id)} seed={i + p.agent.id.length} />)}
        <Plant x={4} y={24} s={1.1} />
        <Plant x={132} y={180} s={1.1} />
    </g>;
}

/* ---------- الاستراحة ---------- */
function Lounge() {
    return <g>
        <rect x={0} y={0} width={CELL_W} height={WALL_H} fill={PAL.wall} />
        <rect x={0} y={0} width={CELL_W} height={3} fill={PAL.wallDark} />
        <rect x={0} y={WALL_H - 3} width={CELL_W} height={3} fill={PAL.base} />
        <Window x={14} y={3} />
        <Picture x={54} y={4} />
        <Alarm x={78} y={3} />
        <Window x={104} y={3} />
        <rect x={0} y={WALL_H} width={CELL_W} height={CARPET_H} fill={PAL.sand} />
        <rect x={0.7} y={WALL_H + 0.7} width={CELL_W - 1.4} height={CARPET_H - 1.4} fill="none" stroke={PAL.sandEdge} strokeWidth={1.2} />
        <rect x={CELL_W - 74} y={WALL_H + 5} width={68} height={13} rx={2} fill="#fffdf5" stroke={PAL.sandEdge} strokeWidth={1} />
        <text x={CELL_W - 10} y={WALL_H + 15.4} textAnchor="start" fontSize={7.6} fontWeight={700}
            fill={PAL.ink} className="px-t">الممر والاستراحة</text>
        <g transform={`translate(${12},${WALL_H + 26})`}><PoolTable x={0} y={0} /></g>
        <g transform={`translate(${14},${WALL_H + 84})`}><PingPong x={0} y={0} /></g>
        <g transform={`translate(${84},${WALL_H + 84})`}><Shelf x={0} y={0} /></g>
        <g transform={`translate(${86},${WALL_H + 118})`}><Coffee x={0} y={0} /></g>
        <Plant x={4} y={CARPET_H - 12} s={1.1} />
        <Plant x={132} y={WALL_H + 118} s={1.1} />
        <text x={12} y={CARPET_H - 6} fontSize={5.4} fill="#8a7a56" className="px-t">المكاتب المشتركة بتخدم كل الشركات · التسليم بين الشركات بيحصل هنا</text>
    </g>;
}

/* ---------- الأرضية: خطة + كاميرا ---------- */
type Cell = { type: 'zone'; room: RoomDef } | { type: 'lounge' };

function buildLayout(rooms: RoomDef[], cols: number) {
    const cells: Cell[] = [...rooms.map((room) => ({ type: 'zone' as const, room })), { type: 'lounge' }];
    const rows = Math.ceil(cells.length / cols);
    const W = cols * CELL_W + (cols - 1) * GAP + PAD * 2;
    const H = rows * CELL_H + (rows - 1) * GAP + PAD * 2;
    const at = (i: number) => ({
        x: PAD + (i % cols) * (CELL_W + GAP),
        y: PAD + Math.floor(i / cols) * (CELL_H + GAP),
    });
    return { cells, rows, W, H, at };
}

function SunBeams({ x, y }: { x: number; y: number }) {
    return <g style={{ pointerEvents: 'none' }}>
        <polygon points={`${x + 13},${y + WALL_H} ${x + 37},${y + WALL_H} ${x + 74},${y + CARPET_H} ${x + 22},${y + CARPET_H}`} fill={PAL.sun} />
        <polygon points={`${x + 105},${y + WALL_H} ${x + 129},${y + WALL_H} ${x + CELL_W - 4},${y + CARPET_H * 0.82} ${x + 66},${y + CARPET_H * 0.82}`} fill={PAL.sun} />
    </g>;
}

export function OfficeFloor({ rooms, people, roomId, sel, onPickPerson, onPickRoom }: {
    rooms: RoomDef[]; people: Person[]; roomId: string; sel: string | null;
    onPickPerson: (roomId: string, agentId: string) => void;
    onPickRoom: (roomId: string) => void;
}) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const [cols, setCols] = useState(4);
    const [cam, setCam] = useState({ x: 0, y: 0, w: 100, h: 100 });
    const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: number } | null>(null);
    const firstFocus = useRef(true);

    useEffect(() => {
        const pick = () => {
            const w = wrapRef.current?.clientWidth || window.innerWidth;
            setCols(w >= 900 ? 4 : w >= 600 ? 2 : 1);
        };
        pick();
        window.addEventListener('resize', pick);
        return () => window.removeEventListener('resize', pick);
    }, []);

    const lay = useMemo(() => buildLayout(rooms, cols), [rooms, cols]);

    const byRoom = useMemo(() => {
        const m: Record<string, Person[]> = {};
        people.forEach((p) => { (m[p.roomId] = m[p.roomId] || []).push(p); });
        return m;
    }, [people]);

    const clamp = useCallback((c: { x: number; y: number; w: number; h: number }) => {
        const w = Math.min(Math.max(c.w, lay.W * 0.26), lay.W);
        const h = w * (c.h / c.w);
        const x = Math.min(Math.max(c.x, 0), Math.max(0, lay.W - w));
        const y = Math.min(Math.max(c.y, 0), Math.max(0, lay.H - h));
        return { x, y, w, h };
    }, [lay.W, lay.H]);

    const fitAll = useCallback(() => setCam({ x: 0, y: 0, w: lay.W, h: lay.H }), [lay.W, lay.H]);

    const focusRoom = useCallback((id: string) => {
        const i = lay.cells.findIndex((c) => c.type === 'zone' && c.room.id === id);
        if (i < 0) return;
        const p = lay.at(i);
        setCam(clamp({ x: p.x - 8, y: p.y - 8, w: CELL_W + 16, h: CELL_H + 16 }));
    }, [lay, clamp]);

    useEffect(() => { fitAll(); }, [cols, fitAll]);

    useEffect(() => {
        if (firstFocus.current) {
            firstFocus.current = false;
            if (cols === 1) focusRoom(roomId);
            return;
        }
        focusRoom(roomId);
    }, [roomId, cols, focusRoom]);

    const zoom = (f: number) => setCam((c) => {
        const nw = c.w * f;
        const nh = c.h * f;
        return clamp({ x: c.x + (c.w - nw) / 2, y: c.y + (c.h - nh) / 2, w: nw, h: nh });
    });

    const scale = () => (wrapRef.current?.clientWidth || 800) / cam.w;

    const onDown = (e: React.PointerEvent) => {
        drag.current = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: 0 };
    };
    const onMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        const dx = (e.clientX - d.x) / scale();
        const dy = (e.clientY - d.y) / scale();
        d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y));
        if (d.moved > 4) setCam(clamp({ x: d.cx - dx, y: d.cy - dy, w: cam.w, h: cam.h }));
    };
    const onUp = () => { drag.current = null; };

    return <div className="of-floorwrap" ref={wrapRef}>
        <div className="of-floorbar">
            <span className="of-floorbar-l">المكتب من فوق</span>
            <span className="of-floorbar-h">اسحب بإيدك تحرّك · دوس على أي حد تشوف شغله</span>
            <div className="of-zoom">
                <button type="button" onClick={() => zoom(0.78)} aria-label="تصغير">−</button>
                <button type="button" onClick={fitAll} aria-label="اعرض المكتب كله">الكل</button>
                <button type="button" onClick={() => zoom(1.28)} aria-label="تكبير">+</button>
            </div>
        </div>
        <svg className="of-floor" viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`}
            style={{ aspectRatio: `${cam.w} / ${cam.h}` }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
            <defs>
                <pattern id="planks" width={96} height={12} patternUnits="userSpaceOnUse">
                    <rect width={96} height={12} fill={PAL.wood2} />
                    <rect width={96} height={6} fill={PAL.wood1} />
                    <rect y={5.4} width={96} height={0.8} fill={PAL.woodSeam} />
                    <rect y={11.2} width={96} height={0.8} fill={PAL.woodSeam} />
                    <rect x={62} y={0} width={0.8} height={5.4} fill={PAL.woodSeam} />
                    <rect x={24} y={6.2} width={0.8} height={5} fill={PAL.woodSeam} />
                    <rect x={6} y={2} width={10} height={1} fill={PAL.wood3} opacity={0.55} />
                    <rect x={72} y={8} width={14} height={1} fill={PAL.wood3} opacity={0.5} />
                </pattern>
                <pattern id="carpetTiles" width={14} height={14} patternUnits="userSpaceOnUse">
                    <rect width={14} height={0.6} fill={PAL.carpetTile} />
                    <rect width={0.6} height={14} fill={PAL.carpetTile} />
                </pattern>
            </defs>
            <rect x={0} y={0} width={lay.W} height={lay.H} fill={PAL.wood2} />
            <rect x={0} y={0} width={lay.W} height={lay.H} fill="url(#planks)" />
            {lay.cells.map((c, i) => {
                const p = lay.at(i);
                const inner = c.type === 'zone'
                    ? <Zone room={c.room} people={byRoom[c.room.id] || []} sel={sel} active={roomId === c.room.id}
                        onPickPerson={(aid) => onPickPerson(c.room.id, aid)} onPickZone={() => onPickRoom(c.room.id)} />
                    : <Lounge />;
                return <g key={c.type === 'zone' ? c.room.id : 'lounge'} transform={`translate(${p.x},${p.y})`}>
                    <rect x={-3} y={-3} width={CELL_W + 6} height={CELL_H + 6} fill="rgba(70,45,20,0.13)" />
                    {inner}
                    <SunBeams x={0} y={0} />
                </g>;
            })}
        </svg>
    </div>;
      }
