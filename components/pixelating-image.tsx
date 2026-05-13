"use client";

import { ResultImage } from "@/lib/types";
import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";

export type MemoryImageState = "visible" | "pixelating" | "forgotten";

type PixelatingImageProps = {
  image: ResultImage;
  state: MemoryImageState;
  className?: string;
  durationMs?: number;
  elapsedMs?: number;
};

const DURATION_MS = 1000;

function getContainRect(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number) {
  const sourceRatio = sourceWidth / Math.max(sourceHeight, 1);
  const targetRatio = targetWidth / Math.max(targetHeight, 1);

  if (sourceRatio > targetRatio) {
    const width = targetWidth;
    const height = targetWidth / sourceRatio;
    return {
      x: 0,
      y: (targetHeight - height) / 2,
      width,
      height
    };
  }

  const height = targetHeight;
  const width = targetHeight * sourceRatio;
  return {
    x: (targetWidth - width) / 2,
    y: 0,
    width,
    height
  };
}

export function PixelatingImage({
  image,
  state,
  className,
  durationMs = DURATION_MS,
  elapsedMs = 0
}: PixelatingImageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const animationOffsetRef = useRef(0);
  const animationKeyRef = useRef("");

  const animationKey = `${image.src}:${state}:${durationMs}`;
  if (animationKeyRef.current !== animationKey) {
    animationKeyRef.current = animationKey;
    animationOffsetRef.current = state === "pixelating" ? Math.min(elapsedMs, durationMs) : 0;
  }

  useEffect(() => {
    if (state !== "pixelating") return;

    const canvas = canvasRef.current;
    const sourceImage = imageRef.current;
    if (!canvas || !sourceImage) return;

    let animationFrame = 0;
    let startedAt = 0;
    let cancelled = false;
    const elapsedOffsetMs = animationOffsetRef.current;

    const draw = (timestamp: number) => {
      if (cancelled) return;
      if (!startedAt) startedAt = timestamp;

      const bounds = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(bounds.width * dpr));
      const height = Math.max(1, Math.round(bounds.height * dpr));

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const context = canvas.getContext("2d");
      if (!context) return;

      const progress = Math.min((timestamp - startedAt + elapsedOffsetMs) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const blockSize = Math.round(4 + eased * 64);
      const tinyWidth = Math.max(1, Math.ceil(width / blockSize));
      const tinyHeight = Math.max(1, Math.ceil(height / blockSize));
      const detailOpacity = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
      const contrast = 1 + progress * 1.4;

      const scratch = document.createElement("canvas");
      scratch.width = tinyWidth;
      scratch.height = tinyHeight;

      const scratchContext = scratch.getContext("2d");
      if (!scratchContext) return;

      const sourceWidth = sourceImage.naturalWidth || image.width || 1;
      const sourceHeight = sourceImage.naturalHeight || image.height || 1;
      const tinyRect = getContainRect(sourceWidth, sourceHeight, tinyWidth, tinyHeight);

      scratchContext.imageSmoothingEnabled = true;
      scratchContext.filter = `grayscale(${progress * 0.9}) contrast(${contrast})`;
      scratchContext.fillStyle = "#000";
      scratchContext.fillRect(0, 0, tinyWidth, tinyHeight);
      scratchContext.drawImage(sourceImage, tinyRect.x, tinyRect.y, tinyRect.width, tinyRect.height);

      context.clearRect(0, 0, width, height);
      context.imageSmoothingEnabled = false;
      context.globalAlpha = detailOpacity;
      context.drawImage(scratch, 0, 0, tinyWidth, tinyHeight, 0, 0, width, height);

      context.globalAlpha = progress * 0.32;
      context.fillStyle = "#000";
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;

      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(draw);
      }
    };

    const start = () => {
      animationFrame = window.requestAnimationFrame(draw);
    };

    if (sourceImage.complete) {
      start();
    } else {
      sourceImage.addEventListener("load", start, { once: true });
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
      sourceImage.removeEventListener("load", start);
    };
  }, [durationMs, image.src, state]);

  const style = {
    "--pixelate-duration": `${durationMs}ms`,
    "--pixelate-offset": `${animationOffsetRef.current}ms`
  } as CSSProperties;

  return (
    <span className={`pixelating-image ${state}${className ? ` ${className}` : ""}`} style={style}>
      <img alt={image.name} ref={imageRef} src={image.src} />
      <canvas aria-hidden="true" ref={canvasRef} />
    </span>
  );
}
