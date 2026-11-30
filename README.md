# RGM Sports Club – Sports Registration & Auction Platform

**Stack:** Bootstrap 5, HTML5, CSS3, Vanilla JavaScript ES Modules, Firebase Authentication and Cloud Firestore (Spark), Vercel static hosting.

## Quick start
1. Download/extract this project.
2. Open the folder in VS Code.
3. Run with VS Code Live Server or `python -m http.server 5500`.
4. Open `http://localhost:5500`.
5. Follow `README-COMPLETE.md` to provision the two admin accounts and configure Firestore.

## Main pages
- `index.html` – Homepage
- `player-register.html` – Player registration
- `owner-register.html` – Owner/franchise application
- `players.html` – Approved public player directory
- `registration-status.html` – Privacy-safe status lookup instructions (public lookup is not enabled)
- `admin-login.html` – Admin login
- `admin-dashboard.html` – Role-scoped admin control panel
- `cricket-auction.html` – Cricket auction broadcast screen
- `volleyball-auction.html` – Volleyball auction broadcast screen
- `auction-results.html` – Public auction results
- `team-squads.html` – Public team squads

## Important
Do not accept live payments until you have configured Firestore Rules, created the two admin UID documents, and tested both roles. This is a Firebase Spark browser-only implementation; production-grade tamper-resistant auction settlement and abuse protection require a trusted backend. See `README-COMPLETE.md` for the limitations and setup instructions.
