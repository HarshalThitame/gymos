// Run only with explicit device consent. No image reads or recordings.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import process from "node:process";
import console from "node:console";
if (process.argv[2] !== "--approved-local-camera")
  throw Error("Camera consent required");
const server = createServer((_, res) =>
  res
    .writeHead(200, { "Content-Type": "text/html" })
    .end("<video playsinline muted></video>"),
);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const origin = "http://127.0.0.1:" + server.address().port;
  const ctx = await browser.newContext();
  await ctx.grantPermissions(["camera"], { origin });
  const page = await ctx.newPage();
  await page.goto(origin);
  console.log(
    await page.evaluate(async () => {
      const video = globalThis.document.querySelector("video");
      const stream = await globalThis.navigator.mediaDevices
        .getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        })
        .catch((e) => {
          throw Error("Opening webcam " + e.name + " " + e.message);
        });
      const [track] = stream.getVideoTracks();
      let frames;
      try {
        video.srcObject = stream;
        await video.play().catch((e) => {
          throw Error("Playing webcam " + e.message);
        });
        await new Promise((resolve) => globalThis.setTimeout(resolve, 1500));
        frames = video.getVideoPlaybackQuality().totalVideoFrames;
      } finally {
        track.stop();
        video.srcObject = null;
      }
      if (!frames || track.readyState !== "ended")
        throw Error("No frames or failed to stop");
      return { frames, stopped: track.readyState };
    }),
  );
} finally {
  await browser.close();
  server.close();
}
