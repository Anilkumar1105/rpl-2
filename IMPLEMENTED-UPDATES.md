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
