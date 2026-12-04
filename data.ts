export type Agent = { id: string; name: string; role: string; skin: string; hair: string; shirt: string; tie?: boolean; tasks: string[]; walker?: boolean; ceo?: boolean };
export type RoomDef = { id: string; kind: string; name: string; sub: string; accent: string; floor: string; agents: Agent[]; desks: number; custom?: boolean };

export const W = 10;
export const D = 8;
export const GAP = 6;
export const WALL_H = 62;

const skins = ['#f1c9a5', '#d9a577', '#b57c52', '#8d5a3a', '#f5d4b8'];
const hairs = ['#2b2321', '#4a3426', '#171414', '#6b4a2f', '#8a6b4a'];

export const baseRooms: RoomDef[] = [
    {
        id: 'bank', kind: 'bank', name: 'Bank & Portfolio', sub: 'Clients, loan files, clearances, financing proof', accent: '#2f5d8a', floor: '#d9dee4', desks: 4,
        agents: [
            { id: 'bank-ceo', name: 'Bank CEO', role: 'CEO of this office. Takes your orders and assigns them to the team', skin: '#d9a577', hair: '#171414', shirt: '#20242c', tie: true, ceo: true, tasks: ['Splitting your new request between the clerks','Checking which client files are due this week','Reviewing the team\'s status before reporting to you'] },
            { id: 'bank-pm', name: 'Portfolio Manager', role: 'Tracks every client file and deadline', skin: skins[1], hair: hairs[0], shirt: '#355f8c', tie: true, tasks: ['Reviewing this week\'s disbursement list', 'Flagging files that miss their deadline', 'Updating the portfolio summary'] },
            { id: 'bank-loan', name: 'Loan File Clerk', role: 'Prepares loan paperwork before deadlines', skin: skins[0], hair: hairs[1], shirt: '#8fb3d6', tasks: ['Checking documents on a new client file', 'Preparing paperwork for tomorrow', 'Matching guarantor details'] },
            { id: 'bank-clear', name: 'Clearance Clerk', role: 'Handles client clearances', skin: skins[2], hair: hairs[2], shirt: '#e3e8ee', tasks: ['Logging a clearance in the bank sheet', 'Closing finished clearances', 'Reconciling paid-off clients'] },
            { id: 'bank-proof', name: 'Financing Proof Analyst', role: 'Builds proof-of-financing documents', skin: skins[4], hair: hairs[3], shirt: '#5b7a99', walker: true, tasks: ['Collecting statements for a proof of financing', 'Walking a signed file to the manager', 'Checking figures against the portfolio'] },
        ],
    },
    {
        id: 'gfos', kind: 'gfos', name: 'GFOS', sub: 'The factory program: ERP for garment production', accent: '#2f7d6d', floor: '#dfe6df', desks: 4,
        agents: [
            { id: 'gfos-ceo', name: 'GFOS CEO', role: 'CEO of this office. Takes your orders and assigns them to the team', skin: '#f1c9a5', hair: '#2b2321', shirt: '#20242c', tie: true, ceo: true, tasks: ['Turning your new feature request into tasks','Reviewing the open bugs with the lead','Planning the next release with the team'] },
            { id: 'gfos-lead', name: 'Lead Developer', role: 'Builds and ships GFOS releases', skin: skins[1], hair: hairs[2], shirt: '#2f7d6d', tasks: ['Fixing a bug in purchase invoices', 'Preparing the next web and APK build', 'Reviewing a production-order change'] },
            { id: 'gfos-qa', name: 'QA Tester', role: 'Clears test data and checks each module', skin: skins[3], hair: hairs[0], shirt: '#a9cfc4', tasks: ['Testing raw materials and suppliers', 'Cleaning demo data before a backup', 'Re-testing backup import'] },
            { id: 'gfos-ops', name: 'Factory Analyst', role: 'Turns shop-floor needs into features', skin: skins[0], hair: hairs[4], shirt: '#d8e6df', tasks: ['Mapping work groups and workers', 'Writing a spec for fabric stock', 'Checking production order flow'] },
            { id: 'gfos-sup', name: 'Support Agent', role: 'Answers GFOS user questions', skin: skins[2], hair: hairs[1], shirt: '#4c9a88', walker: true, tasks: ['Answering a login question', 'Walking a fix request to the lead', 'Writing a how-to for backups'] },
        ],
    },
    {
        id: 'krr', kind: 'krr', name: 'Korean Red Root', sub: 'New brand: orders, shipping, ads, customers', accent: '#b3382f', floor: '#ece1dd', desks: 4,
        agents: [
            { id: 'krr-ceo', name: 'Korean Red Root CEO', role: 'CEO of this office. Takes your orders and assigns them to the team', skin: '#b57c52', hair: '#171414', shirt: '#20242c', tie: true, ceo: true, tasks: ['Sharing today\'s orders between the team','Checking ad results and stock','Deciding who handles the next launch task'] },
            { id: 'krr-orders', name: 'Orders Manager', role: 'Moves orders from new to delivered', skin: skins[0], hair: hairs[1], shirt: '#b3382f', tasks: ['Moving shipped orders to Delivered', 'Checking InstaPay and wallet payments', 'Chasing a returned order'] },
            { id: 'krr-ads', name: 'Ad Creative', role: 'Makes ad videos and landing page copy', skin: skins[4], hair: hairs[0], shirt: '#e8a39c', tasks: ['Drafting a short ad script', 'Picking sound effects for a reel', 'Updating the landing page'] },
            { id: 'krr-cs', name: 'Customer Care', role: 'Talks to customers and confirms orders', skin: skins[1], hair: hairs[3], shirt: '#f1d6d2', tasks: ['Confirming an order with a customer', 'Replying to a delivery question', 'Logging a complaint'] },
            { id: 'krr-ship', name: 'Shipping Coordinator', role: 'Packs and hands over parcels', skin: skins[3], hair: hairs[2], shirt: '#8f2d26', walker: true, tasks: ['Packing today\'s parcels', 'Walking a parcel to the courier', 'Updating tracking numbers'] },
        ],
    },
    {
        id: 'boslah', kind: 'boslah', name: 'Boslah', sub: 'Brand studio: identity, cards, print files', accent: '#6b4c9a', floor: '#e4dfeb', desks: 4,
        agents: [
            { id: 'bos-ceo', name: 'Boslah CEO', role: 'CEO of this office. Takes your orders and assigns them to the team', skin: '#f5d4b8', hair: '#4a3426', shirt: '#20242c', tie: true, ceo: true, tasks: ['Assigning a new design request','Reviewing proofs before they go to the client','Checking print deadlines with the team'] },
            { id: 'bos-design', name: 'Brand Designer', role: 'Designs logos, cards and print files', skin: skins[4], hair: hairs[2], shirt: '#6b4c9a', tasks: ['Polishing a business card back', 'Checking bleed on a print PDF', 'Sketching a logo variant'] },
            { id: 'bos-acc', name: 'Account Manager', role: 'Keeps clients and requests in order', skin: skins[1], hair: hairs[0], shirt: '#c5b4de', tie: true, tasks: ['Replying to a design request', 'Preparing a quote', 'Following up on a proof'] },
            { id: 'bos-prod', name: 'Print Coordinator', role: 'Prepares files for the print shop', skin: skins[2], hair: hairs[4], shirt: '#ded5ec', walker: true, tasks: ['Exporting print-ready PDFs', 'Walking a proof to the printer', 'Checking trim and bleed'] },
        ],
    },
];

