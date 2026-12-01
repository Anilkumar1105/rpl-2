# RPL Season 2 – Registration and Automatic Sets Update

## Changes
- Player registration now requires a jersey size (XS, S, M, L, XL, XXL, XXXL) and saves it to Firestore.
- Admin player editing now supports replacing the player photo, updating jersey size, and changing the assigned set number.
- Players are assigned sequentially per category: registrations 1–10 go to Set 1, 11–20 to Set 2, and so on.
- A set is automatically marked locked when it reaches 10 players. Admins can manually lock/unlock a set or move a player to another set.
- Existing player records are assigned set numbers when an admin first opens or refreshes the dashboard.

## Important Firebase step
Deploy the updated `firestore.rules` before accepting registrations with this version. The registration form now uses the `registrationCounters` collection to allocate set positions safely when multiple people register at nearly the same time.

Using Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

Or copy the updated rules from `firestore.rules` into Firebase Console → Firestore Database → Rules and publish them.

## Notes
- No Firebase Storage or Cloud Functions are used; uploaded player images remain compressed in Firestore documents, consistent with the existing Spark-plan project design.
- Set numbering is separate for Cricket and Volleyball.
- The updated JavaScript files passed Node syntax checks. Live Firestore behavior still needs to be verified in the deployed Firebase project.
