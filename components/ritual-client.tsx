"use client";

import { getActiveSessionClient, getRitualClient, resetRitualClient, selectRitualImageClient } from "@/lib/api";
import { MemoryImageState, PixelatingImage } from "@/components/pixelating-image";
import { ResultImage } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const POLL_MS = 300;
const SELECTION_COUNT = 4;
const DEGRADATION_MS = 5_000;
const BLACKOUT_MS = 5_000;
const RESET_HOLD_MS = 3_000;
const FINAL_LINE = "This lab cannot forget for you. Now remove one memory in the real world.";

type RitualStage = "selecting" | "degrading" | "blackout" | "message";

function getRitualStage(status: string, selectedCount: number, degradationStartedAt: number | null, now: number) {
  if (status === "finished") return "message";
  if (selectedCount < SELECTION_COUNT || !degradationStartedAt) return "selecting";

  const elapsed = now - degradationStartedAt;
  if (elapsed < DEGRADATION_MS) return "degrading";
  if (elapsed < DEGRADATION_MS + BLACKOUT_MS) return "blackout";
  return "message";
}

export function RitualClient({ initialSessionId }: { initialSessionId: string | null }) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const [status, setStatus] = useState<string>("idle");
  const [images, setImages] = useState<ResultImage[]>([]);
  const [selectedImageIds, setSelectedImageIds] = useState<string[]>([]);
  const [degradationStartedAt, setDegradationStartedAt] = useState<number | null>(null);
  const [pendingSelectionIds, setPendingSelectionIds] = useState<string[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const activeSessionIdRef = useRef<string | null>(initialSessionId);
  const selectedImageIdsRef = useRef<string[]>([]);
  const isSelectingRef = useRef(false);

  function setSelectedIds(next: string[] | ((current: string[]) => string[])) {
    setSelectedImageIds((current) => {
      const resolved = typeof next === "function" ? next(current) : next;
      selectedImageIdsRef.current = resolved;
      return resolved;
    });
  }

  useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const active = await getActiveSessionClient();
        if (cancelled) return;

        setStatus(active.status);
        setSessionId(active.session_id);

        if (!active.session_id) {
          activeSessionIdRef.current = null;
          setImages([]);
          setSelectedIds([]);
          setDegradationStartedAt(null);
          setPendingSelectionIds([]);
          router.replace("/");
          return;
        }

        if (activeSessionIdRef.current !== active.session_id) {
          activeSessionIdRef.current = active.session_id;
          setSelectedIds([]);
          setPendingSelectionIds([]);
          setDegradationStartedAt(null);
        }

        const ritual = await getRitualClient(active.session_id);
        if (cancelled) return;

        setImages(ritual.grid_image_ids);
        if (!isSelectingRef.current) {
          setSelectedIds(ritual.selected_image_ids.slice(0, SELECTION_COUNT));
        }
        setDegradationStartedAt(ritual.degradation_started_at);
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
  }, [router]);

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

  const stage: RitualStage = getRitualStage(status, selectedImageIds.length, degradationStartedAt, now);
  const selectedOrder = useMemo(() => {
    return new Map(selectedImageIds.map((imageId, index) => [imageId, index + 1]));
  }, [selectedImageIds]);
  const degradationElapsed = degradationStartedAt ? Math.max(0, now - degradationStartedAt) : 0;
  const countdown = Math.max(1, Math.ceil((DEGRADATION_MS - degradationElapsed) / 1000));

  async function handleSelect(imageId: string) {
    if (
      !sessionId ||
      status !== "ritual" ||
      stage !== "selecting" ||
      isSelectingRef.current ||
      selectedImageIdsRef.current.includes(imageId) ||
      pendingSelectionIds.includes(imageId) ||
      selectedImageIdsRef.current.length >= SELECTION_COUNT
    ) {
      return;
    }

    isSelectingRef.current = true;
    setIsSelecting(true);
    setPendingSelectionIds([imageId]);

    try {
      const ritual = await selectRitualImageClient(sessionId, imageId);
      const nextSelectedIds = ritual.selected_image_ids.slice(0, SELECTION_COUNT);
      selectedImageIdsRef.current = nextSelectedIds;
      setSelectedIds(nextSelectedIds);
      setDegradationStartedAt(ritual.degradation_started_at);
      setStatus(ritual.status);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Selection failed.");
    } finally {
      isSelectingRef.current = false;
      setIsSelecting(false);
      setPendingSelectionIds((current) => current.filter((id) => id !== imageId));
    }
  }

  async function resetToHome() {
    if (!sessionId) return;

    try {
      await resetRitualClient(sessionId);
      setSessionId(null);
      setStatus("idle");
      setImages([]);
      setSelectedIds([]);
      setDegradationStartedAt(null);
      setPendingSelectionIds([]);
      setIsSelecting(false);
      setError(null);
      router.push("/");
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
    <main className="ritual-screen">
      <div className="ritual-shell">
        {status === "processing" ? (
          <section className="ritual-waiting">
            <h1>This is not your memory. This is one possible version of it.</h1>
          </section>
        ) : null}

        {status === "display" ? (
          <section className="ritual-waiting">
            <h1>This is not your memory. This is one possible version of it.</h1>
          </section>
        ) : null}

        {status === "ritual" && stage === "selecting" ? (
          <section className="ritual-active">
            <div className="ritual-grid">
              {images.map((image, index) => {
                const order = selectedOrder.get(image.id);
                const imageState: MemoryImageState = "visible";
                return (
                  <button
                    key={image.id}
                    className={`ritual-tile interactive ${imageState}${order ? " selected" : ""}`}
                    disabled={Boolean(order) || isSelecting || pendingSelectionIds.length > 0 || selectedImageIds.length >= SELECTION_COUNT}
                    onClick={() => handleSelect(image.id)}
                    type="button"
                  >
                    <PixelatingImage image={image} state={imageState} />
                    <span className="ritual-label">{order ?? index + 1}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {status === "ritual" && stage === "degrading" ? (
          <section className="ritual-blackout" aria-label="Degradation countdown">
            <span className="ritual-countdown">{countdown}</span>
          </section>
        ) : null}

        {status === "ritual" && stage === "blackout" ? (
          <section className="ritual-blackout" aria-label="Black screen" />
        ) : null}

        {(status === "finished" || (status === "ritual" && stage === "message")) ? (
          <section
            className="ritual-final"
            onPointerCancel={cancelResetPress}
            onPointerDown={startResetPress}
            onPointerLeave={cancelResetPress}
            onPointerUp={cancelResetPress}
          >
            <p>{FINAL_LINE}</p>
          </section>
        ) : null}

        {error ? <p className="screen-error">{error}</p> : null}
      </div>
    </main>
  );
}
