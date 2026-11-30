# RGM Sports Club – Owner Management Update

This update adds owner application management to the Owners tab in `admin-dashboard.html`.

## Owner actions
- **Approve**: changes `approvalStatus` to `APPROVED` and records approver/time.
- **Edit / Update**: edits owner name, proposed team name and mobile number.
- **Deactivate / Activate**: sets `active` to `false` / `true`. Existing owner records with no `active` field are treated as active.
- **Delete**: permanently deletes the owner application after a confirmation prompt.

## Install
Replace these files in your existing GitHub Pages project:
- `admin.js`
- `admin-dashboard.html`

No new collection or Firestore rule is required if you already use the included project `firestore.rules`: the `/owners/{id}` rule already permits update and delete for an active admin whose role matches the owner's category.

Keep your existing Firebase configuration. Publish your site and test with both Cricket and Volleyball admin accounts. A category admin can only manage owner applications in their own category.

## Important
Deactivation sets `active: false` on the owner application. It does not automatically deactivate a team or change auction records. Deleting an owner application permanently removes that application document; it does not delete a separately created team.
