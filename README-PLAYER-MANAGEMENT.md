# RGM Sports Club – Player management update

## Added to Admin Dashboard > Players
- Edit player name, jersey number, mobile, village and payment reference.
- Save changes to the private `players` document and sync approved active players to `publicPlayers`.
- Deactivate / activate a player. Deactivated players are removed from the public player list and excluded from random sets and auction selection. Reactivating an approved player republishes the public player record.
- Permanently delete a player who has not been sold. Sold players are protected from deletion to preserve auction and team-purse history; deactivate them instead.
- Player photos and payment proof documents are retained when a player record is deleted, for audit purposes.

## Install
Replace `admin.js` and `admin-dashboard.html` in your GitHub Pages project with the files in this package. The included `firestore.rules` already allows category-scoped admin updates/deletes to `players` and category-scoped deletes from `publicPlayers`; publish the included rules only if they match your currently deployed rules and preserve any additional rules you have added.

## Notes
- Existing player documents without an `active` field are treated as active.
- Deactivation does not delete registration/payment history.
- A sold player cannot be permanently deleted through the dashboard.
