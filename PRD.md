# Selective Forgetting - Product Requirements Document

## 1. Product Summary

### 1.1 Working Title
Selective Forgetting

### 1.2 Product Vision
Selective Forgetting is a multi-screen interactive installation that turns a user's personal photo archive into four competing algorithmic "memory versions." The experience culminates in a shared ritual in which the user deletes part of the reconstructed memory, and that deletion propagates across every screen in real time.

### 1.3 Core Statement
> "This is not your memory. This is one possible version of it."

The product should make users feel that memory is being reconstructed, filtered, and distorted by systems that are both intimate and impersonal.

### 1.4 Primary Goal
Build a temporary, session-based web system that:

- accepts exactly 20 personal photos from a mobile device
- generates 4 algorithmically curated memory versions
- displays those versions across multiple iPads in parallel
- overlays AI-generated captions that subtly distort narrative meaning
- transitions all screens into a ritualized deletion experience
- synchronizes each deletion across all devices
- deletes all uploaded and generated data at the end of the session

## 2. Experience Principles

- Ephemeral: the system should feel temporary, fragile, and intentionally non-archival.
- Distributed: memory should appear fragmented across multiple screens rather than resolved into a single authoritative view.
- Performative: the user is not only viewing output, but participating in a ritual.
- Ambiguous: captions and selections should feel plausible, but not fully trustworthy.
- Synchronized: key transitions must read as one shared event across all screens.

## 3. Scope

### 3.1 In Scope

- One active installation session at a time
- Mobile photo upload flow
- Four algorithm-specific display streams
- One interaction screen for ritual control
- Real-time status synchronization across five iPads
- AI-generated captions for displayed images
- Automatic cleanup of session data

### 3.2 Out of Scope

- Multi-user concurrent sessions
- User accounts or login
- Long-term storage or gallery history
- Manual curation tools for facilitators during a live session
- Audio, printer output, or external hardware beyond the mobile device and iPads

## 4. Users and Devices

### 4.1 Primary User
A participant in the installation who contributes personal photos and completes the ritual of forgetting.

### 4.2 Device Roles

- Mobile device: used to upload photos through a QR code entry point.
- iPad A: primary interaction screen; hosts instructions and ritual interaction.
- iPads B-E: passive display screens; each shows one algorithmic memory version.

## 5. Success Criteria

### 5.1 Experience Success

- The user can complete the full experience without staff intervention.
- The transition from upload to display to ritual feels continuous rather than broken into separate tools.
- Deletion reads as irreversible and emotionally legible across all screens.

### 5.2 Functional Success

- A session can be created, processed, displayed, ritualized, and deleted end-to-end.
- All five iPads reflect the same session state within an acceptable synchronization window.
- All uploaded and generated assets are deleted automatically after session completion or timeout.

## 6. End-to-End User Flow

### 6.1 Step 1: Entry and Upload

The user scans a QR code shown on iPad A and opens the mobile upload page.

Requirements:

- The upload route is `/upload`.
- The user must upload exactly 20 images before submission is allowed.
- Images should be compressed client-side before upload.
- Compression target:
  - maximum width: 1600px
  - maximum file size: 500 KB per image when feasible
- The UI must show upload count and progress.
- On successful submission, the backend creates a `session_id`.

### 6.2 Step 2: Processing

After upload, the system begins asynchronous processing.

Processing includes:

- image ingestion and storage
- feature extraction or scoring for each algorithm
- assignment of images into four algorithmic memory versions
- AI caption generation for selected outputs

Requirements:

- Processing must not block the display clients behind a full-screen loader.
- Display iPads should be able to show an idle or "waking" state while results become available.
- The system should support progressive rendering as each algorithm finishes.

### 6.3 Step 3: Distributed Display

Each display iPad presents one algorithmic version of the uploaded memory set.

Algorithms:

- happiness
- event
- aesthetic
- engagement

Requirements:

- Each algorithm is assigned to one dedicated route:
  - `/display?type=happiness`
  - `/display?type=event`
  - `/display?type=aesthetic`
  - `/display?type=engagement`
- Each screen should transition from idle to loading to slideshow as data becomes available.
- Slideshows should advance automatically every 3 to 5 seconds.
- Each displayed image should include an AI-generated caption when available.

Desired perception:

> The participant sees multiple competing versions of their life unfolding simultaneously.

### 6.4 Step 4: Ritual Transition

The experience enters ritual mode when either:

- all four algorithm outputs are ready, or
- a processing timeout threshold is reached

Requirements:

- All five iPads must switch into ritual mode from the same shared session state.
- The transition should feel deliberate and global, not screen-by-screen by accident.
- Ritual mode should replace slideshow behavior on every device.

### 6.5 Step 5: Ritual of Forgetting

In ritual mode, every iPad shows the same shared image grid composed of the union of images selected across all four algorithms.

Requirements:

- Only iPad A accepts touch interaction.
- iPads B-E mirror the ritual state but remain non-interactive.
- When the user taps an image on iPad A:
  - the image enters a disappearance animation
  - the deletion resolves after a short intentional delay of 0.5 to 1 second
  - the same image disappears on every iPad
- The deletion animation should suggest fragmentation, pixelation, or erosion rather than a simple hide action.
- Deleted images cannot be restored during the session.
- The interface must show ritual progress.

Initial rule:

- The user must delete at least 20% of the ritual grid to complete the experience.

Note:

