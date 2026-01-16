# Security Review Packet — A11y Toolbox

**Repository:** https://github.com/unity-a11y-dev/a11y-toolbox  
**Workspace/Build Artifact Type:** Chrome Extension (Manifest V3) + optional Node/Express static server for an installation page

## 1) Summary (What this is)
A11y Toolbox is a lightweight accessibility helper used to inspect the currently open web page for common WCAG-style issues and produce exportable reports (CSV/TXT). It operates entirely on-demand (user clicks buttons in the extension popup) and injects a short-lived content script into the active tab.

The repository contains two deliverables:
- **Chrome Extension UI:** popup-based tool for analyzing the active page.
- **Optional install page server:** a local/hosted static page (served by Express) that helps users install a bookmarklet.

## 2) Repository layout / key files
- Extension manifest: [manifest.json](manifest.json)
- Extension popup UI: [popup.html](popup.html)
- Extension logic: [popup.js](popup.js)
- Extension styles: [popup.css](popup.css)
- Extension icon: [icons/icon128.png](icons/icon128.png)
- Optional server (install page): [server.js](server.js)
- Install page HTML (bookmarklet generator + in-page tool): [install.html](install.html)

## 3) Functional specifications
### 3.1 Extension (popup)
User opens the extension popup and can run these actions against the active tab:
- **Review Content Issues**: scans DOM for common issues (e.g., ambiguous link text, empty links, missing form labels, missing table headers, empty headings, malformed lists). Adds temporary outlines and numeric badges on the page.
- **Save Issues Report**: exports discovered issues to a CSV file (downloaded locally).
- **Clear Highlights**: removes badges/outlines previously injected.
- **Review Images / Save Image List**: lists images and alt-text status; optionally exports CSV.
- **Flesch‑Kincaid Grade**: extracts visible text and computes reading grade.
- **Simplify content to Grade 6**: (optional feature) sends extracted page text to an LLM endpoint for rewriting; exports simplified text as a downloaded TXT.
- **Broken Links**: checks up to 25 HTTP(S) links from the page via `HEAD` requests and reports which appear broken.
- **Review Headings / Save Heading List**: enumerates H1–H6 text and exports CSV.

### 3.2 Install page (optional)
If you run the Node server, it serves `install.html`, which generates a bookmarklet. The bookmarklet injects an “A11y Toolbox” panel into the current page and provides similar checks.

## 4) Languages / frameworks / dependencies
### Languages
- JavaScript (extension logic + server)
- HTML (popup + install page)
- CSS (popup)
- JSON (manifest, package)

### Runtime platforms
- Chrome Extension (Manifest V3)
- Node.js 18.x for the optional local/hosted install-page server

### Dependencies
- Server: `express` (see [package.json](package.json))
- Extension: no npm dependencies (plain JS/HTML/CSS)

## 5) Permissions & security-relevant capabilities
### Chrome extension permissions
From [manifest.json](manifest.json):
- `activeTab`: allows temporary access to the currently active tab after user interaction.
- `scripting`: allows programmatic injection of scripts into the active tab.

**No additional permissions** (e.g., `storage`, `tabs`, `webRequest`) are declared.

### What the extension can access
- The extension reads the DOM/text of the active page only when the user clicks a button.
- It injects temporary DOM elements (badges/outlines) for visualization.
- It creates local downloads (CSV/TXT) using `Blob`/`URL.createObjectURL`.

## 6) Data handling / privacy
### Data collected
- Page-derived information required to generate reports:
  - DOM snippets for identified issues
  - Image URLs and alt text
  - Headings text
  - Visible page text for readability

### Persistence
- No persistent storage usage was found (no `chrome.storage`, `localStorage`, IndexedDB).
- Issue data is kept in-memory for the current page session (e.g., stored on the page as `window.__A11Y_TOOLBOX_RESULTS`).

### Export
- Exports are generated locally and downloaded by the user as CSV/TXT.

## 7) Network activity (outbound requests)
This is the key area for security review.

### 7.1 Broken link checks
- The extension performs `fetch(url, { method: 'HEAD', mode: 'no-cors' })` against up to 25 page links to detect potential broken links.
- This generates outbound requests to the linked domains, initiated by user action.

### 7.2 LLM (OpenAI) text simplification — IMPORTANT
- The extension includes code to send extracted page text to `https://api.openai.com/v1/chat/completions`.
- **Current repository state includes a hardcoded API key string in `popup.js`.**

**Security impact:**
- Any hardcoded API key in a client-side extension is effectively public and must be treated as compromised.
- Page text may include sensitive information (PII/PHI/internal content). Sending it to a third party may violate policy depending on your organization’s data rules.

**Required remediation before approval (recommended):**
- Remove the hardcoded key from source control and rotate/revoke the leaked key immediately.
- Disable or remove the LLM feature for production approval, OR route requests through an approved internal service with logging/controls, OR implement a user-supplied key that is never committed (still policy-dependent).

## 8) Server component (optional)
- [server.js](server.js) runs a basic Express static file server and serves only local files from the repo directory.
- No database, authentication, or file upload endpoints.
- Intended for local use (`npm start`) or simple static hosting.

## 9) Potentially risky patterns checked
A quick review did **not** find these patterns in the codebase:
- `eval()` / `new Function()`
- remote script injection via `<script src="https://...">`
- persistent browser storage usage (e.g., `chrome.storage`, `localStorage`)

Items that *do* warrant attention:
- Hardcoded third-party API credential (see Section 7.2).
- Outbound link-check requests (see Section 7.1) may be restricted in some environments.

## 10) Recommended verification steps for security team
- Review [manifest.json](manifest.json) for declared permissions.
- Confirm all outbound destinations:
  - LLM endpoint (if enabled)
  - link-check `HEAD` requests
- Validate that no data is stored persistently.
- Run the extension in a test Chrome profile and inspect network activity via DevTools (Service Worker / Extension views).

## 11) Approval recommendation (current state)
- **Not recommended for approval as-is** due to the hardcoded API key and third-party text transmission capability.
- **Likely approvable** after removing/locking down the LLM feature and confirming outbound network behavior meets policy.
