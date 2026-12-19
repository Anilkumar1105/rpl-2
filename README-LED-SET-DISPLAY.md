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


## Final squad publication and LED squad board

- The LED Franchise Squad & Purse Board now lists each purchased player and the winning price alongside team purse, spent amount, bought count, and available slots.
- In Admin Auction Control, use **End Auction & Publish Squads** to publish the category's final team squads to the public Team Squads page.
- The same control becomes **Auction Ended · Reopen Auction**. Reopening hides that category's public squad page until it is ended again.
- The public Team Squads page shows only categories whose auction has been ended by an Admin.
- Team name, owner and logo can already be edited from Admin Dashboard → Teams → Edit team; changes are synced to the public team record.
- No Firestore rules or indexes change is required: public reads are already allowed for `currentAuction`, `publicTeams`, and `publicPlayers`, and active admins already have write permission on `currentAuction`.
