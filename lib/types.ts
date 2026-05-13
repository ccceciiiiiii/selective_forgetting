export type SessionStatus =
  | "idle"
  | "processing"
  | "display"
  | "ritual"
  | "finished"
  | "expired";

export type AlgorithmType = "happiness" | "event" | "aesthetic" | "engagement";

export type UploadedImage = {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  size: number;
  uploadedAt: number;
};

export type ResultImage = UploadedImage & {
  caption: string;
  score: number;
};

export type SessionRecord = {
  id: string;
  status: SessionStatus;
  createdAt: number;
  expiresAt: number;
  phaseTimestamps: {
    processingStartedAt: number;
    displayStartedAt?: number;
    ritualStartedAt?: number;
    finishedAt?: number;
  };
  images: UploadedImage[];
  results: Record<AlgorithmType, ResultImage[]>;
  ritualGrid: ResultImage[];
  ritualSelectedIds: string[];
  ritualDegradationStartedAt?: number;
  forgettingIds: Record<string, number>;
  deletedIds: string[];
  requiredDeleteCount: number;
};

export type UploadPayloadImage = {
  name: string;
  src: string;
  width: number;
  height: number;
  size: number;
};
