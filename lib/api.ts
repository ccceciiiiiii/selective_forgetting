import { AlgorithmType, ResultImage, SessionStatus } from "@/lib/types";

export type ActiveSessionResponse = {
  session_id: string | null;
  status: SessionStatus | "idle";
  expires_at?: number;
  required_delete_count?: number;
  deleted_count?: number;
};

export type ResultsResponse = {
  session_id: string;
  status: SessionStatus;
  results: Record<AlgorithmType, ResultImage[]>;
};

export type RitualResponse = {
  session_id: string;
  status: SessionStatus;
  grid_image_ids: ResultImage[];
  selected_image_ids: string[];
  degradation_started_at: number | null;
  forgetting_ids: Record<string, number>;
  deleted_ids: string[];
  required_delete_count: number;
};

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "Request failed");
  }

  return (await response.json()) as T;
}

export async function getActiveSessionClient() {
  return parseJson<ActiveSessionResponse>(await fetch("/api/session/active", { cache: "no-store" }));
}

export async function getResultsClient(sessionId: string) {
  return parseJson<ResultsResponse>(await fetch(`/api/results/${sessionId}`, { cache: "no-store" }));
}

export async function getRitualClient(sessionId: string) {
  return parseJson<RitualResponse>(await fetch(`/api/ritual/${sessionId}`, { cache: "no-store" }));
}

export async function selectRitualImageClient(sessionId: string, selectedImageId: string) {
  return parseJson<RitualResponse>(
    await fetch(`/api/ritual/${sessionId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action: "select", selected_image_id: selectedImageId })
    })
  );
}

export async function resetRitualClient(sessionId: string) {
  return parseJson<ActiveSessionResponse>(
    await fetch(`/api/ritual/${sessionId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action: "reset" })
    })
  );
}
