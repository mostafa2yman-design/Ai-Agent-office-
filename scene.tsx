import React from 'react';
import { Agent, RoomDef, W, D, GAP, WALL_H, slotPositions } from './data';

const TW = 32, TH = 16;
export const P = (x: number, y: number, z = 0): [number, number] => [(x - y) * TW, (x + y) * TH - z];
const pts = (a: [number, number][]) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

export function shade(hex: string, f: number) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { const k = 1 + f; r *= k; g *= k; b *= k; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    const h = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
    return '#' + h(r) + h(g) + h(b);
}

type Item = { d: number; n: React.ReactNode };

function Box({ x, y, w, d, h, z = 0, c, k }: { x: number; y: number; w: number; d: number; h: number; z?: number; c: string; k?: string }) {
    const z1 = z + h;
    return <g key={k}>
        <polygon points={pts([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z1), P(x, y + d, z1)])} fill={shade(c, -0.1)} />
        <polygon points={pts([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z1), P(x + w, y, z1)])} fill={shade(c, -0.28)} />
        <polygon points={pts([P(x, y, z1), P(x + w, y, z1), P(x + w, y + d, z1), P(x, y + d, z1)])} fill={c} />
    </g>;
}

function Floor({ x, y, w, d, c, z = 0, o = 1 }: { x: number; y: number; w: number; d: number; c: string; z?: number; o?: number }) {
    return <polygon points={pts([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)])} fill={c} opacity={o} />;
}

function Plant({ x, y, big }: { x: number; y: number; big?: boolean }) {
    const [sx, sy] = P(x, y, 0);
    const s = big ? 1.5 : 1;
    return <g transform={`translate(${sx},${sy}) scale(${s})`}>
        <ellipse cx="0" cy="0" rx="9" ry="4.5" fill="rgba(0,0,0,.14)" />
        <polygon points="-6,-2 6,-2 4,-12 -4,-12" fill="#b9825a" />
        <circle cx="0" cy="-20" r="9" fill="#4f9a62" /><circle cx="-6" cy="-15" r="6" fill="#5fae72" /><circle cx="6" cy="-16" r="6" fill="#3f8653" />
    </g>;
}

function Tree({ x, y }: { x: number; y: number }) {
    const [sx, sy] = P(x, y, 0);
    return <g transform={`translate(${sx},${sy})`}>
        <ellipse cx="0" cy="2" rx="22" ry="10" fill="rgba(0,0,0,.12)" />
        <rect x="-3" y="-22" width="6" height="22" fill="#8a6a4d" />
        <circle cx="0" cy="-44" r="20" fill="#5aa468" /><circle cx="-12" cy="-34" r="13" fill="#6bb577" /><circle cx="12" cy="-36" r="13" fill="#4a9459" />
    </g>;
}

