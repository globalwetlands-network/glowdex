# Test fixtures — not site content

The `.md` and `.json` files in this folder are **test fixtures**. They stand in for a context
bundle's `app/faq.md`, `app/glossary.md`, `app/how-it-works.md` and `manifest.json` in the unit
and component tests. They are **never shown on the site**: the app reads copy only from the data
store (the manifest's `context_path`), or, for a legacy dataset, from the copy in the repo.

Edit them freely to test parsing and rendering, but never take wording from them for the site.
The agreed wording lives in the "MBCAM-landing-copy" Google Sheet, from which the bundle's
files are produced.
