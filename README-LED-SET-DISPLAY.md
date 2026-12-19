# RPL Season 2 – LED Set Display Update

## Changes
- LED pages now show a prominent `RUNNING SET · 01` badge (set number follows the selected player's assigned auction set).
- Admin player loading, live bid updates, and SOLD/UNSOLD settlement all write `setNumber` to `currentAuction/{category}` so the LED badge remains visible throughout the result hold.
- The LED layout is tuned for a 16:9 large display: compact header, larger player stage, smaller franchise purse cards, two rows of team cards, and no page scroll/footer on supported desktop display sizes.
- The public LED pages do not show an Upcoming Players list; only the active player's current set is shown.
- Both Volleyball and Cricket LED pages use the same layout and set badge.

## Deployment
Replace the project files with this ZIP and redeploy. No Firestore rules or composite index changes are required for this UI/set-number update. Set numbers are read from the existing `auctionSets.sequence` field.

If a player is not assigned to an auction set, the badge displays `WAITING FOR SET` until a set number is written.