function Person({ a, x, y, seated, selected, showName, onPick, dim, hire }: { a: Agent; x: number; y: number; seated?: boolean; selected: boolean; showName: boolean; onPick: (id: string) => void; dim?: boolean; hire?: boolean }) {
    const [sx, sy] = P(x, y, 0);
    const base = seated ? -9 : 0;
    const tTop = seated ? -31 : -35, tBot = seated ? -11 : -15;
    const headY = tTop - 6;
    return <g transform={`translate(${sx},${sy})`} style={{ cursor: 'pointer' }} onClick={() => onPick(a.id)}>
        <ellipse cx="0" cy="0" rx="10" ry="5" fill="rgba(0,0,0,.18)" />
        {selected && <ellipse cx="0" cy="0" rx="14" ry="7" fill="none" stroke="#73a89a" strokeWidth="2.5" />}
        {!seated && <g><rect x="-4.5" y={-15} width="3.8" height="15" rx="1.5" fill="#2e3340" /><rect x="0.7" y={-15} width="3.8" height="15" rx="1.5" fill="#2e3340" /></g>}
        {seated && <ellipse cx="0" cy={base} rx="9" ry="5" fill="#3a3f4b" />}
        <rect x="-6.8" y={tTop} width="13.6" height={tBot - tTop} rx="4" fill={a.shirt} />
        {a.tie && <rect x="-1.2" y={tTop} width="2.4" height="11" fill="#c0392b" />}
        <g className={seated ? 'of-type' : undefined}>
            <rect x="-9.4" y={tTop + 3} width="3.6" height="11" rx="1.8" fill={shade(a.shirt, -0.12)} />
            <rect x="5.8" y={tTop + 3} width="3.6" height="11" rx="1.8" fill={shade(a.shirt, -0.12)} />
        </g>
        <rect x="-2.2" y={tTop - 3} width="4.4" height="4" fill={a.skin} />
        <circle cx="0" cy={headY} r="6.6" fill={a.hair} />
        <ellipse cx="-6" cy={headY + 1} rx="1.4" ry="2" fill={a.skin} /><ellipse cx="6" cy={headY + 1} rx="1.4" ry="2" fill={a.skin} />
        {seated && <rect x="-8.5" y={tTop + 2} width="17" height="9" rx="3.5" fill="#2e3340" opacity=".88" />}
        {a.ceo ? <g>
            <polygon points={`0,${headY - 19} 3,${headY - 12} 10,${headY - 12} 4.5,${headY - 8} 6.5,${headY - 1} 0,${headY - 5} -6.5,${headY - 1} -4.5,${headY - 8} -10,${headY - 12} -3,${headY - 12}`} fill="#e7b43a" stroke="#fff" strokeWidth="1" />
            <rect x="-14" y={headY - 34} width="28" height="12" rx="6" fill="#e7b43a" /><text x="0" y={headY - 25.5} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#251f21">CEO</text>
        </g> : <circle cx="0" cy={headY - 12} r="3.4" fill={dim ? '#e0a23a' : '#73a89a'} stroke="#fff" strokeWidth="1.5" className="of-dot" />}
        {hire && <g className="of-hire" transform={`translate(0,${headY - 52})`}><rect x="-26" y="-9" width="52" height="16" rx="8" fill="#ed313e" /><text x="0" y="2.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">Hire?</text></g>}
        {(showName || selected) && <g transform={`translate(0,${headY - (a.ceo ? 38 : 20)})`}>
            <rect x={-a.name.length * 3.2 - 6} y="-11" width={a.name.length * 6.4 + 12} height="15" rx="7.5" fill="#251f21" opacity=".92" />
            <text x="0" y="0" textAnchor="middle" fontSize="9.5" fill="#fff" fontWeight="600">{a.name}</text>
        </g>}
    </g>;
}

function WallPanel({ ox, oy, axis, u0, u1, z0, z1, fill, stroke }: { ox: number; oy: number; axis: 'x' | 'y'; u0: number; u1: number; z0: number; z1: number; fill: string; stroke?: string }) {
    const f = (u: number, z: number) => (axis === 'y' ? P(ox + u, oy, z) : P(ox, oy + u, z));
    return <polygon points={pts([f(u0, z0), f(u1, z0), f(u1, z1), f(u0, z1)])} fill={fill} stroke={stroke} strokeWidth={stroke ? 1 : 0} />;
}

function chartBars(ox: number, oy: number, u0: number, bars: number[], color: string) {
    return bars.map((v, i) => <WallPanel key={i} ox={ox} oy={oy} axis="y" u0={u0 + i * 0.5} u1={u0 + i * 0.5 + 0.34} z0={26} z1={26 + v * 18} fill={color} />);
}

