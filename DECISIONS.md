# SqueegeeHQ — Build Decisions

This document records judgment calls made during the build for your review.

---

## Tech Stack Choices

### Storage: Dexie.js (IndexedDB) instead of SQLite + Express backend
**Decision:** Used Dexie.js for browser-native IndexedDB persistence.  
**Why:** The prompt allowed either option. A local Express + SQLite backend would require running two processes (`npm run dev` for frontend + a separate backend), and the user would need Node running in the background. Dexie gives the same reliable local-first persistence with a single `npm run dev` command, no backend process, and better offline support. Trade-off: data is tied to the browser profile rather than a file on disk (can't easily share between browsers/devices), but for a solo owner/operator CRM this is acceptable and simpler.

### State: Dexie-react-hooks (useLiveQuery) instead of Zustand
**Decision:** Dropped Zustand in favor of `useLiveQuery` from `dexie-react-hooks`.  
**Why:** `useLiveQuery` returns reactive data from IndexedDB that auto-updates when the database changes, eliminating a separate state layer. Adding Zustand on top would have been redundant — the DB is already the single source of truth with reactive subscriptions.

### Calendar: FullCalendar v6 free tier
**Decision:** Used FullCalendar's free open-source plugins (daygrid, timegrid, interaction, list).  
**Why:** The prompt specifically mentioned FullCalendar. The free version covers everything needed: month/week/day/list views and drag-and-drop rescheduling.

### Map: Leaflet + react-leaflet + OpenStreetMap tiles
**Decision:** Used public OpenStreetMap tiles.  
**Why:** Per spec — no Google Maps API key required. OSM tiles are free for non-commercial/reasonable use. For a production app with heavy traffic, the owner should consider self-hosting tiles or using a tile provider like Stadia Maps (still free/cheap, still no Google).

---

## Feature Decisions

### Date anchor: 2026-07-11
The seed data and "today" calculations are anchored to 2026-07-11 (the current date per the system context). This means the demo data has realistic past jobs and upcoming jobs visible immediately. The actual running date is used for new records created by the user.

### Quick Sale Flow → direct customer/job creation (no two-step)
The QuickSaleForm creates both the customer record and the first job in one shot. The `onSave` callback in SalesMap receives both objects and writes them to the DB atomically (customer first, then job with the new customer ID). This matches the spec: "all in one action."

### Invoices created from Jobs, not from scratch
You cannot create a standalone invoice — invoices are always generated from a completed job via "Create Invoice" in the job detail view. This is intentional: it prevents orphaned invoices and keeps financial data tied to actual work done. If you need a standalone quote/deposit invoice, that would be a future feature.

### Recurring Jobs: flag on the job, not auto-generation
The `isRecurring` flag + `recurringFrequency` are stored on the job record. Future occurrences are **not** auto-generated (e.g., no cron that generates 52 weekly jobs at once). Instead, when the owner schedules the next occurrence, they set the same recurring flag. Auto-generation was omitted because: (a) it requires a scheduler or on-boot generation logic that can create duplicate jobs if run multiple times, and (b) the owner typically re-books after completing each visit anyway. This is how Jobber also handles it by default.

### Photo Upload: field exists, UI upload not implemented
The `photos: string[]` field is on every job record and the DB schema supports it. A base64 photo upload UI was omitted to keep scope manageable — the data model is ready for it to be added.

### Revenue in Reports includes "completed" and "invoiced" jobs (not just "paid")
The dashboard and reports count a job as revenue once it's completed or invoiced, not only when marked "paid." This gives a more accurate picture of work delivered. Strict cash-basis accounting (only "paid" status) would undercount significantly since invoicing always trails completion.

### Map pins: reverse geocoding not implemented
When clicking the map, the pin's address is whatever the user types in (or the raw lat/lng). Real reverse geocoding (clicking the map auto-fills the street address) would require a geocoding API call (Nominatim/OSM has a free one but rate-limits heavily). Implementing it would make sense in v2 but was omitted here to keep the app self-contained.

### Dark Mode: `dark` class on `<html>`, toggled via localStorage
Standard Tailwind dark mode with class strategy. Toggle persists in localStorage. The toggle is in the top-right corner on desktop and in the mobile header.

### No authentication / multi-user
This is a single-owner local app. No auth layer was added — per the spec, this is a solo operator tool. Adding auth would require a backend.

---

## What's Production-Ready

- All 7 core modules (Dashboard, Customers, Jobs, Map, Invoices, Reports, Settings) are functional end-to-end
- Seed data is removed and replaced with real user data as soon as any record is created
- Dark mode, responsive design, and mobile layout
- No console errors on normal usage paths

## What Would Be v2

- Auto-generated recurring job occurrences
- Photo upload for before/after job photos
- PDF invoice export (print-to-PDF works via browser)
- Email/SMS invoice sending
- Route optimization for day's jobs
- Neighborhood "worked territory" overlay on the map
- Push notifications / reminders for follow-up callbacks
- Multi-user / auth layer if scaling beyond solo owner
