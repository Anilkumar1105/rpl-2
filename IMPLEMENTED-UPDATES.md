# RPL Season 2 – Implemented Updates

## Public LED screens
- Increased the player photo frame size.
- Player photos use `object-fit: contain`, so the complete uploaded photo remains visible without cropping.
- Removed the Latest Sold / last-bid panel from Cricket and Volleyball LED pages. The Top 5 Highest Bids panel remains.

## Admin auction control
- Added a `−1K` bid adjustment. It decreases the current bid by 1,000 points and never goes below the 1,000-point base price.
- Added an admin-only squad transfer control. It moves a sold player between teams and updates both teams' player lists, purse balances, player ownership and public team/player records atomically.
- Preserved the selected set when the admin refreshes auction data or moves to the next random player.

## Admin dashboard
- Added a Completed / Reopen status control for each player set.
- Existing Add Team and Edit Team workflows already support team name, owner name and logo upload/replacement; these have been retained.

## Validation
- JavaScript syntax checks passed for all project `.js` files.
- This package has not been connected to or deployed against the live Firebase project. Please test Firestore permissions and the new transfer flow in a staging environment before production deployment.

## Additional updates – 1 January 2027
- Enlarged the LED player photo further; full image remains visible without cropping.
- Squad limits updated: Volleyball minimum 10 / maximum 12; Cricket minimum 11 / maximum 12.
- Added an admin-only manual player registration form for both sports. Manual entries are approved immediately and added to the upcoming auction pool and public player collection.
- Updated Firestore rules to permit the authenticated category admin (or super admin) to create approved manual player records. Public self-registration remains subject to the existing pending-registration rules.


## Team management reliability update – 2 January 2027
- Replaced prompt/confirm-based team editing with a dedicated edit modal containing team name, owner name, owner mobile, current logo preview, new logo upload and remove-logo controls.
- New logo uploads create a new approved logo record and update both the private team and public team records so the replacement is reflected on public pages.
- Improved Add Team labels, validation, responsive field widths and duplicate-name checks.
- Added Delete Team. Deletion is intentionally blocked when a team has players or auction spend/history; an empty team can be deleted from both `teams` and `publicTeams` in one batch and then recreated.