export function roomItems(r: RoomDef, ox: number, oy: number, sel: string | null, showName: boolean, onPick: (id: string) => void, tick: number, hires: Record<string, boolean>): { under: React.ReactNode; items: Item[]; walkers: React.ReactNode[] } {
    const items: Item[] = [];
    const walkers: React.ReactNode[] = [];
    const add = (d: number, n: React.ReactNode, key: string) => items.push({ d, n: <g key={key}>{n}</g> });
    const accent = r.accent;
    const wallR = shade(accent, 0.62), wallL = shade(accent, 0.5);

    const under = <g>
        {/* floor slab */}
        <polygon points={pts([P(ox, oy + D, 0), P(ox + W, oy + D, 0), P(ox + W, oy + D, -8), P(ox, oy + D, -8)])} fill={shade(r.floor, -0.35)} />
        <polygon points={pts([P(ox + W, oy, 0), P(ox + W, oy + D, 0), P(ox + W, oy + D, -8), P(ox + W, oy, -8)])} fill={shade(r.floor, -0.5)} />
        <Floor x={ox} y={oy} w={W} d={D} c={r.floor} />
        {Array.from({ length: W }, (_, i) => <line key={'a' + i} x1={P(ox + i, oy)[0]} y1={P(ox + i, oy)[1]} x2={P(ox + i, oy + D)[0]} y2={P(ox + i, oy + D)[1]} stroke="rgba(0,0,0,.05)" />)}
        {Array.from({ length: D }, (_, i) => <line key={'b' + i} x1={P(ox, oy + i)[0]} y1={P(ox, oy + i)[1]} x2={P(ox + W, oy + i)[0]} y2={P(ox + W, oy + i)[1]} stroke="rgba(0,0,0,.05)" />)}
        {/* rug */}
        <Floor x={ox + 4.3} y={oy + 0.8} w={1.4} d={7} c={shade(accent, 0.7)} o={0.55} />
        {/* back walls */}
        <polygon points={pts([P(ox, oy, 0), P(ox + W, oy, 0), P(ox + W, oy, WALL_H), P(ox, oy, WALL_H)])} fill={wallR} />
        <polygon points={pts([P(ox, oy, 0), P(ox, oy + D, 0), P(ox, oy + D, WALL_H), P(ox, oy, WALL_H)])} fill={wallL} />
        <polygon points={pts([P(ox, oy, WALL_H), P(ox + W, oy, WALL_H), P(ox + W, oy - 0.35, WALL_H), P(ox - 0.35, oy - 0.35, WALL_H), P(ox - 0.35, oy + D, WALL_H), P(ox, oy + D, WALL_H)])} fill={shade(accent, 0.82)} />
        <polygon points={pts([P(ox - 0.35, oy - 0.35, 0), P(ox - 0.35, oy - 0.35, WALL_H), P(ox + W, oy - 0.35, WALL_H), P(ox + W, oy - 0.35, 0)])} fill={shade(accent, 0.3)} opacity=".9" />
        <polygon points={pts([P(ox - 0.35, oy - 0.35, 0), P(ox - 0.35, oy - 0.35, WALL_H), P(ox - 0.35, oy + D, WALL_H), P(ox - 0.35, oy + D, 0)])} fill={shade(accent, 0.15)} opacity=".9" />
        {/* baseboards */}
        <WallPanel ox={ox} oy={oy} axis="y" u0={0} u1={W} z0={0} z1={4} fill="rgba(255,255,255,.55)" />
        <WallPanel ox={ox} oy={oy} axis="x" u0={0} u1={D} z0={0} z1={4} fill="rgba(255,255,255,.45)" />
        {/* windows on the right-hand back wall */}
        {[1.2, 5.6].map((u) => <g key={u}>
            <WallPanel ox={ox} oy={oy} axis="y" u0={u} u1={u + 3} z0={22} z1={50} fill="#cfe3f2" stroke="#fff" />
            {[1, 2].map((i) => <WallPanel key={i} ox={ox} oy={oy} axis="y" u0={u + i} u1={u + i + 0.06} z0={22} z1={50} fill="#fff" />)}
            <WallPanel ox={ox} oy={oy} axis="y" u0={u} u1={u + 3} z0={36} z1={50} fill="rgba(255,255,255,.35)" />
        </g>)}
    </g>;

    // desks
    const slots: [number, number][] = [[2, 2.6], [6, 2.6], [2, 5.4], [6, 5.4]];
    const n = Math.min(r.desks, 4);
    for (let i = 0; i < n; i++) {
        const [lx, ly] = slots[i];
        const x = ox + lx, y = oy + ly;
        const a = r.agents.filter((x) => !x.walker)[i];
        const pulse = (tick + i) % 3 === 0;
        add(x + 2 + y + 1, <g>
            <Box x={x} y={y} w={2} d={1} h={13} c={a && a.ceo ? '#6b4a30' : '#c79a6b'} />
            {a && a.ceo && <Box x={x + 0.7} y={y + 0.72} w={0.6} d={0.1} h={1.2} z={13} c="#e7b43a" />}
            <Box x={x + 0.1} y={y + 0.1} w={0.12} d={0.12} h={12} c="#8d6a45" />
            <Box x={x + 0.8} y={y + 0.25} w={0.4} d={0.2} h={2} z={13} c="#555b66" />
            <Box x={x + 0.35} y={y + 0.2} w={1.3} d={0.12} h={11} z={15} c="#2b3040" />
            <polygon points={pts([P(x + 0.43, y + 0.32, 17), P(x + 1.57, y + 0.32, 17), P(x + 1.57, y + 0.32, 24), P(x + 0.43, y + 0.32, 24)])} fill={a ? shade(accent, 0.1) : '#59627a'} opacity={pulse ? 0.78 : 1} className="of-screen" />
            <Box x={x + 1.45} y={y + 0.55} w={0.3} d={0.25} h={1.6} z={13} c="#f3f3f3" />
            <Box x={x + 0.2} y={y + 0.55} w={0.55} d={0.3} h={0.5} z={13} c="#ededed" />
        </g>, 'desk' + i);
        if (a) add(x + 1 + y + 1.9 + 0.2, <Person a={a} x={x + 1} y={y + 1.75} seated selected={sel === a.id} showName={showName} onPick={onPick} dim={(tick + i) % 4 === 1} hire={!!a.ceo && !!hires[r.id]} />, 'p' + a.id);
        else add(x + 1 + y + 1.9, <g><ellipse cx={P(x + 1, y + 1.8)[0]} cy={P(x + 1, y + 1.8)[1] - 8} rx="9" ry="5" fill="#3a3f4b" opacity=".85" /></g>, 'ch' + i);
    }

    // props common
    add(ox + 9 + oy + 1, <Plant x={ox + 9.2} y={oy + 1.2} big />, 'pl1');
    add(ox + 1 + oy + 7, <Plant x={ox + 1.2} y={oy + 7} />, 'pl2');
    // water cooler
    add(ox + 9 + oy + 7.5, <g>
        <Box x={ox + 9} y={oy + 6.9} w={0.7} d={0.7} h={22} c="#e8eef2" />
        <Box x={ox + 9.1} y={oy + 7} w={0.5} d={0.5} h={10} z={22} c="#9ed0ea" />
    </g>, 'cooler');

    const wp = (axis: 'x' | 'y', u0: number, u1: number, z0: number, z1: number, fill: string, key: string) => <WallPanel key={key} ox={ox} oy={oy} axis={axis} u0={u0} u1={u1} z0={z0} z1={z1} fill={fill} />;

    if (r.kind === 'bank') {
        under; // wall chart on left wall
        items.push({ d: -1, n: <g key="chart">
            {wp('x', 1.2, 6.8, 20, 52, '#1d2a3a', 'cb')}
            {[0, 1, 2, 3, 4, 5].map((i) => <WallPanel key={i} ox={ox} oy={oy} axis="x" u0={1.7 + i * 0.8} u1={2.2 + i * 0.8} z0={24} z1={24 + [10, 14, 11, 19, 16, 24][i]} fill={i === 5 ? '#73d0b2' : '#6fa6d8'} />)}
        </g> });
        add(ox + 1.6 + oy + 1.9, <g><Box x={ox + 0.4} y={oy + 0.4} w={1.4} d={1.4} h={30} c="#4d5663" /><Box x={ox + 0.6} y={oy + 1.8} w={0.12} d={0.01} h={1} c="#4d5663" /></g>, 'safe');
        add(ox + 4.2 + oy + 8, <Box x={ox + 8.4} y={oy + 0.5} w={1.1} d={0.6} h={34} c="#e1e5ea" />, 'cab');
    }
    if (r.kind === 'gfos') {
        items.push({ d: -1, n: <g key="dash">
            {wp('x', 1.2, 6.8, 20, 52, '#17302b', 'db')}
            {[0, 1, 2].map((i) => <WallPanel key={i} ox={ox} oy={oy} axis="x" u0={1.6 + i * 1.7} u1={2.9 + i * 1.7} z0={32} z1={46} fill={['#73c9b0', '#e0b64a', '#6fa6d8'][i]} />)}
            {[0, 1, 2, 3, 4].map((i) => <WallPanel key={'l' + i} ox={ox} oy={oy} axis="x" u0={1.6 + i} u1={2.4 + i} z0={24} z1={24 + [3, 5, 4, 7, 6][i]} fill="#73c9b0" />)}
        </g> });
        add(ox + 7.5 + oy + 2, <g>
            <Box x={ox + 5.4} y={oy + 0.55} w={3} d={1.1} h={11} c="#efe9df" />
            <Box x={ox + 5.7} y={oy + 0.7} w={0.8} d={0.8} h={5} z={11} c="#e6b55a" />
            <Box x={ox + 6.9} y={oy + 0.7} w={0.8} d={0.8} h={7} z={11} c="#5aa59a" />
        </g>, 'cut');
        add(ox + 1 + oy + 7.4, <g>
            {[0, 1, 2].map((i) => <Box key={i} x={ox + 0.5} y={oy + 5.5 + i * 0.7} w={0.8} d={0.55} h={9} z={i === 1 ? 9 : 0} c={['#d9693f', '#3f7dd9', '#e0c23a'][i]} />)}
        </g>, 'rolls');
    }
    if (r.kind === 'krr') {
        items.push({ d: -1, n: <g key="shelf">
            {wp('x', 1.2, 6.8, 18, 54, '#7a2a24', 'sb')}
            {[0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((i) => <WallPanel key={row + '-' + i} ox={ox} oy={oy} axis="x" u0={1.5 + i * 1.05} u1={2.3 + i * 1.05} z0={22 + row * 10} z1={29 + row * 10} fill={i % 2 ? '#e8645a' : '#f3e3dd'} />))}
        </g> });
        add(ox + 8 + oy + 2, <g>
            <Box x={ox + 6.2} y={oy + 0.6} w={2.6} d={1.1} h={12} c="#f1e7e0" />
            <Box x={ox + 6.5} y={oy + 0.75} w={0.8} d={0.8} h={6} z={12} c="#b3382f" />
            <Box x={ox + 7.6} y={oy + 0.8} w={0.7} d={0.7} h={4} z={12} c="#d9b08a" />
        </g>, 'pack');
        add(ox + 1 + oy + 7.4, <g>
            {[0, 1].map((i) => <Box key={i} x={ox + 0.5} y={oy + 6 + i * 0.8} w={0.8} d={0.7} h={8} c="#b3382f" />)}
        </g>, 'boxes');
    }
    if (r.kind === 'boslah') {
        items.push({ d: -1, n: <g key="frames">
            {wp('x', 1.3, 3.2, 26, 50, '#fff', 'f1')}{wp('x', 1.45, 3.05, 29, 47, shade(accent, 0.3), 'f1i')}
            {wp('x', 3.7, 5.6, 26, 50, '#fff', 'f2')}{wp('x', 3.85, 5.45, 29, 47, '#e7c46a', 'f2i')}
            {wp('x', 6.1, 7.5, 26, 50, '#fff', 'f3')}{wp('x', 6.25, 7.35, 29, 47, shade(accent, 0.55), 'f3i')}
        </g> });
        add(ox + 8 + oy + 2, <g>
            <Box x={ox + 6.2} y={oy + 0.6} w={2.6} d={1.1} h={11} c="#efeaf5" />
            <Box x={ox + 6.5} y={oy + 0.75} w={1.2} d={0.8} h={8} z={11} c="#4b4f5a" />
            <Box x={ox + 7.9} y={oy + 0.8} w={0.7} d={0.7} h={3} z={11} c="#e7c46a" />
        </g>, 'press');
        add(ox + 1 + oy + 7.4, <Box x={ox + 0.5} y={oy + 5.8} w={1.1} d={1.8} h={9} c="#8e7ab0" />, 'sofa');
    }
    if (r.kind === 'new') {
        add(ox + 1 + oy + 7.4, <Box x={ox + 0.5} y={oy + 5.8} w={1.1} d={1.8} h={9} c="#b9b3ad" />, 'sofa');
        items.push({ d: -1, n: <g key="sign">{wp('x', 2, 6, 28, 46, shade(accent, 0.1), 'sg')}</g> });
    }

    // walkers
    r.agents.forEach((a, i) => {
        if (!a.walker) return;
        const x0 = ox + 4.9, y0 = oy + 1.6;
        const dx = 0, dy = 5.2;
        const [sx, sy] = P(x0, y0);
        const [ex, ey] = P(x0 + dx, y0 + dy);
        walkers.push(<g key={'w' + a.id} transform={`translate(${sx},${sy})`}>
            <g className="of-walk" style={{ ['--wx' as any]: `${ex - sx}px`, ['--wy' as any]: `${ey - sy}px`, animationDelay: `${i * -3}s` }}>
                <Person a={a} x={0} y={0} selected={sel === a.id} showName={showName} onPick={onPick} />
            </g>
        </g>);
    });
    // fix: Person translates by P(x,y); with x=y=0 it's 0,0 so group transform handles position
    return { under, items: items.sort((p, q) => p.d - q.d), walkers };
}

