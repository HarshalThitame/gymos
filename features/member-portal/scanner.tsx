"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { tokenPattern, type Portal } from "./schema";

export default function Scanner({ data }: { data: Portal }) {
  const video = useRef<HTMLVideoElement>(null);
  const [running, start] = useState(false);
  const [message, set] = useState("");
  const [sent, busy] = useState(false);
  useEffect(() => {
    if (!running) return;
    let active = true,
      stream: MediaStream | undefined,
      timer: number | undefined;
    const controller = new AbortController();
    function stop() {
      stream?.getTracks().forEach((t) => t.stop());
      window.clearTimeout(timer);
    }
    async function scan() {
      try {
        const camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        stream = camera;
        const el = video.current;
        if (!active || !el) {
          stop();
          return;
        }
        el.srcObject = camera;
        await el.play();
        const { default: decode } = await import("jsqr");
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw Error();
        const deadline = Date.now() + 45000;
        function read() {
          if (!active) return;
          if (Date.now() > deadline || !navigator.onLine) {
            start(false);
            set("Scan stopped. Check your connection and try a fresh code.");
            return;
          }
          const size = Math.min(el!.videoWidth, el!.videoHeight);
          if (size > 0) {
            const n = Math.min(size, 560);
            canvas.width = canvas.height = n;
            ctx!.drawImage(
              el!,
              (el!.videoWidth - size) / 2,
              (el!.videoHeight - size) / 2,
              size,
              size,
              0,
              0,
              n,
              n,
            );
            const token = decode(ctx!.getImageData(0, 0, n, n).data, n, n, {
              inversionAttempts: "dontInvert",
            })?.data;
            if (token && tokenPattern.test(token)) {
              stop();
              void submit(token);
              return;
            }
          }
          timer = window.setTimeout(read, 180);
        }
        read();
      } catch {
        if (active) {
          stop();
          start(false);
          set(
            "Camera unavailable. Allow camera access or ask the front desk for manual check-in.",
          );
        }
      }
    }
    async function submit(token: string) {
      busy(true);
      try {
        if (!navigator.onLine) throw Error();
        const r = await fetch("/api/access", {
          method: "POST",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "X-Member-Session": data.session,
          },
          body: JSON.stringify({
            action: "attendance",
            branch: data.branch,
            command: { op: "scan", token },
          }),
        });
        if (active)
          set(
            r.ok
              ? "Checked in successfully."
              : r.status === 409
                ? "Already checked in or code used. Check your attendance."
                : r.status === 422
                  ? "No active pass. Ask the front desk."
                  : r.status === 429
                    ? "Scan limit reached. Ask the front desk."
                    : "Code or session invalid. Refresh and try a new code.",
          );
      } catch {
        if (active)
          set("Check-in unconfirmed. Check attendance before trying again.");
      } finally {
        if (active) {
          busy(false);
          start(false);
        }
      }
    }
    void scan();
    return () => {
      active = false;
      stop();
      controller.abort();
    };
  }, [running, data]);
  return (
    <section className="panel">
      <h2>Scan the desk QR</h2>
      <p>
        Centre the rotating code in the square. The camera stays on this device.
      </p>
      {running && (
        <video aria-label="Camera preview" ref={video} playsInline muted />
      )}
      {data.scan && data.pass?.status === "active" ? (
        <Button
          disabled={sent}
          className="primary"
          onClick={() => {
            set("");
            start(!running);
          }}
        >
          {sent ? "Checking in…" : running ? "Stop camera" : "Start camera"}
        </Button>
      ) : (
        <p>Camera check-in requires an active pass and QR access.</p>
      )}
      <p role="status">{message}</p>
      <p>
        No camera? Ask the front desk for manual check-in with your member
        number <strong>{data.number}</strong>.
      </p>
    </section>
  );
}
