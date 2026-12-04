# Agents office: 15-minute refresh procedure (self-contained)
(Ids are placeholders in this public copy; the live procedure given to the refresher agent has the real ids.)

GOAL: keep the "tasks" on the agents office page current by re-reading the user's Google Sheets and rewriting File data. No build or publish needed. The page reads data live.
File: <FILE_ID> (PRIVATE, never change access). URL: <FILE_URL>
Read-only on Drive. Never send messages to anyone. Never edit the sheets.

## Data model (already in the File)
- Collection "agent-tasks": one node per agent, node id = agent id. Props:
  tasks: [{title, status, source, due?: "YYYY-MM-DD", detail?}]
  CEO nodes only also have: briefing {status, text}, questions [{text, since?}]
- Collection "feed-meta": one node, id "meta". Props: asofIso (ISO with +02:00), asofLabel ("3 Dec 2026, 7:58 PM Cairo"), asof, sources[].
- status vocab: todo, doing, done, blocked, ongoing, idle. source vocab: sheet, orders, chat, note, demo.
- Agent ids: bank-ceo, bank-pm, bank-loan, bank-clear, bank-proof | gfos-ceo, gfos-lead, gfos-qa, gfos-ops, gfos-sup | krr-ceo, krr-orders, krr-ads, krr-cs, krr-ship | bos-ceo, bos-design, bos-acc, bos-prod | bos-assist (hire candidate, placeholder only).
- Inspect current state: tools file read --file-id $F --data --json   (nodes are in .data.nodes)

## Step 1: read sheets (default Google account the owner's default Google account, read only)
Life Manager "الحياه" id <LIFE_MANAGER_SHEET_ID>. Task tabs use columns A..G = task no, task, due date, due time, done, confirm time, notes; data starts around row 7.
  tools google-sheets read-range --spreadsheet-id <LIFE_MANAGER_SHEET_ID> --range "شيت البنك!A1:G60" --value-render-option FORMATTED_VALUE --include values --json
  same for tabs: "Gfos ERP", "Korean red root", "portfolio manager", and Boslah's tab if one exists (use the sheet's tab list; tools google-sheets has a get/list-tabs action).
  (Tab names must match the sheet exactly; if a range errors, list tabs and retry.)
KRR orders sheet id <KRR_ORDERS_SHEET_ID>, tab "الأوردرات" (summary block at top, then one row per order):
  tools google-sheets read-range --spreadsheet-id <KRR_ORDERS_SHEET_ID> --range "الأوردرات!A1:Z60" --value-render-option FORMATTED_VALUE --include values --json
Row meaning: a task row with "done" ticked = status done, else todo (due date passed and not done = still todo, keep due).

## Step 2: map to agents
- Bank sheet rows: BANK-xxxx tasks go to bank-loan (disbursement/paperwork) or bank-clear (clearance papers/calls), by what the task says. bank-ceo gets one summary task: "Review the bank sheet: N tasks, X done, Y open" (status doing if any open, done if all done). bank-pm from the portfolio manager tab (if empty: one task "Portfolio manager sheet has no tasks yet", status idle). bank-proof keeps its existing question task unless the sheet changes.
- GFOS rows: GFOS-xxxx -> gfos-lead (or gfos-qa/ops/sup by content). gfos-ceo summary: "Review the GFOS sheet: N work sessions logged, ...".
- KRR: krr-ceo summary "Orders sheet: N orders, T EGP in sales, D delivered, R returned" (T, D, R from the top summary block). Each order row: new -> krr-orders task "Order K: new, <payment method>, <city>. Confirm and ship" (todo); shipped -> krr-ship task "Order K: shipped, <payment method>, <city>. Track to delivery" (doing); delivered/returned/cancelled -> done.
- Boslah: sheet tab was empty; keep existing chat-based tasks (source chat). Only change if a Boslah tab gets rows.
- Keep any existing task whose source is chat, note or demo unless the user says otherwise.

## Step 3: PRIVACY (hard rule)
NEVER put on the page: client names, loan or money amounts for bank clients (say "a client"), customer names, phone numbers, addresses, national IDs, emails. For KRR only: order number, city, payment method, status, and the summary totals (count and EGP total). If unsure, leave it out.

## Step 4: write only if something changed
1. Build the new props for each agent. Compare with the current node (tools file read --data). If a node's tasks are identical, do NOT write it.
2. For each changed node, write props with update-node (small JSON can be inline with --props):
   tools file update-node --file-id <FILE_ID> --id krr-orders --props '{"tasks":[{"title":"Order 2: new, e-wallet, Alexandria. Confirm and ship","status":"todo","source":"orders","due":"2026-11-21"}]}' --json
   (Or write a file in /tmp, run tools workspace put --path FILE, and use --props-file FILE.)
   tasks replaces the whole list for that agent, so always send the full list.
3. Never overwrite briefing or questions on CEO nodes unless the source data changed them (update-node only changes the props you name, so just omit them).
4. Placeholders (source "demo", e.g. bos-assist and the 3 demo tasks) stay tagged "demo". Do not present them as real.
5. If you wrote anything, update meta (every run, even when no task changed, so "Updated x min ago" stays fresh):
   tools file update-node --file-id <FILE_ID> --id meta --props '{"asofIso":"<now ISO +02:00>","asofLabel":"<d Mon yyyy, h:mm AM/PM Cairo>","asof":"<yyyy-mm-dd HH:MM>"}' --json
   Get time with: TZ=Africa/Cairo date +%Y-%m-%dT%H:%M:%S+02:00
   Cairo is UTC+2 in winter; check the offset if DST applies.
   Note: the page shows an amber dot if meta is older than 40 min, so always touch meta on every run.

## Step 5: do NOT
- Do not handle the owner's Order button. Those wakes (file.interaction, content type agents-office.order, with office, ceo, text) go to the main agent, not the refresher. If one reaches you, forward it to main untouched.
- No build/publish, no access change, no sending, no sheet edits.
- Report to main only when something unusual happens (sheet unreadable, new unexpected rows, a privacy doubt), otherwise stay quiet.
