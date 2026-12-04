# Agents office (live top-down HQ)

A page showing your AI agents as a small isometric office, one room per business (Bank & Portfolio, GFOS, Korean Red Root, Boslah). Each room has a CEO (gold star) who takes your orders and hands them to the team. Tap a person to see their tasks. Pan, zoom and pinch work on phone and desktop.

## Files (flat on purpose)
GitHub's web upload works best with a flat folder, so everything sits in one folder with no subfolders.
- main.tsx: entry point.
- App.tsx: the page (header, "Updated x min ago", selected card, tasks, briefing, questions, order box, hire request, add office).
- scene.tsx: the isometric office drawing.
- data.ts: rooms, people and roles (the fixed setup).
- style.css: styles.
- link-preview.jpg: the image used for the link preview.
- REFRESH.md: the 15-minute data refresh procedure.
Note: this page is built for the Instinct Files runtime (it imports from "@instinct/files"). It does not run standalone with plain npm. To use it elsewhere you would replace those hooks.

## How it works
- The fixed layout (rooms, people, roles) lives in data.ts.
- The changing data lives in the File's data, not in code: collection "agent-tasks" (one node per agent, props: tasks[], and for CEOs briefing and questions) and collection "feed-meta" (one node "meta" with the last-updated time).
- The page reads them live, so changing the data needs no rebuild.
- Owner-only controls (Order box on each CEO, Add office, hire approve/decline) show only for the File owner.
- The Order box wakes your agent with {type, office, ceoId, ceo, text} only when you click Send.

## How data is refreshed
A scheduled agent reads your Google Sheets every 15 minutes and rewrites the nodes that changed, then updates "meta". Full steps are in REFRESH.md. Privacy rule: no client names or amounts, no customer names, phones or addresses ever go on the page.

## Real vs placeholder
Tasks tagged "demo" (for example the hire candidate) are placeholders. Everything else comes from your sheets, chat or notes.

This package contains no private data.
