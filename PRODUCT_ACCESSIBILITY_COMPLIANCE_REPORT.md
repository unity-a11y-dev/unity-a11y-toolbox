# Product Accessibility Compliance Report — A11y Toolbox

**Product:** CT Accessibility (A11y) Toolbox (Chrome Extension + optional Bookmarklet Install Page)

**Report date:** 2026-01-15

**Prepared by:** Engineering (repository maintainer)

**Version reviewed:**
- Extension manifest version: `1.0` (see [manifest.json](manifest.json))
- Bookmarklet/in-page panel: generated from [install.html](install.html)

## 1) Executive summary
This report documents the current accessibility compliance status of the **A11y Toolbox user interface itself** (the Chrome extension popup UI and the injected bookmarklet panel UI) against **WCAG 2.2 Level AA**.

**Status:** *Partially verified.*
- Several high-impact accessibility behaviors were reviewed via code inspection and remediated (notably focus visibility, target sizes for issue-jump controls, and bookmarklet dialog focus management).
- A full WCAG 2.2 AA conformance determination **cannot be made from static review alone**. Manual testing is still required (keyboard-only, screen reader, zoom/reflow, and contrast checks in the running UI).

Important distinction:
- The toolbox is an **accessibility testing aid** intended to help find issues on *other web pages*. This report evaluates whether *the toolbox UI itself* is accessible.

## 2) Scope
### In scope
- Chrome extension popup UI: [popup.html](popup.html), [popup.css](popup.css), [popup.js](popup.js)
- Bookmarklet install page UI: [install.html](install.html)
- Bookmarklet injected panel UI (the floating panel created on the target page) — defined inside [install.html](install.html)

### Out of scope
- Accessibility conformance of arbitrary third-party pages tested by the tool.
- Browser accessibility support limitations outside of product control.

## 3) Applicable standard
- **WCAG 2.2, Level AA**

Notes:
- The extension description references WCAG 2.2 AA (see [manifest.json](manifest.json)).
- The README currently mentions “WCAG 2.1 AA compliance checking” as a feature statement (see [README.md](README.md)). This is a documentation consistency issue; it does not by itself indicate product UI conformance.

## 4) Conformance approach & methodology
### What was performed
- **Static code review** of markup, event handling, ARIA usage, focus styles, and keyboard operability patterns.
- **Targeted remediation** where clear WCAG 2.2 AA risks were identified from code.

### What remains required to complete verification
- **Manual testing in the running product UI** using:
  - Keyboard-only navigation
  - Screen readers (NVDA/JAWS/VoiceOver as applicable)
  - Zoom and reflow checks (up to 400%)
  - Contrast checks against rendered colors (including focus indicators)

Because this repo is a browser extension + bookmarklet, final results depend on actual runtime rendering (browser theme, OS high-contrast modes, font metrics, etc.).

## 5) Accessibility-relevant product behaviors (current implementation)
### 5.1 Keyboard operability
- Popup uses native HTML buttons and headings (generally keyboard accessible by default).
- Bookmarklet panel uses native HTML buttons.
- Issue “jump-to” controls are implemented as `<button>` elements and should be keyboard-activatable.

### 5.2 Focus visibility & focus management
- Popup buttons implement visible focus styling.
- Issue jump buttons have an explicit focus indicator (outline) sized to be noticeable.
- Bookmarklet panel now:
  - Moves focus to the Close button when opened
  - Restores focus to the previously focused element when closed

### 5.3 Status messaging
- Popup results regions use `aria-live="polite"`.
- Bookmarklet output region uses `role="status"` and `aria-live="polite"`.

## 6) Remediations completed (2026-01)
These changes were implemented to reduce common WCAG 2.2 AA failures:
- **Focus visibility for issue jump controls** in popup: moved focus indicator to the button itself and ensured strong contrast on light backgrounds ([popup.css](popup.css)).
- **Target size + focus visibility** for issue jump controls in bookmarklet panel: minimum 24×24 CSS pixels and visible focus ring ([install.html](install.html)).
- **Bookmarklet dialog focus management**: focus into panel on open; restore focus on close; removed inline close handler in favor of JS listener ([install.html](install.html)).

