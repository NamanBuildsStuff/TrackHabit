# TrackHabit

A minimalistic, mobile-first habit tracking web app with cloud sync (Supabase), custom entry types, scheduled reminders, and clean data visualizations.

## Features
- **Custom entry types:** Checkbox (done/undone), Digits (weight, water, pages, minutes with units & goals), and Text (quick notes & daily highlights).
- **Flexible schedules & reminders:** Pick specific weekdays, attach one or more reminder times, get browser notifications, or export recurring `.ics` calendar alerts to your phone.
- **Graphs & insights:** Line/area trend charts for numeric habits, completion bar charts, searchable text timelines, streaks, and a 12-week activity heatmap.
- **Cloud-first & AI-agent ready:** Backed by Supabase PostgreSQL (`habits`, `habit_entries`, `user_preferences`, and `habit_log_view`) with Row-Level Security plus one-click CSV/JSON export.
- **Mobile & desktop PWA:** Responsive design with mobile bottom navigation, dark/light themes, and Add to Home Screen support.

## Local Development

```bash
npm install
npm run dev
```

## Deployment (GitHub Pages)
Pushes to `main` automatically build and deploy to GitHub Pages via `.github/workflows/deploy.yml`.
