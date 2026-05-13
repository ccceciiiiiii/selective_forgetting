import { analyzeImagesWithGemini, VisionImageAnalysis } from "@/lib/gemini-vision";
import { AlgorithmType, ResultImage, SessionRecord, SessionStatus, UploadedImage, UploadPayloadImage } from "@/lib/types";

const algorithmTypes: AlgorithmType[] = ["happiness", "event", "aesthetic", "engagement"];
const PROCESSING_MS = 6_000;
const DISPLAY_MS = 20_000;
const RITUAL_SELECTION_COUNT = 4;
const RITUAL_DEGRADATION_MS = 5_000;
const RITUAL_BLACKOUT_MS = 5_000;
const TTL_MS = 5 * 60 * 1000;

type StoreShape = {
  activeSessionId: string | null;
  sessions: Map<string, SessionRecord>;
  timers: Map<string, NodeJS.Timeout[]>;
};

declare global {
  // eslint-disable-next-line no-var
  var __selectiveForgettingStore__: StoreShape | undefined;
}

const store =
  globalThis.__selectiveForgettingStore__ ??
  (globalThis.__selectiveForgettingStore__ = {
    activeSessionId: null,
    sessions: new Map<string, SessionRecord>(),
    timers: new Map<string, NodeJS.Timeout[]>()
  });

function randomId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function clearTimers(sessionId: string) {
  const timers = store.timers.get(sessionId) ?? [];
  timers.forEach((timer) => clearTimeout(timer));
  store.timers.delete(sessionId);
}

function registerTimer(sessionId: string, timer: NodeJS.Timeout) {
  const timers = store.timers.get(sessionId) ?? [];
  timers.push(timer);
  store.timers.set(sessionId, timers);
}

function makeCaption(type: AlgorithmType, imageName: string, index: number, analysis?: VisionImageAnalysis) {
  const baseName = imageName.replace(/\.[^.]+$/, "") || `memory ${index + 1}`;
  const visionCaption = analysis?.captions[type];
  if (visionCaption) return visionCaption;

  const templates: Record<AlgorithmType, string[]> = {
    happiness: [
      `The system reads ${baseName} as proof of contentment, even if the smile was incidental.`,
      `This frame is ranked as joy because brightness was mistaken for certainty.`,
      `${baseName} survives here as a cheerful signal, not a complete memory.`
    ],
    event: [
      `${baseName} is promoted because the model believes an event must have happened here.`,
      `This image becomes important through clustering, not recollection.`,
      `The system groups ${baseName} as a landmark moment with no guarantee that it was one.`
    ],
    aesthetic: [
      `${baseName} is preserved for composition before meaning.`,
      `Beauty wins this round; context does not.`,
      `The system keeps ${baseName} because it photographs well enough to feel true.`
    ],
    engagement: [
      `${baseName} is surfaced as if attention were the same as significance.`,
      `The model predicts this image would keep you looking longer.`,
      `This memory persists because it behaves like a high-performing post.`
    ]
  };

  const options = templates[type];
  return options[index % options.length];
}

function scoreImage(image: UploadPayloadImage, index: number, type: AlgorithmType, analysis?: VisionImageAnalysis) {
  if (analysis) {
    return analysis.scores[type];
  }

  const aspectBias = image.width / Math.max(image.height, 1);
  const areaBias = (image.width * image.height) / 100000;
  const seed = image.name.length + index * 3.17 + image.size / 10000;

  switch (type) {
    case "happiness":
      return seed + areaBias * 0.4 + (index % 5) * 1.9;
    case "event":
      return seed + Math.abs(aspectBias - 1.4) * 4 + ((index + 2) % 7) * 1.3;
    case "aesthetic":
      return seed + Math.min(aspectBias, 2.2) * 5 + areaBias * 0.7;
    case "engagement":
      return seed + (image.size / 1024) * 0.25 + ((20 - index) % 6) * 1.8;
  }
}