## 7) WCAG 2.2 AA conformance status (UI)
This table focuses on criteria most relevant to a small, interactive tool UI. Items marked **Not fully evaluated** require runtime testing.

Legend:
- **Supports**: no issues found in review; still requires runtime confirmation.
- **Partially supports**: some aspects appear compliant; risks/unknowns remain.
- **Not fully evaluated**: cannot determine without manual testing.

| WCAG 2.2 Success Criterion | Level | Status | Notes / Evidence |
|---|---:|---|---|
| 1.1.1 Non-text Content | A | Partially supports | Popup image has `alt`. Badge-only indicators on tested pages are visual; tool provides text list in panel/popup but needs runtime verification with SR. |
| 1.3.1 Info and Relationships | A | Partially supports | Popup uses headings and sections. Bookmarklet uses `role="dialog"` and headings. Needs SR verification. |
| 1.3.2 Meaningful Sequence | A | Not fully evaluated | Requires runtime navigation order verification. |
| 1.4.3 Contrast (Minimum) | AA | Not fully evaluated | Requires rendered contrast checks for all text states (default/hover/focus). |
| 1.4.10 Reflow | AA | Not fully evaluated | Verify at 400% zoom (popup and injected panel). |
| 2.1.1 Keyboard | A | Partially supports | Buttons are keyboard-activatable by default; confirm no keyboard traps and all actions reachable. |
| 2.1.2 No Keyboard Trap | A | Not fully evaluated | Confirm runtime; bookmarklet dialog does not intentionally trap focus. |
| 2.4.3 Focus Order | A | Not fully evaluated | Needs runtime testing. |
| 2.4.7 Focus Visible | AA | Supports (code-based) | Explicit focus styles exist for buttons and issue-jump controls ([popup.css](popup.css), [install.html](install.html)). |
| 2.4.11 Focus Appearance (Minimum) | AA | Partially supports | Focus indicators are present and sized; contrast appears strong for dark outline on light backgrounds. Validate against rendered backgrounds. |
| 2.5.8 Target Size (Minimum) | AA | Partially supports | Issue-jump controls + close button set to min 24×24 in injected panel; popup issue-jump is 24×24. Confirm other interactive controls meet 24×24 or qualify for exceptions. |
| 3.2.1 On Focus | A | Not fully evaluated | Confirm no unexpected navigation/changes on focus. |
| 3.2.2 On Input | A | Not fully evaluated | Confirm actions only occur on explicit activation (click/Enter/Space). |
| 3.3.2 Labels or Instructions | A | Partially supports | Buttons have visible labels; close button has aria-label. Needs SR verification for overall clarity. |
| 4.1.2 Name, Role, Value | A | Partially supports | Native controls generally satisfy; confirm any dynamically injected controls expose accessible names properly. |
| 4.1.3 Status Messages | AA | Partially supports | `aria-live`/`role="status"` used; confirm announcements are accurate and not overly verbose. |

## 8) Known risks / open items (needs verification)
To complete a compliance determination, the following must be verified in the running UI:
- Screen reader experience (NVDA/JAWS/VoiceOver): headings, button names, status announcements.
- Zoom/reflow at 200% and 400%: no loss of function; no unexpected two-dimensional scrolling for the tool UI.
- Contrast across all states (hover/focus/disabled if any) including focus indicator contrast.
- Target size (2.5.8) for all interactive elements in both UIs (buttons, issue numbers, close button).

## 9) Recommended verification test matrix
Minimum recommended environments:
- **Windows 11**: Chrome + NVDA
- **macOS**: Chrome/Safari + VoiceOver

Basic steps:
1. Open the popup; Tab through all controls; activate each with Enter/Space; confirm results region updates are announced.
2. Generate content issues; use issue-number jump controls via keyboard; confirm focus moves to the target element and focus remains visible.
3. Open bookmarklet panel; confirm focus lands on Close; Tab through all buttons; close and confirm focus restores.
4. Repeat at 400% zoom; confirm the UI remains usable.

## 10) Contact
For questions about this report or to coordinate accessibility verification:
- Repo/workspace owner: (fill in)
- Issue tracking: (fill in)
