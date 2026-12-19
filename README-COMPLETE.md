# RGM Sports Club – Complete Project Package

## Stack
Bootstrap 5, HTML5, CSS3, Vanilla JavaScript ES modules, Firebase Authentication, Cloud Firestore (Spark), GitHub and Vercel.

## Features implemented in this package
- Premium responsive homepage and registration entry points
- Player registration for Cricket (₹200 default) and Volleyball (₹150 default)
- Category-specific payment QR loaded from Firestore assets
- Browser image compression; player photos and payment proof stored in separate Firestore documents
- Owner/franchise applications and optional team logos
- Firebase Email/Password admin login
- Two separate admin roles: `cricket` and `volleyball`
- Role-scoped access to private player, owner, team, payment-proof, set and auction records
- Admin player approval/rejection and private photo/payment-proof review
- Separate sanitized `publicPlayers` and `publicTeams` collections so public pages do not read private player mobile/payment details or private team owner mobile numbers
- Team creation with ₹1,00,000 default purse
- Random approved-player sets of 10, saved to Firestore and locked after first auction result
- Admin-controlled manual SOLD/UNSOLD auction settlement, purse update and team squad update using Firestore transactions
- Re-auction of unsold players and undo of the latest un-reversed transaction
- Live Cricket and Volleyball auction broadcast pages showing the latest confirmed result
- Public approved player directory, results and team squads
- Club logo and category QR uploads stored as separate `siteAssets` documents
- CSV, XLSX and print-to-PDF reporting from the admin dashboard
- Firestore security rules and composite indexes


## RPL Season 2 live auction control (added)
- Open `auction-control.html` after signing in as the relevant Cricket or Volleyball admin.
- The admin control page provides manual paddle-based bidding: choose the franchise whose paddle is raised, then add 1,000 / 2,000 / 5,000 points or a custom increment.
- The player base price is fixed at 1,000 points. Each franchise starts with 100,000 points.
- The LED display pages `volleyball-auction.html` and `cricket-auction.html` show the current player, live bid, result state and all public franchise purse balances.
- Admins can load random players from a selected set, manually choose a player, mark SOLD / UNSOLD, pause/resume, reset a bid and undo the latest result. Unsold players can be selected again from the Unsold Pool.
- Franchise creation remains in Admin Dashboard → Teams. Volleyball allows up to 8 teams and Cricket up to 6 teams. Team names, owner details and logos can be edited there.
- Volleyball squad limits are 9–11; Cricket squad limits are 12–15. The auction controller checks the maximum squad size, available purse and minimum-squad reserve before confirming a sale.
- Open the relevant LED display on the large screen and the Auction Control page on the admin laptop. Both use the same Firestore `currentAuction` and `publicTeams` documents for live synchronization.

## Firebase project configuration
Configured using the web app settings supplied for Firebase project `rpl-2-439fd` in `firebase.js`. The Firebase Web API key is intended for browser configuration; it is not an admin password. Security is controlled by Authentication and Firestore Rules.

## Create the two admin accounts
1. Firebase Console → Authentication → Users → Add user.
2. Create an Email/Password user for the Cricket administrator and another for the Volleyball administrator.
3. Copy the Cricket user's UID.
4. Firestore → Data → create collection `admins`; create a document whose ID is exactly the Cricket UID with fields `active` (boolean) = `true`, `role` (string) = `cricket`.
5. Create another `admins` document using the Volleyball UID with `active` = `true`, `role` = `volleyball`.
6. Do not create a public admin-registration form. Only the project owner should provision or deactivate admin documents.
7. Publish `firestore.rules` in Firestore → Rules.
8. Deploy `firestore.indexes.json` or follow any index-creation link shown by Firestore.

## Initial public settings
Create `siteSettings/public` in Firestore with:
```js
{
  cricketRegistrationFee: 200,
  volleyballRegistrationFee: 150,
  cricketPaymentInstructions: "Pay ₹200 using the official Cricket QR.",
  volleyballPaymentInstructions: "Pay ₹150 using the official Volleyball QR.",
  publicAuctionMessage: "Player registration is open."
}
```
Then log in as an admin and upload the club logo and payment QR images under **Assets & Settings**. Assets are stored separately in `siteAssets/logo`, `siteAssets/cricketQr`, and `siteAssets/volleyballQr` to avoid one large Firestore settings document.

## Run locally
Use VS Code Live Server or run `python -m http.server 5500` from the project folder. Visit `http://localhost:5500`.

## Deploy
1. Push the root project files to GitHub.
2. Import the repository into Vercel as a static site.
3. Add the Vercel domain to Firebase Authentication → Settings → Authorized domains.
4. Publish Firestore Rules and indexes.
5. Create the two admin UID documents.
6. Test both admin accounts and public registration from a separate browser/incognito session.

## Important production limitations
This is a browser-only Firebase Spark implementation. It is a functional development package, but it is **not a hardened production auction backend**.
- Public registration is vulnerable to automated spam; Firestore Rules cannot provide robust IP/device rate limiting or verify UPI payments.
- Browser-side duplicate transaction checks are not race-proof.
- Admin auction writes use Firestore transactions and role checks, but a user who can alter browser code can attempt to invoke allowed admin writes in unintended sequences. Strong tamper-resistant purse accounting, state-machine enforcement, and immutable settlement need a trusted backend (Cloud Functions/Cloud Run or another server), which the Spark-only requirement excludes.
- Registration status lookup is deliberately not exposed by registration ID alone because it could leak personal data. Contact club management with your ID for status until a secure verification flow is added.
- The undo action reverses the latest un-reversed auction transaction; test it carefully with sample data before any real auction.
- Firestore Base64 image storage is quota-intensive and limited to 1 MiB per document. Compress images aggressively and monitor Spark read/write quotas. It is not a substitute for Firebase Storage.
- Vercel deployment and real Firebase end-to-end tests have not been performed by this code-generation step.

Do not accept real player payments or run a public auction until you have tested both admin roles, security rules, quotas, image limits, purse settlement and recovery procedures.


## Registration permission fix (latest patch)
- `registration.js` reads the two payment QR images only from `siteSettings/public`, matching the Admin Settings upload flow.
- It no longer queries the private `players` collection from an unauthenticated registration page.
- Duplicate transaction IDs use a private, create-only `registrationClaims` document. Claim and player record are committed atomically.
- Publish the latest `firestore.rules` from this ZIP in Firebase Console → Firestore Database → Rules. The rule for `registrationClaims` is required.
