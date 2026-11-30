# RGM Sports Club – Payment QR Display Fix

## What was wrong

The admin dashboard saves uploaded images as separate Firestore documents:
- `siteAssets/cricketQr`
- `siteAssets/volleyballQr`
- `siteAssets/logo`

But the player registration page was trying to read QR image fields from `siteSettings/public`. That mismatch caused the QR placeholder to appear even after the admin page reported that settings were saved.

## What this update changes

- The registration page reads the cricket and volleyball QR images from the same `siteAssets` documents that the admin dashboard writes.
- The admin Assets & Settings tab loads and displays the already-saved logo and QR images after refresh.
- Selecting no new file keeps the existing saved image; browser file inputs naturally reset after a page reload, but the saved image preview remains visible.
- Existing fee and payment-instruction settings continue to load from `siteSettings/public`.

## Install

1. Extract this ZIP.
2. Replace `admin.js`, `admin-dashboard.html`, and `registration.js` in the existing GitHub repository.
3. Commit and push the changes.
4. Wait for GitHub Pages to deploy.
5. Open the admin dashboard and hard-refresh (`Ctrl + Shift + R`).
6. Open the public player registration page and hard-refresh (`Ctrl + Shift + R`).
7. Select Cricket or Volleyball to confirm the matching QR appears.

## Firestore rules

No new rule is required if the deployed rules already contain:

```javascript
match /siteAssets/{assetId} {
  allow read: if true;
  allow write: if activeAdmin();
}
```

Do not make the whole database publicly writable. The QR documents are stored separately so the public settings document stays small and avoids Firestore's 1 MiB document-size limit.
