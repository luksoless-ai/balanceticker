# Balance Ticker

A personal money tracker that treats your balance like a stock ticker. Add income and expenses, watch the tape move across Day, Week, Month, and Year windows, and keep every number on your own device.

Balance Ticker is a **local-first, single-user web app**: no accounts, no server database, no analytics, and no network requests at runtime. Everything is stored in your browser's `localStorage`.

## Highlights

- **Add income and expenses** with amount, label, and date. Input is validated inline before anything is saved.
- **Delete with undo** — removing an entry shows a toast for a few seconds with an Undo button; the entry comes back in its original place.
- **Current balance** (all-time), **Net kept**, and **% change** for the selected chart window. The two window metrics follow whichever chart tab is active.
- **Interactive balance chart** with Day / Week / Month / Year tabs, hover and touch tooltips, and full keyboard scrubbing (`←` / `→`, `Home` / `End`).
- **Starting balance** setting for an opening position before any tracked entries; can be zero or negative.
- **Clear all data** with a two-step confirmation.
- **Dark-only terminal aesthetic** built for desktop and small (360 px) screens, with reduced-motion support and WCAG AA color contrast.

## Getting started

Requires Node.js 20.9 or newer (built and verified on Node 26).

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

To run the production build locally:

```bash
npm run build
npm start
```

### Scripts

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start the development server                  |
| `npm run build`     | Create an optimized production build          |
| `npm start`         | Serve the production build                    |
| `npm run lint`      | Run ESLint                                    |
| `npm run typecheck` | Run TypeScript in `--noEmit` mode             |
| `npm test`          | Run the Vitest unit suite once                |
| `npm run test:watch`| Run the unit suite in watch mode              |

## How the numbers work

Everything is stored in integer cents to avoid floating-point rounding.

- **Current balance (all time)** = starting balance + all income − all expenses.
- **Window opening balance** = starting balance + the net of all entries dated before the window starts.
- **Net kept** = income − expenses for entries inside the selected window.
- **% change** = `net kept ÷ window opening balance × 100`. When the opening balance is zero or negative there is no meaningful percentage baseline, so the card shows `—`.
- **Window lookbacks** are fixed and inclusive of today:
  - **Day** — today only (intraday points).
  - **Week** — the last 7 days.
  - **Month** — the last 30 days.
  - **Year** — the last 365 days.
- The chart plots the opening balance at the left edge of the window, then daily closing balances for Week / Month / Year, or per-entry points for Day. The tooltip's "vs open" value compares the selected point with the window's opening balance.
- The starting balance only ever contributes to the baseline; it is never counted as income or as part of net kept.

### Validation rules

| Field           | Rule                                                                 |
| --------------- | -------------------------------------------------------------------- |
| Amount          | Greater than `$0`, at most 2 decimal places, at most `$9,999,999.99` |
| Starting balance| Zero or negative allowed; at most 2 decimal places and the same `$9,999,999.99` cap |
| Label           | 1–50 characters after trimming and collapsing whitespace             |
| Date            | Valid calendar date from `1900-01-01` through today (no future dates) |

## Data and privacy

- All data lives under a single `localStorage` key: `balance-ticker:v1`.
- Nothing is sent anywhere. There is no backend, no auth, no third-party script, and fonts are bundled locally via Fontsource.
- Saved data is validated on load. If the stored value is unreadable or malformed, the app starts from a clean ledger and shows a notice instead of crashing.
- If browser storage is unavailable or a write fails, the app keeps working for the session and warns that changes may not persist.
- Clearing all data removes every entry and resets the starting balance to `$0.00`. The action cannot be undone.

## Accessibility

- Skip link to the dashboard; semantic landmarks and labelled regions.
- Chart range tabs implement the tabs pattern: `role="tablist"` / `role="tab"`, roving `tabIndex`, and arrow, `Home`, and `End` key navigation.
- The chart itself is an accessible slider (`role="slider"`, `aria-valuemin` / `max` / `now` / `valuetext`) with a screen-reader summary and keyboard instructions. A visually hidden live status in the entry form and a polite live region for ledger changes announce results.
- Tooltips are supplementary; the same values are available to assistive technology through `aria-valuetext` and the summary text.
- Visible `:focus-visible` outlines, hit targets 32–48 px tall, and color choices that meet WCAG AA contrast on the dark surfaces.
- `prefers-reduced-motion` turns off the chart draw-in, panel rise-in, pulse, toast, and dialog animations.
- Settings uses the native modal `<dialog>` for built-in focus trapping and Escape handling, with explicit close and backdrop-click handlers.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router) and React 19
- TypeScript (strict)
- Tailwind CSS 4
- Custom SVG chart (no charting dependency)
- `lucide-react` icons
- Fontsource variable fonts: Space Grotesk (UI) and JetBrains Mono (numbers and labels)
- Vitest for unit tests

## Project structure

```text
src/
  app/
    globals.css        Design tokens, base styles, components, motion
    icon.svg           App icon
    layout.tsx         Metadata, fonts, document shell
    page.tsx           Renders the dashboard
  components/
    activity-list.tsx  Ledger entries with delete action
    add-entry-form.tsx Income/expense form with inline validation
    balance-chart.tsx  SVG chart, range tabs, tooltip, empty state
    balance-hero.tsx   Current balance card
    dashboard.tsx      Client orchestrator (state, undo toast, settings)
    metric-cards.tsx   Net kept and % change cards
    settings-dialog.tsx Starting balance and clear-all flow
    ticker-header.tsx  Sticky header and settings trigger
    undo-toast.tsx     Undo deletion toast
  hooks/
    use-ledger.ts      localStorage loading, persistence, mutations
  lib/
    chart.ts           Y-axis scale and tick selection helpers
    ledger.ts          Types, dates, money parsing, metrics, validation, storage
    *.test.ts          Unit tests
```

## Testing

```bash
npm test          # 36 unit tests across ledger logic, metrics, storage, and chart helpers
npm run typecheck
npm run lint
npm run build
```

The unit suite covers money parsing and formatting, label and date validation, range-window metrics (including the zero/negative starting-balance rule), chart point generation, storage sanitization and fallbacks, and chart scale/tick helpers. The UI flows (entry creation, validation errors, delete/undo, tabs, settings, clear-all, persistence across reloads, and a 360 px mobile pass) were verified in a real browser.

## Scope notes

- v1 intentionally has no entry editing — delete an entry and add it again if you need to change it.
- Data does not sync between browsers or devices; use the same browser profile to keep your ledger.
- Currency is fixed to USD with US formatting.
 
