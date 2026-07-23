# SqueegeeHQ

> **Run your window washing business like a pro.**

A full-featured CRM and operations platform purpose-built for residential and commercial window washing businesses. Tracks customers, jobs, revenue, invoices, and door-to-door sales canvassing — all in a clean, fast, local-first web app.

## Quick Start

```bash
cd squegeehq
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

The app seeds itself with realistic demo data on first run — 17 customers, 45+ jobs spanning 18 months, 25 sales map pins, and pre-built invoices so everything is live on day one.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| Styling | Tailwind CSS (dark mode included) |
| Storage | Dexie.js (IndexedDB, fully local/offline) |
| Charts | Recharts |
| Calendar | FullCalendar (free open source) |
| Map | Leaflet + react-leaflet + OpenStreetMap (no API key needed) |
| Icons | lucide-react |
| Routing | React Router v6 |

## Features

### Dashboard
- Animated revenue counters: This Week / Month / Year / All-Time
- Revenue trend bar chart (weekly / monthly / yearly toggle)
- Today's route with job status
- Recent activity feed

### Customers (CRM)
- Full customer database with search, filter, sort
- Property details (stories, windows, screens, hard water, access notes)
- Lifetime value + job history per customer
- Residential vs. commercial, recurring plan tracking

### Jobs & Schedule
- FullCalendar with month/week/day/list views
- Drag-and-drop to reschedule jobs
- Job status pipeline: Requested → Scheduled → In Progress → Completed → Invoiced → Paid
- Recurring job support (weekly through annually)
- One-click invoice creation from completed job

### Sales Map (Door-to-Door)
- Interactive Leaflet map — click anywhere to log a door knock
- 5 pin statuses with color-coded icons: Sold, Interested, Not Home, Not Interested, Callback
- Real-time today's stats: doors knocked, sold, conversion rate
- **Quick Sale flow**: from a sold pin, a streamlined 30-second form creates the customer, schedules the job, and drops you back on the map

### Service Catalog
- 12 pre-built services: window cleaning, screens, gutters, pressure washing, solar panels, skylights, and more
- Per-job pricing override + optional cost/margin tracking
- Fully editable in Settings

### Invoices
- Auto-generate invoices from completed jobs
- Mark paid with payment method (cash, check, Zelle, Venmo, card)
- Overdue tracking, outstanding balance summary

### Reports
- Revenue over time (bar chart, weekly or monthly)
- Revenue vs. estimated profit side-by-side
- Revenue by service type (ranked bar chart)
- Top customers by lifetime value
- Door-knocking conversion breakdown

### Settings
- Business info (name, phone, email, address)
- Full service catalog editor (add/edit/toggle active)
- Crew member management

## Data Storage

All data is stored in the browser's IndexedDB via Dexie.js — no server, no account, no internet required after first load. Data persists across browser sessions automatically.

To reset to demo data: Settings → Business → "Reset to Demo Data".

## Building for Production

```bash
npm run build
```

Output goes to `dist/` — serve it with any static file host (Netlify, Vercel, local nginx, etc.).
