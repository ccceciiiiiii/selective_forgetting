# Selective Forgetting – Experience-Driven Implementation Prompt

---

## 1. Core System Overview

This system is a multi-screen interactive installation composed of:

- 1 mobile device (upload)
- 1 primary interaction iPad (Ritual + Instructions)
- 4 display iPads (Algorithm outputs)

The system is **state-driven** and must behave consistently across all devices.

---

## 2. Global Session States

The system operates in the following states:

- `landing`
- `qr_waiting`
- `processing`
- `display`
- `ritual`
- `completed`

All devices must reflect the same global state.

---

## 3. Screen Definitions (Based on Figma)

---

### Screen 1 — Landing Page (Scrollable)

Route: `/`

Behavior:

- Full-screen black background
- Vertical scroll experience

Sections:

---

#### Section A — Title

Large typography:

"Memory Triage Lab"

---

#### Section B — Narrative Text

Display text progressively:

"You have thousands of photos..."

(keep exact text structure)

---

#### Section C — Algorithm Columns

4 vertical columns:

1 — Happiness  
2 — Event  
3 — Aesthetic  
4 — Engagement  

Each includes:

- short description
- vertical typography

---

#### Section D — Scroll Trigger

At bottom:

- small downward arrow indicator

---

### Transition

When user scrolls to bottom:

→ auto transition to Screen 2

---

---

### Screen 2 — QR Upload Page

Route: `/entry`

Display:

- centered QR code
- text:

"Select exactly 20 photos"
"Enter the Lab"

---

Behavior:

- QR opens `/upload` on mobile
- system waits for session creation

---

---

### Screen 3 — Algorithm Display (iPads B–E)

Route: `/display?type={algorithm}`

Each iPad shows:

- full-screen image
- slideshow (3–5 seconds per image)

---

#### Overlay:

- short AI-generated caption
- positioned bottom-center

---

#### Behavior:

- images fill screen (object-fit: cover)
- no UI chrome

---

---

### Screen 4 — Ritual Grid (ALL iPads)

Route: `/ritual`

Triggered when state = ritual

---

Display:

- full-screen grid
- all images (union of all algorithm outputs)

---

---

### Screen 5 — Ritual Interaction (iPad A ONLY)

Interaction enabled only on iPad A

---

#### On Tap:

1. Image becomes pixelated (200–400ms)
2. Image fades to black (300–600ms)
3. Image disappears

---

#### Requirements:

- animation must feel intentional (not instant)
- deletion must propagate to ALL devices

---

---

## 4. Interaction Rules

---

### Upload

- exactly 20 images required
- compress before upload

---

### Slideshow

- autoplay only
- no manual control

---

### Ritual

- user must delete ≥ 20% of images
- show progress count

---

---

## 5. Synchronization Logic

---

### Polling (MVP)

Every 3 seconds:

- GET /session/active
- GET /results/{session_id}
- GET /ritual/{session_id}

---

### Deletion

When user deletes:

POST /ritual/{session_id}

All devices must:

- remove same image
- play same animation

---

---

## 6. Visual Style Constraints

---

- background: black (#000)
- typography: large, high contrast
- minimal UI
- no buttons except necessary prompts
- cinematic spacing

---

---

## 7. Animation Requirements

---

### Scroll (Landing)

- fade-in text
- vertical motion

---

### Display

- crossfade between images

---

### Ritual

- pixelation → fade → remove

---

---

## 8. System Constraints

---

- only one active session
- no persistent storage
- auto-delete after completion

---

---

## 9. Implementation Priority

---

Build in this order:

1. Landing page (scroll experience)
2. QR + upload flow
3. Slideshow display
4. Ritual grid
5. Sync deletion
6. AI captions (optional enhancement)

---

---

## 10. Critical Goal

The system must feel like:

> A continuous transformation of memory across space,
not a collection of separate screens.