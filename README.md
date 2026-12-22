# LinkedIn Application Tracker (Firefox)

Saves a LinkedIn job when you press **Apply** / **Easy Apply**, and lists it in a local dashboard.

## Install (temporary, for development)
1. Open `about:debugging#/runtime/this-firefox`
2. **Load Temporary Add-on…** → select `manifest.json` in this folder.
3. Click the extension's toolbar button to open the dashboard.

(For a permanent install, the add-on must be signed via addons.mozilla.org.)

## What is saved
Status (applied / contacted / rejected / accepted), date, role, company, required tech stack,
optional tech stack, job description (plus the job URL). Everything lives in `browser.storage.local`
— nothing leaves your browser.

## Dashboard
Search, filter by status, sort, change status inline, click a role to edit any field, delete,
and **Export CSV** (all applications, UTF-8 with BOM for Excel).

## Notes
- Tech stacks are detected by keyword matching (`TECH` list in `content.js`). Keywords under headings like
  "Nice to have" / "Preferred" / "plus" are optional; everything else is required. Edit them in the dashboard if wrong.
- LinkedIn changes its markup often; scraping selectors are in `scrapeJob()` in `content.js`.
- Same job saved twice is deduplicated by LinkedIn job id.
