# Keari rename, UI copy, images and theme — 26 December 2026

Status: accepted after the first household M1 review.

## Rename

The product is Keari. The rename covers visible branding, metadata, package and
CLI names, documentation, test accounts, local database identifiers, Compose
project/default volume names and the public repository/image naming. The old
GitHub repository URL redirects. The old Compose volume is not deleted; the new
Compose project starts its own database volume.

## UI copy

Subtitles, explanatory paragraphs, helper text, instructional hints/placeholders
and instructional empty-state text are removed. The UI uses labels, values,
controls, errors and directly necessary status only. This is a standing rule in
`AGENTS.md`; removed copy is not to be replaced with shorter prose unless the
user explicitly asks for specific copy.

## Click-to-edit

Project title, product name and account display name use an inline editor on the
display surface. Enter or click-away saves; Escape cancels. The multi-field edit
dialogs remain for the other fields and no longer duplicate the title/name.

## Theme, profile overflow and mobile navigation

The theme follows the operating system by default. The profile overflow offers
Auto, Light and Dark; the preference is stored in localStorage and applied before
paint by a small boot script. The profile overflow also contains Profile settings
and Sign out. On mobile a fixed bottom navigation replaces the top navigation.

## Images

A `media` module owns uploaded asset metadata and local file storage under
`UPLOAD_DIR` (`/data/uploads` in Compose, named `uploads` volume). Projects and
products reference asset IDs with cross-module foreign keys. Uploads are PNG,
JPEG or WebP, maximum 5 MB, detected by file signature rather than the supplied
MIME type. Image bytes are served only via membership-checked project/product
routes; newly uploaded assets can be previewed by their uploader until attached.
The product external image URL remains as a fallback. Images are not resized,
scanned, deleted or deduplicated in this increment, and orphaned assets are
possible after replacement. This is accepted for the household pilot; cleanup
and richer media handling remain later work.

These changes are post-M1 feedback. They do not add requirements, offers,
monitoring, AI or agent credentials.
