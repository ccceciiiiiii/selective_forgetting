"use client";

import { useRouter } from "next/navigation";
import { ChangeEvent, useMemo, useState } from "react";

type PreparedImage = {
  name: string;
  src: string;
  width: number;
  height: number;
  size: number;
};

const REQUIRED_IMAGE_COUNT = 20;
const MAX_DIMENSION = 1600;
const MAX_FILE_SIZE = 500 * 1024;

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not read ${file.name}`));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error(`Could not load ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function compressFile(file: File): Promise<PreparedImage> {
  const img = await loadImage(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas is not available on this device.");
  }

  context.drawImage(img, 0, 0, width, height);

  let quality = 0.86;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);

  while (dataUrl.length * 0.75 > MAX_FILE_SIZE && quality > 0.4) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  return {
    name: file.name,
    src: dataUrl,
    width,
    height,
    size: Math.round(dataUrl.length * 0.75)
  };
}

export function UploadClient() {
  const router = useRouter();
  const [images, setImages] = useState<PreparedImage[]>([]);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const progress = useMemo(() => (images.length / REQUIRED_IMAGE_COUNT) * 100, [images.length]);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    if (!selectedFiles.length) return;

    setError(null);
    setIsPreparing(true);

    try {
      const nextFiles = selectedFiles.slice(0, REQUIRED_IMAGE_COUNT);
      const prepared = await Promise.all(nextFiles.map((file) => compressFile(file)));
      setImages(prepared);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Could not prepare images.");
    } finally {
      setIsPreparing(false);
    }
  }

  async function submitSession() {
    if (images.length !== REQUIRED_IMAGE_COUNT) {
      setError("Please select exactly 20 images.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ images })
      });

      const payload = (await response.json()) as { session_id?: string; error?: string };

      if (!response.ok || !payload.session_id) {
        throw new Error(payload.error ?? "Failed to create session.");
      }

      router.push(`/ritual?session=${payload.session_id}`);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Upload failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="shell">
      <div className="frame stack">
        <section className="hero stack">
          <p className="eyebrow">Mobile Upload</p>
          <h1>Contribute 20 images to begin the reconstruction.</h1>
          <p className="lede">
            The uploader compresses images in the browser, creates a temporary session, and then
            hands control to the ritual screen.
          </p>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="row">
            <span className="badge">{images.length} / 20 images ready</span>
            <span className="badge">1600px max width</span>
            <span className="badge">Temporary session only</span>
          </div>
        </section>

        <section className="panel stack">
          <div className="input-card stack">
            <h2>Select Exactly 20 Photos</h2>
            <p className="small">
              Choose 20 images from your device. They will be compressed before upload and deleted
              automatically after the session ends.
            </p>
            <input accept="image/*" multiple onChange={handleFiles} type="file" />
            <div className="row" style={{ justifyContent: "center" }}>
              <button className="button" disabled={isPreparing || isSubmitting} onClick={submitSession}>
                {isSubmitting ? "Creating session..." : "Begin session"}
              </button>
              <button
                className="ghost-button"
                disabled={isPreparing || isSubmitting}
                onClick={() => setImages([])}
                type="button"
              >
                Clear selection
              </button>
            </div>
            {isPreparing ? <p className="small">Preparing images for upload...</p> : null}
            {error ? <p className="small danger">{error}</p> : null}
          </div>
        </section>

        <section className="panel stack">
          <h2>Preview</h2>
          <div className="upload-grid">
            {images.map((image, index) => (
              <div key={`${image.name}-${index}`} className="thumb">
                <img alt={image.name} src={image.src} />
                <span className="thumb-count">{index + 1}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