export const palette = ['#2f5d8a', '#2f7d6d', '#b3382f', '#6b4c9a', '#c0832f', '#3a3a3f'];

// grows from the centre: 2x2 first, then a third column and row, and so on
export function slotPositions(n: number) {
    const out: [number, number][] = [];
    let ring = 0;
    while (out.length < n) {
        if (ring === 0) { out.push([0, 0], [1, 0], [0, 1], [1, 1]); ring = 2; continue; }
        for (let r = 0; r < ring; r++) out.push([ring, r]);
        for (let c = 0; c < ring; c++) out.push([c, ring]);
        out.push([ring, ring]);
        ring += 1;
    }
    return out.slice(0, n);
}

export function newOffice(id: string, name: string, accent: string, desks: number): RoomDef {
    return { id, kind: 'new', name, sub: 'New office: waiting for its specs', accent, floor: '#e6e3df', desks, agents: [{ id: id + '-ceo', name: name + ' CEO', role: 'CEO of this office. Takes your orders and assigns them to the team', skin: '#d9a577', hair: '#171414', shirt: '#20242c', tie: true, ceo: true, tasks: ['Waiting for your specs and first order', 'Getting the office ready'] }], custom: true };
}

export const hireCandidates: Record<string, { title: string; reason: string; agent: Agent }> = {
    boslah: { title: 'Print Assistant', reason: 'Print proofs are piling up and the coordinator is the only one handling them.', agent: { id: 'bos-assist', name: 'Print Assistant', role: 'Helps prepare and check print files', skin: '#b57c52', hair: '#171414', shirt: '#9c86c2', tasks: ['Checking a proof against the print spec', 'Sorting proofs by deadline'] } },
};
