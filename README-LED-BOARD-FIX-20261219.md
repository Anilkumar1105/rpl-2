# RPL Season 2 – LED Team Board & Auction Insights Fix

## Changes
- Rebuilt the Team Purse & Squads drawer grid with explicit two-column rows, no inherited fixed grid rows, equal-height cards, and internal scrolling.
- Team cards are keyboard and mouse accessible. Selecting a card opens a team detail dialog with full purchased squad, jersey numbers, sold prices, remaining purse, spent amount, bought count, and available slots.
- Added a compact Latest Sold panel and animated Top 5 Highest Bids ticker beneath the main player spotlight.
- Public player records now receive `auctionUpdatedAt` when sold; undo clears it. This timestamp is used to identify the latest sold player reliably.
- Applied to both Volleyball and Cricket LED pages.

## Deployment
Replace the project files and redeploy to Vercel. No Firestore rules or index changes are required. The existing publicPlayers read permission already supports the LED display. New sales will populate the latest-sold ordering timestamp; historical sold players without that timestamp may not be chronologically ordered until new sales occur.