- If the ritual grid contains more than 20 unique images, the completion threshold should still be expressed clearly in the UI as a count target based on the final grid size.

Optional narrative overlay:

> "This memory no longer exists."

### 6.6 Step 6: Completion and Cleanup

After the deletion threshold is reached:

- the session state changes to `finished`
- all displays move to a completion state briefly
- uploaded images, derived outputs, captions, and ritual state are deleted
- all devices return to idle mode

## 7. Functional Requirements

### 7.1 Session Rules

- Only one active session may exist at a time.
- Starting a new session should supersede any previous inactive or expired session.
- Sessions should expire automatically after a defined TTL.
- Recommended initial TTL: 5 minutes after upload completion if the experience stalls.

### 7.2 Shared Session States

The system should support the following global states:

- `idle`
- `uploading`
- `processing`
- `display`
- `ritual`
- `finished`
- `expired`

### 7.3 Display Synchronization

- Every client must poll or subscribe to the current session state.
- Initial implementation may use polling every 3 seconds.
- Ritual deletions should propagate faster than general status checks if possible.
- If a device briefly disconnects, it must recover the latest session state on reconnect.

### 7.4 Progressive Availability

- If one algorithm finishes before others, its assigned iPad may begin display without waiting for the full set.
- The system must still support a clean global transition into ritual mode.

### 7.5 Failure Handling

- If no active session exists, all iPads should remain in idle mode.
- If image processing partially fails, completed outputs should still render where possible.
- If caption generation fails, the slideshow should continue without captions rather than blocking the experience.
- If a display device loses connectivity, it should recover gracefully and resync.

## 8. Frontend Requirements

### 8.1 Application Surfaces

`/upload`

- mobile-first layout
- 20-image upload workflow
- compression before submission
- progress and validation feedback

`/ritual`

- used on iPad A
- includes instruction state, waiting state, ritual grid, and completion state
- acts as the authoritative interaction surface for deletion events

`/display?type={algorithm}`

- used on iPads B-E
- supports idle, loading, slideshow, ritual, and completion states

### 8.2 UX Requirements

- iPad layouts must be optimized for landscape orientation.
- The UI should avoid conventional dashboard styling and instead support an installation-like visual tone.
- State changes should be readable from a distance.
- Animation should feel intentional and slightly ceremonial, not purely utilitarian.

### 8.3 Frontend State

At minimum, clients should track:

- `session_id`
- `session_status`
- assigned `display_type` if applicable
- result payloads for the current screen
- deleted image IDs
- ritual completion progress

## 9. Backend Requirements

### 9.1 Responsibilities

The backend is responsible for:

- session creation and expiration
- image intake and storage
- asynchronous processing orchestration
- result aggregation by algorithm
- caption generation orchestration
- ritual state mutation and synchronization
- final cleanup

### 9.2 Suggested API Surface

`POST /upload`

- accepts compressed images
- creates a new session
- returns `session_id`

Example response:

```json
{
  "session_id": "abc123",
  "status": "processing"
}
```

`GET /session/active`

- returns the current active session and global status

Example response:

```json
{
  "session_id": "abc123",
  "status": "display"
}
```

`GET /results/{session_id}`

- returns per-algorithm result sets and captions

Example response:

```json
{
  "happiness": [],
  "event": [],
  "aesthetic": [],
  "engagement": []
}
```

`GET /ritual/{session_id}`

- returns current ritual grid and deleted IDs

Example response:

```json
{
  "grid_image_ids": [],
  "deleted_ids": [],
  "required_delete_count": 0
}
```

`POST /ritual/{session_id}`

- records a deletion event from iPad A

Example request:

```json
{
  "deleted_image_id": "img_123"
}
```

### 9.3 Implementation Note

Polling is acceptable for an initial version. If synchronization feels too slow during ritual interactions, consider moving deletion events to WebSockets or Server-Sent Events while keeping the rest of the app on polling.

## 10. Data and Storage

### 10.1 Stored Data

- uploaded source images
- processed image metadata
- algorithm result groupings
- generated captions
- ritual state
- session metadata

### 10.2 Storage Recommendations

- object storage for uploaded and derived image assets, such as S3 or R2
- document or relational storage for session and ritual state

### 10.3 Data Retention

- No session data should persist beyond the active experience window.
- All uploaded and generated data must be deleted on completion or expiry.
- Deletion should include source files, derived files, captions, and state records.

## 11. Non-Functional Requirements

- The system should feel responsive across five devices on the same local network.
- Ritual deletions should appear synchronized closely enough to read as a single shared act.
- The experience should degrade gracefully under partial failure.
- The full interaction should require no persistent login or operator dashboard.
- The installation must be stable enough for repeated sessions in a gallery or critique setting.

## 12. Open Product Decisions

These items should be resolved before implementation is finalized:

- How many images should each algorithm surface: all 20, a subset, or weighted repeats?
- What exact processing timeout should force the ritual transition?
- Should the deletion threshold be fixed at 20% or configurable by the facilitator?
- Are captions always generated for every displayed image, or only for a curated subset?
- Should a completion screen linger for a fixed duration before resetting to idle?

## 13. MVP Definition

The MVP is successful if it can:

- accept 20 uploaded images from a phone
- generate four distinct result sets from those images
- display them on four separate iPads
- transition all five iPads into a shared ritual mode
- synchronize image deletions from iPad A to all devices
- delete all data after session end

AI captioning is valuable to the concept, but the system should still function end-to-end if captions are temporarily disabled.
