"use client";

import { getActiveSessionClient, getResultsClient, getRitualClient, resetRitualClient } from "@/lib/api";
import { PixelatingImage } from "@/components/pixelating-image";
import { AlgorithmType, ResultImage } from "@/lib/types";
import { useEffect, useMemo, useRef, useState } from "react";

const POLL_MS = 300;
const DEGRADATION_MS = 5_000;
const BLACKOUT_MS = 5_000;
const RESET_HOLD_MS = 3_000;
const FINAL_LINE = "This lab cannot forget for you. Now remove one memory in the real world.";

const ritualSlots: Record<AlgorithmType, number> = {
  happiness: 0,
  event: 1,
  aesthetic: 2,
  engagement: 3
};

type RitualStage = "selecting" | "degrading" | "blackout" | "message";

function getRitualStage(status: string, selectedCount: number, degradationStartedAt: number | null, now: number) {
  if (status === "finished") return "message";
  if (selectedCount < 4 || !degradationStartedAt) return "selecting";

  const elapsed = now - degradationStartedAt;
  if (elapsed < DEGRADATION_MS) return "degrading";
  if (elapsed < DEGRADATION_MS + BLACKOUT_MS) return "blackout";
  return "message";
}

function prettyType(type: AlgorithmType) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function DisplayClient({ type }: { type: AlgorithmType }) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("idle");
  const [images, setImages] = useState<ResultImage[]>([]);
  const [ritualImages, setRitualImages] = useState<ResultImage[]>([]);
  const [selectedImageIds, setSelectedImageIds] = useState<string[]>([]);
  const [degradationStartedAt, setDegradationStartedAt] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const active = await getActiveSessionClient();
        if (cancelled) return;

        setStatus(active.status);
        setSessionId(active.session_id);

        if (!active.session_id) {
          setImages([]);
          setRitualImages([]);
          setSelectedImageIds([]);
          setDegradationStartedAt(null);
          return;
        }

        if (active.status === "ritual" || active.status === "finished") {
          const ritual = await getRitualClient(active.session_id);
          if (cancelled) return;
          setRitualImages(ritual.grid_image_ids);
          setSelectedImageIds(ritual.selected_image_ids);
          setDegradationStartedAt(ritual.degradation_started_at);
        } else {
          const results = await getResultsClient(active.session_id);
          if (cancelled) return;
          setImages(results.results[type] ?? []);
          setRitualImages([]);
          setSelectedImageIds([]);
          setDegradationStartedAt(null);
        }

        setError(null);
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Sync failed.");
        }
      }
    }

    sync();
    const interval = window.setInterval(sync, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [type]);

  useEffect(() => {
    if (!images.length || status === "ritual" || status === "finished") return;

    const interval = window.setInterval(() => {
      setIndex((current) => (current + 1) % images.length);
    }, 4000);

    return () => {
      window.clearInterval(interval);
    };
  }, [images.length, status]);

  useEffect(() => {
    setIndex(0);
  }, [sessionId, type]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 200);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const activeImage = useMemo(() => images[index] ?? null, [images, index]);
  const title = prettyType(type);
  const stage: RitualStage = getRitualStage(status, selectedImageIds.length, degradationStartedAt, now);
  const slotImageId = selectedImageIds[ritualSlots[type]];
  const ritualImage = useMemo(
    () => ritualImages.find((image) => image.id === slotImageId) ?? null,
    [ritualImages, slotImageId]
  );
  const degradationElapsed = degradationStartedAt ? Math.max(0, now - degradationStartedAt) : 0;

  async function resetToHome() {
    if (!sessionId) return;

    try {
      await resetRitualClient(sessionId);
      setSessionId(null);
      setStatus("idle");
      setImages([]);
      setRitualImages([]);
      setSelectedImageIds([]);
      setDegradationStartedAt(null);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Reset failed.");
    }
  }

  function startResetPress() {
    if (stage !== "message" || !sessionId || resetTimerRef.current) return;
    resetTimerRef.current = window.setTimeout(() => {
      resetTimerRef.current = null;
      void resetToHome();
    }, RESET_HOLD_MS);
  }

  function cancelResetPress() {
    if (!resetTimerRef.current) return;
    window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;
  }

  return (
    <main className="display-screen">
      {status === "ritual" && stage === "selecting" ? (
        <section className="ritual-blackout" aria-label="Ritual selection mirror">
          {ritualImage ? (
            <PixelatingImage className="ritual-single-image" image={ritualImage} state="visible" />
          ) : null}
        </section>
      ) : status === "ritual" && stage === "degrading" && ritualImage ? (
        <section className="ritual-blackout" aria-label="Pixel degradation">
          <PixelatingImage
            className="ritual-single-image"
            durationMs={DEGRADATION_MS}
            elapsedMs={degradationElapsed}
            image={ritualImage}
            state="pixelating"
          />
        </section>
      ) : status === "ritual" && stage === "blackout" ? (
        <section className="ritual-blackout" aria-label="Black screen" />
      ) : status === "finished" || (status === "ritual" && stage === "message") ? (
        <section
          className="ritual-final"
          onPointerCancel={cancelResetPress}
          onPointerDown={startResetPress}
          onPointerLeave={cancelResetPress}
          onPointerUp={cancelResetPress}
        >
          <p>{FINAL_LINE}</p>
        </section>
      ) : activeImage ? (
        <section className="algorithm-display" aria-label={`${title} display`}>
          <img alt={activeImage.name} className="algorithm-image" src={activeImage.src} />
          <p className="algorithm-display-caption">“{activeImage.caption}”</p>
        </section>
      ) : (
        <section className="display-message">
          <p>{title}</p>
          <h1>{status === "processing" ? "The screen is waking up." : "Waiting for memory."}</h1>
          <span>{sessionId ? `session ${sessionId}` : "scan the entry code to begin"}</span>
        </section>
      )}

      {error ? <p className="screen-error">{error}</p> : null}
    </main>
  );
}
