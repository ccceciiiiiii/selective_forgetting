import { AlgorithmType, UploadPayloadImage } from "@/lib/types";

export type VisionImageAnalysis = {
  index: number;
  scores: Record<AlgorithmType, number>;
  captions: Record<AlgorithmType, string>;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
};

type ParsedVisionResponse = {
  images?: Array<{
    index?: number;
    happiness?: number;
    event?: number;
    aesthetic?: number;
    engagement?: number;
    captions?: Partial<Record<AlgorithmType, string>>;
  }>;
};

const algorithmTypes: AlgorithmType[] = ["happiness", "event", "aesthetic", "engagement"];
const DEFAULT_MODEL = "gemini-2.5-flash";
const DEFAULT_BATCH_SIZE = 20;

function getGeminiUrl() {
  const model = process.env.GEMINI_VISION_MODEL ?? DEFAULT_MODEL;
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function clampScore(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function parseJsonFromModel(text: string) {
  const withoutFence = text.replace(/```(?:json)?/g, "").trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Vision model did not return JSON.");
  }

  return JSON.parse(withoutFence.slice(start, end + 1)) as ParsedVisionResponse;
}

function normalizeAnalysis(item: NonNullable<ParsedVisionResponse["images"]>[number]) {
  if (typeof item.index !== "number") return null;

  const captions = {} as Record<AlgorithmType, string>;
  const scores = {} as Record<AlgorithmType, number>;

  for (const type of algorithmTypes) {
    scores[type] = clampScore(item[type]);
    captions[type] =
      typeof item.captions?.[type] === "string" && item.captions[type]?.trim()
        ? item.captions[type]!.trim()
        : `The ${type} system keeps this image as a plausible version of memory.`;
  }

  return {
    index: item.index,
    scores,
    captions
  };
}

function buildPrompt(images: UploadPayloadImage[], offset: number) {
  const imageList = images
    .map((image, batchIndex) => {
      const index = offset + batchIndex;
      return `Image ${batchIndex + 1}: index=${index}, filename="${image.name}", width=${image.width}, height=${image.height}`;
    })
    .join("\n");

  return `Analyze these uploaded personal photos as a vision model for an art installation called Memory Triage Lab.

You are not choosing "best photos" in general. You are simulating four different memory algorithms that should disagree with each other. Use the full 0-100 scoring range and make the four dimensions sharply different.

For EACH image, return four scores from 0 to 100:
- happiness: prioritize visible joy, warmth, affection, play, smiles, laughter, tenderness, relaxed closeness, bright emotional positivity. Give low scores to technically beautiful but emotionally cold images, landscapes without people, objects, documents, food, or ambiguous scenes.
- event: prioritize evidence that a specific occasion happened: ceremony, birthday, trip landmark, performance, group gathering, milestone, crowd, venue, special clothing, ritual, travel context, before/after moment. Give low scores to ordinary portraits, aesthetic still lifes, casual selfies, or pretty scenes with no clear occasion.
- aesthetic: prioritize photographic form: composition, lighting, color, texture, framing, negative space, visual balance, striking geometry, atmosphere, material beauty. Give low scores to emotionally important snapshots if they are visually cluttered, blurry, flatly lit, or compositionally ordinary.
- engagement: prioritize scroll-stopping attention and social reaction: surprising, funny, dramatic, unusual, highly legible, expressive faces, strong contrast, novelty, tension, spectacle, meme-like or conversation-starting qualities. Give low scores to quiet private memories that are meaningful but would not make strangers pause.

Ranking discipline:
- Make the scores comparative across all images in this batch, not isolated one by one.
- Avoid giving the same image high scores in every category unless it is truly exceptional.
- For each category, reserve scores above 85 for only the strongest matches.
- When an image is high for one category, actively consider why it may be weaker for the other three.
- The top-ranked images for happiness, event, aesthetic, and engagement should be visibly different sets whenever the photo archive allows it.

Also write one short caption per algorithm. Captions should sound plausible but slightly algorithmic and uncanny. Do not mention that you are an AI model.

Images in this batch:
${imageList}

Return ONLY valid JSON in this exact shape:
{
  "images": [
    {
      "index": 0,
      "happiness": 0,
      "event": 0,
      "aesthetic": 0,
      "engagement": 0,
      "captions": {
        "happiness": "short caption",
        "event": "short caption",
        "aesthetic": "short caption",
        "engagement": "short caption"
      }
    }
  ]
}`;
}

function getBatchSize() {
  const configured = Number(process.env.GEMINI_BATCH_SIZE);
  if (!Number.isFinite(configured) || configured < 1) return DEFAULT_BATCH_SIZE;
  return Math.min(Math.floor(configured), 20);
}

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:([^;,]+);base64,(.+)$/);

  if (!match) {
    return {
      mimeType: "image/jpeg",
      data: dataUrl
    };
  }

  return {
    mimeType: match[1],
    data: match[2]
  };
}

async function analyzeBatch(images: UploadPayloadImage[], offset: number, signal: AbortSignal) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return [];

  const parts = [
    {
      text: buildPrompt(images, offset)
    },
    ...images.map((image) => {
      const parsedImage = parseDataUrl(image.src);
      return {
        inline_data: {
          mime_type: parsedImage.mimeType,
          data: parsedImage.data
        }
      };
    })
  ];

  const response = await fetch(getGeminiUrl(), {
    method: "POST",
    headers: {
      "x-goog-api-key": apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts
        }
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1600,
        responseMimeType: "application/json"
      },
      systemInstruction: {
        parts: [
          {
            text: "You are a concise visual analysis engine. You must inspect the supplied images and return only valid JSON."
          }
        ]
      }
    }),
    signal
  });

  const payload = (await response.json().catch(() => null)) as GeminiResponse | null;

  if (!response.ok) {
    throw new Error(payload?.error?.message ?? `Gemini request failed with status ${response.status}.`);
  }

  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n");
  if (!text) {
    throw new Error("Gemini returned an empty vision response.");
  }

  const parsed = parseJsonFromModel(text);
  return (parsed.images ?? []).map(normalizeAnalysis).filter((item): item is VisionImageAnalysis => Boolean(item));
}

export async function analyzeImagesWithGemini(images: UploadPayloadImage[]) {
  if (!process.env.GEMINI_API_KEY) {
    return [];
  }

  const batchSize = getBatchSize();
  const analyses: VisionImageAnalysis[] = [];

  for (let offset = 0; offset < images.length; offset += batchSize) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);

    try {
      const batch = images.slice(offset, offset + batchSize);
      analyses.push(...(await analyzeBatch(batch, offset, controller.signal)));
    } finally {
      clearTimeout(timeout);
    }
  }

  return analyses;
}