export function World({ rooms, sel, onPick, scale, tick, hires }: { rooms: RoomDef[]; sel: string | null; onPick: (id: string) => void; scale: number; tick: number; hires: Record<string, boolean> }) {
    const slots = slotPositions(rooms.length);
    const cols = Math.max(...slots.map((s) => s[0])) + 1, rows = Math.max(...slots.map((s) => s[1])) + 1;
    const stepX = W + GAP, stepY = D + GAP;
    const maxX = cols * stepX - GAP, maxY = rows * stepY - GAP;
    const showName = scale > 0.85;
    const pad = 14;
    const lines: React.ReactNode[] = [];
    for (let i = -pad; i <= maxX + pad; i += 2) lines.push(<line key={'gx' + i} x1={P(i, -pad)[0]} y1={P(i, -pad)[1]} x2={P(i, maxY + pad)[0]} y2={P(i, maxY + pad)[1]} stroke="rgba(120,100,80,.09)" />);
    for (let j = -pad; j <= maxY + pad; j += 2) lines.push(<line key={'gy' + j} x1={P(-pad, j)[0]} y1={P(-pad, j)[1]} x2={P(maxX + pad, j)[0]} y2={P(maxX + pad, j)[1]} stroke="rgba(120,100,80,.09)" />);
    const trees: React.ReactNode[] = [];
    for (let i = -pad + 3; i <= maxX + pad - 3; i += 5) { trees.push(<Tree key={'t1' + i} x={i} y={-pad + 3 + ((i * 7) % 3)} />, <Tree key={'t2' + i} x={i} y={maxY + pad - 3 - ((i * 5) % 3)} />); }
    for (let j = -pad + 8; j <= maxY + pad - 8; j += 5) { trees.push(<Tree key={'t3' + j} x={-pad + 3 + ((j * 3) % 3)} y={j} />, <Tree key={'t4' + j} x={maxX + pad - 3 - ((j * 5) % 3)} y={j} />); }

    const roomOut = rooms.map((r, i) => {
        const [c, rr] = slots[i];
        return { r, ox: c * stepX, oy: rr * stepY, ...roomItems(r, c * stepX, rr * stepY, sel, showName, onPick, tick, hires) };
    }).sort((a, b) => (a.ox + a.oy) - (b.ox + b.oy));

    const cx = (cols - 1) * stepX + W + GAP / 2, cy = (rows - 1) * stepY + D + GAP / 2; // centre-ish of first gap
    const hx = stepX - GAP / 2 + (GAP / 2) - 0, hy = stepY - GAP / 2;
    const you: Agent = { id: 'you', name: 'Mostafa Ayman', role: 'Founder & CEO', skin: '#d9a577', hair: '#171414', shirt: '#251f21', tie: true, tasks: [] };

    return <g>
        <polygon points={pts([P(-pad, -pad), P(maxX + pad, -pad), P(maxX + pad, maxY + pad), P(-pad, maxY + pad)])} fill="#efe8df" />
        <polygon points={pts([P(-pad + 4, -pad + 4), P(maxX + pad - 4, -pad + 4), P(maxX + pad - 4, maxY + pad - 4), P(-pad + 4, maxY + pad - 4)])} fill="#f6f1ea" />
        {lines}
        {/* paths between rooms */}
        {Array.from({ length: rows - 1 }, (_, i) => <Floor key={'ph' + i} x={-3} y={(i + 1) * stepY - GAP} w={maxX + 6} d={GAP} c="#e3dacd" />)}
        {Array.from({ length: cols - 1 }, (_, i) => <Floor key={'pv' + i} x={(i + 1) * stepX - GAP} y={-3} w={GAP} d={maxY + 6} c="#e3dacd" />)}
        <Floor x={-3} y={maxY} w={maxX + 6} d={3} c="#e3dacd" /><Floor x={maxX} y={-3} w={3} d={maxY + 6} c="#e3dacd" />
        {trees}
        {rows > 0 && cols > 1 && rows > 1 && <g>
            {(() => {
                const px = stepX - GAP, py = stepY - GAP;
                const ccx = px + GAP / 2, ccy = py + GAP / 2;
                return <g>
                    <Floor x={px} y={py} w={GAP} d={GAP} c="#d6cbbb" />
                    <Floor x={px + 0.35} y={py + 0.35} w={GAP - 0.7} d={GAP - 0.7} c="#efe7da" />
                    <g transform={`translate(${P(ccx, ccy)[0]},${P(ccx, ccy)[1]})`}>
                        <ellipse cx="0" cy="0" rx="34" ry="17" fill="#cfd8de" />
                        <ellipse cx="0" cy="-4" rx="28" ry="14" fill="#fdfdfd" stroke="#73a89a" strokeWidth="2" />
                        <ellipse cx="0" cy="-30" rx="20" ry="9" fill="none" stroke="#73a89a" strokeWidth="1.5" className="of-ring" />
                        <circle cx="0" cy="-34" r="12" fill="#73a89a" opacity=".85" /><circle cx="-3" cy="-37" r="4" fill="#fff" opacity=".5" />
                        <text x="0" y="12" textAnchor="middle" fontSize="8" fill="#585254" fontWeight="700" letterSpacing="1">HQ</text>
                    </g>
                    <g transform={`translate(${P(ccx - 1.1, ccy + 1.1)[0]},${P(ccx - 1.1, ccy + 1.1)[1]})`}>
                        <Person a={you} x={0} y={0} selected={sel === 'you'} showName={showName} onPick={onPick} />
                    </g>
                </g>;
            })()}
        </g>}
        {roomOut.map((o) => <g key={o.r.id}>
            {o.under}
            {o.items.map((it) => it.n)}
            {o.walkers}
            {(() => { const [lx, ly] = P(o.ox + W / 2 - 1.2, o.oy - 0.4, WALL_H + 30); const label = o.r.name; const wpx = label.length * 8.6 + 28; return <g transform={`translate(${lx},${ly})`} pointerEvents="none">
                <rect x={-wpx / 2} y="-15" width={wpx} height="26" rx="13" fill="#fff" stroke={o.r.accent} strokeWidth="2" />
                <circle cx={-wpx / 2 + 14} cy="-2" r="4.5" fill={o.r.accent} />
                <text x={-wpx / 2 + 25} y="3" fontSize="13" fontWeight="700" fill="#251f21">{label}</text>
            </g>; })()}
        </g>)}
    </g>;
}

export function worldBounds(count: number) {
    const slots = slotPositions(count);
    const cols = Math.max(...slots.map((s) => s[0])) + 1, rows = Math.max(...slots.map((s) => s[1])) + 1;
    const maxX = cols * (W + GAP) - GAP, maxY = rows * (D + GAP) - GAP;
    return roomBounds(0, 0, maxX, maxY);
}
export function roomBounds(ox: number, oy: number, w = W, d = D) {
    const c = [P(ox, oy, WALL_H + 60), P(ox + w, oy, 0), P(ox, oy + d, 0), P(ox + w, oy + d, -8)];
    return { x0: Math.min(...c.map((p) => p[0])), x1: Math.max(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), y1: Math.max(...c.map((p) => p[1])) };
}
export function roomOrigin(index: number) {
    const [c, r] = slotPositions(index + 1)[index];
    return [c * (W + GAP), r * (D + GAP)];
}