function buildResults(images: UploadPayloadImage[], analysis: VisionImageAnalysis[] = []) {
  const resultSets = {} as Record<AlgorithmType, ResultImage[]>;
  const analysisByIndex = new Map(analysis.map((item) => [item.index, item]));
  const candidates = images.map((image, index) => {
    const imageAnalysis = analysisByIndex.get(index);
    const scores = {} as Record<AlgorithmType, number>;

    for (const type of algorithmTypes) {
      scores[type] = scoreImage(image, index, type, imageAnalysis);
    }

    return {
      image,
      index,
      imageAnalysis,
      scores
    };
  });
  const assigned = new Set<number>();

  for (const type of algorithmTypes) {
    const ranked = candidates
      .map((candidate) => {
        const otherAverage =
          algorithmTypes
            .filter((otherType) => otherType !== type)
            .reduce((total, otherType) => total + candidate.scores[otherType], 0) /
          (algorithmTypes.length - 1);

        return {
          ...candidate,
          distinctScore: candidate.scores[type] - otherAverage * 0.55
        };
      })
      .sort((a, b) => b.distinctScore - a.distinctScore);

    resultSets[type] = ranked
      .filter((candidate) => !assigned.has(candidate.index))
      .slice(0, 5)
      .map((candidate) => {
        assigned.add(candidate.index);
        return makeResultImage(type, candidate.image, candidate.index, candidate.imageAnalysis, candidate.distinctScore);
      });
  }

  for (const type of algorithmTypes) {
    if (resultSets[type].length >= 5) continue;

    const existingSrcs = new Set(resultSets[type].map((image) => image.src));
    const extras = candidates
      .filter((candidate) => !existingSrcs.has(candidate.image.src))
      .map(({ image, imageAnalysis, index, scores }) => {
        const otherAverage =
          algorithmTypes
            .filter((otherType) => otherType !== type)
            .reduce((total, otherType) => total + scores[otherType], 0) /
          (algorithmTypes.length - 1);
        const score = scores[type] - otherAverage * 0.35;

        return makeResultImage(type, image, index, imageAnalysis, score);
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5 - resultSets[type].length);

    resultSets[type].push(...extras);
  }

  return resultSets;
}

function makeResultImage(
  type: AlgorithmType,
  image: UploadPayloadImage,
  index: number,
  analysis: VisionImageAnalysis | undefined,
  score: number
): ResultImage {
  return {
    id: randomId("img"),
    name: image.name,
    src: image.src,
    width: image.width,
    height: image.height,
    size: image.size,
    uploadedAt: Date.now() + index,
    caption: makeCaption(type, image.name, index, analysis),
    score
  };
}

async function upgradeSessionWithVision(sessionId: string, images: UploadPayloadImage[]) {
  try {
    const analysis = await analyzeImagesWithGemini(images);
    const session = store.sessions.get(sessionId);
    if (!session || !analysis.length || session.deletedIds.length > 0 || session.status === "finished") return;

    session.results = buildResults(images, analysis);
    session.requiredDeleteCount = RITUAL_SELECTION_COUNT;
  } catch (error) {
    console.warn(error instanceof Error ? error.message : "Gemini vision analysis failed.");
  }
}

function buildRitualGrid(images: UploadedImage[]) {
  return images.map((image, index) => ({
    ...image,
    caption: `Uploaded memory ${index + 1}`,
    score: images.length - index
  }));
}

function ensureFullRitualGrid(session: SessionRecord) {
  if (session.ritualGrid.length >= session.images.length) return;
  session.ritualGrid = buildRitualGrid(session.images);
}

function markStatus(sessionId: string, status: SessionStatus) {
  const session = store.sessions.get(sessionId);
  if (!session) return;

  session.status = status;

  if (status === "display") {
    session.phaseTimestamps.displayStartedAt = Date.now();
  }

  if (status === "ritual") {
    session.phaseTimestamps.ritualStartedAt = Date.now();
  }

  if (status === "finished") {
    session.phaseTimestamps.finishedAt = Date.now();
  }
}

function resetToIdle(sessionId: string) {
  clearTimers(sessionId);
  store.sessions.delete(sessionId);
  if (store.activeSessionId === sessionId) {
    store.activeSessionId = null;
  }
}

function scheduleLifecycle(sessionId: string) {
  registerTimer(
    sessionId,
    setTimeout(() => {
      markStatus(sessionId, "display");
    }, PROCESSING_MS)
  );

  registerTimer(
    sessionId,
    setTimeout(() => {
      const session = store.sessions.get(sessionId);
      if (!session || session.status !== "display") return;
      markStatus(sessionId, "ritual");
    }, PROCESSING_MS + DISPLAY_MS)
  );

  registerTimer(
    sessionId,
    setTimeout(() => {
      const session = store.sessions.get(sessionId);
      if (!session || session.status === "finished") return;
      resetToIdle(sessionId);
    }, TTL_MS)
  );
}

export function createSession(images: UploadPayloadImage[]) {
  if (images.length !== 20) {
    throw new Error("Exactly 20 images are required.");
  }

  if (store.activeSessionId) {
    resetToIdle(store.activeSessionId);
  }

  const id = randomId("session");
  const results = buildResults(images);
  const uploadedImages = images.map((image, index) => ({
    id: randomId(`upload_${index}`),
    name: image.name,
    src: image.src,
    width: image.width,
    height: image.height,
    size: image.size,
    uploadedAt: Date.now() + index
  }));
  const ritualGrid = buildRitualGrid(uploadedImages);
  const session: SessionRecord = {
    id,
    status: "processing",
    createdAt: Date.now(),
    expiresAt: Date.now() + TTL_MS,
    phaseTimestamps: {
      processingStartedAt: Date.now()
    },
    images: uploadedImages,
    results,
    ritualGrid,
    ritualSelectedIds: [],
    forgettingIds: {},
    deletedIds: [],
    requiredDeleteCount: RITUAL_SELECTION_COUNT
  };

  store.sessions.set(id, session);
  store.activeSessionId = id;
  scheduleLifecycle(id);
  void upgradeSessionWithVision(id, images);

  return session;
}

export function getActiveSession() {
  if (!store.activeSessionId) {
    return null;
  }

  return store.sessions.get(store.activeSessionId) ?? null;
}

export function getSession(sessionId: string) {
  const session = store.sessions.get(sessionId) ?? null;
  if (session) {
    ensureFullRitualGrid(session);
  }
  return session;
}

export function selectRitualImage(sessionId: string, selectedImageId: string) {
  const session = getSession(sessionId);
  if (!session) {
    throw new Error("Session not found.");
  }

  if (session.status !== "ritual") {
    throw new Error("Session is not in ritual mode.");
  }

  if (!session.ritualSelectedIds) {
    session.ritualSelectedIds = [];
  }

  if (!session.ritualGrid.some((image) => image.id === selectedImageId)) {
    throw new Error("Image is not part of this ritual grid.");
  }

  if (session.ritualSelectedIds.includes(selectedImageId) || session.ritualSelectedIds.length >= RITUAL_SELECTION_COUNT) {
    return session;
  }

  session.ritualSelectedIds.push(selectedImageId);

  if (session.ritualSelectedIds.length === RITUAL_SELECTION_COUNT && !session.ritualDegradationStartedAt) {
    session.ritualDegradationStartedAt = Date.now();
    registerTimer(
      sessionId,
      setTimeout(() => {
        const nextSession = store.sessions.get(sessionId);
        if (!nextSession || nextSession.status !== "ritual") return;
        markStatus(sessionId, "finished");
      }, RITUAL_DEGRADATION_MS + RITUAL_BLACKOUT_MS)
    );
  }

  return session;
}

export function resetRitualSession(sessionId: string) {
  const session = getSession(sessionId);
  if (!session) {
    throw new Error("Session not found.");
  }

  resetToIdle(sessionId);
}
