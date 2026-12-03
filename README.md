# ToneShift

> **Shift the tone without losing your point** — A 100% local, zero-API-key tone-shifting web app built with plain HTML5, CSS3, and vanilla JavaScript.

---

## The Problem Everyone Faces

Every day, people write dozens of high-stakes messages across email, Slack, Teams, academic threads, and support tickets—often under time pressure or emotional friction. That creates two recurring traps:

1. **Saying what you mean, but sounding harsher than intended:** When you are rushed, frustrated, or setting a firm boundary, raw notes can come across as blunt, defensive, or cold—creating unnecessary friction with teammates, mentors, clients, or support agents.
2. **Softening your message so much that you lose your point:** Over-polishing or adding endless apologies can bury your actual request, deadline, or boundary until the other person misses what you are asking for.

On top of that, many browser-based writing tools require accounts, API keys, cloud round-trips, or pasting sensitive work/academic context into third-party servers.

---

## How ToneShift Helps

**ToneShift** helps you reframe raw drafts into distinct, structured tone variants **while keeping your core ask or boundary intact**—right inside your browser with zero external calls:

- **Preserves Your Core Ask or Boundary:** Every run extracts and highlights your **Detected Intent** and **Core Ask / Boundary** in a top summary strip so your main point never gets lost during tone shifts.
- **Tailors to Real Context:** Combines your raw draft with optional **Reply-To Context** and an optional **Screenshot Attachment** (validated client-side for PNG, JPG/JPEG, and WEBP up to 5 MB with live preview).
- **Explains Trade-Offs Honestly:** Each variant card shows **Why It Works** alongside a **Misread Risk** warning so you can pick the right phrasing for your relationship and situation.
- **Fine-Tunes in One Click:** Use **Quick Tweak** pills (`Make Shorter`, `Softer Opening`, `Clearer Next Step`) on any variant card to adjust phrasing locally with instant feedback.
- **Inspectable Structured Output:** Toggle **View Raw JSON** at any time to inspect or copy the exact structured payload powering the UI.
- **100% Local & Private:** Runs completely in client-side vanilla JavaScript with no API keys, backend server, or build pipeline required.

---

## Key Features

- **Draft & Context Inputs:** Raw message textarea, optional reply-to message context, and drag-and-drop/browse screenshot uploader with size (≤ 5 MB) and format validation.
- **Domain Chips (Single-Select):** `Academic / Mentor`, `Team / Work`, `Support / Follow-Up`, `Boundary / Decline`, `Everyday / Quick`.
- **Tone Chips (Multi-Select):** `Polite & Clear`, `Direct & Actionable`, `Firm Boundary`, `Short & Urgent`, `Warm & Collaborative`.
- **Demo Presets:** One-click presets including *Academic Extension Request*, *Team Scope Pushback*, *Support Escalation*, *Setting a Clear Boundary*, and *Quick Status Check-In*.
- **Deep Navy & Tech-Blue Glassmorphic UI:** Frosted-glass cards, responsive two-column workspace, toast notifications, clipboard copy, and a **Day / Night** theme toggle.

---

## Project Structure

```text
toneshift/
├── index.html   # Page markup, layout regions, controls, and script wiring
├── styles.css   # Deep navy & tech-blue glassmorphic styles + Day/Night themes
├── engine.js    # Local intent detection, core ask extraction, variant & tweak logic
└── app.js       # DOM state, presets, image validation/preview, JSON view & toasts
