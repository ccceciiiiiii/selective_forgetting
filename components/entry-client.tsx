"use client";

import { QrCode } from "@/components/qr-code";
import { getActiveSessionClient } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const POLL_MS = 3000;

function getReachableOrigin() {
  const { hostname, origin, protocol, port } = window.location;
  if (hostname !== "localhost" && hostname !== "127.0.0.1") return origin;

  return `${protocol}//${window.location.hostname}${port ? `:${port}` : ""}`;
}

export function EntryClient() {
  const router = useRouter();
  const [uploadUrl, setUploadUrl] = useState("/upload");
  const [status, setStatus] = useState("idle");
  const canAutoEnterSessionRef = useRef(false);

  useEffect(() => {
    setUploadUrl(`${getReachableOrigin()}/upload`);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function sync() {
      const active = await getActiveSessionClient().catch(() => null);
      if (cancelled || !active) return;

      setStatus(active.status);

      if (active.status === "idle") {
        canAutoEnterSessionRef.current = true;
      }

      if (active.session_id && active.status !== "idle" && canAutoEnterSessionRef.current) {
        router.push("/ritual");
      }
    }

    sync();
    const interval = window.setInterval(sync, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [router]);

  return (
    <main className="entry-screen">
      <section className="entry-copy" aria-label="Upload entry">
        <h1>
          These systems already
          <br />
          shape your memory.
        </h1>
        <p>
          Now,
          <br />
          You will see now...
        </p>
      </section>

      <section className="entry-qr" aria-label="QR upload">
        <h2>Select Exactly 20 Photos</h2>
        <a aria-label="Open upload page" className="qr-wrap" href={uploadUrl}>
          <QrCode value={uploadUrl} />
        </a>
        <p className="upload-url">{uploadUrl}</p>
        <a className="entry-link" href={uploadUrl}>
          Enter the Lab
        </a>
        <p className="entry-status">status: {status}</p>
      </section>
    </main>
  );
}
