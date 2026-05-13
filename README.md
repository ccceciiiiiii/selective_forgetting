# Selective Forgetting

Next.js MVP for the "Selective Forgetting" installation described in `PRD.md`.

## What it includes

- `/upload` mobile upload flow for exactly 20 images
- `/ritual` interaction screen for iPad A
- `/display?type=happiness|event|aesthetic|engagement` for the four display iPads
- in-memory session lifecycle with polling-based synchronization
- seeded algorithmic grouping and caption generation
- automatic ritual completion and cleanup

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start the development server:

```bash
npm run dev
```

3. Open these routes on separate devices or browser windows:

- `/upload`
- `/ritual`
- `/display?type=happiness`
- `/display?type=event`
- `/display?type=aesthetic`
- `/display?type=engagement`

## Notes

- This MVP uses in-memory storage, so sessions reset when the server restarts.
- "AI captions" are simulated with seeded text templates for now.
- The upload flow stores compressed data URLs instead of sending binary files to object storage.
