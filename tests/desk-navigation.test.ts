import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  beginDeskNavigation,
  cancelDeskNavigation,
  deskSessionRead,
  deskFetch,
} from "../components/ui/desk-navigation";

const target = "/desk/members";
const request = vi.fn(async () => Response.json({ state: "gym" }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), { setTimeout, clearTimeout }),
  );
  vi.stubGlobal("location", { pathname: "/desk/overview" });
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  cancelDeskNavigation();
  request.mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("starts only the fresh session read and hands it to one matching route", async () => {
  beginDeskNavigation(target);
  expect(request).toHaveBeenCalledWith(
    "/api/access",
    expect.objectContaining({
      body: JSON.stringify({ action: "session" }),
      cache: "no-store",
      method: "POST",
    }),
  );
  location.pathname = target;
  expect((await deskSessionRead(true).response)?.ok).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);
  deskSessionRead(true);
  expect(request).toHaveBeenCalledTimes(2);
});

it.each(["pagehide", "popstate", "expired", "branch", "different"])(
  "discards pending permissions on %s",
  (event) => {
    beginDeskNavigation(target);
    if (event === "expired") vi.advanceTimersByTime(5000);
    else window.dispatchEvent(new Event(event));
    location.pathname = event === "different" ? "/desk/finance" : target;
    deskSessionRead(event !== "branch");
    expect(request).toHaveBeenCalledTimes(2);
  },
);

it("ignores a same-page click and supersedes an abandoned destination", () => {
  beginDeskNavigation(location.pathname);
  expect(request).not.toHaveBeenCalled();
  beginDeskNavigation("/desk/reports");
  beginDeskNavigation(target);
  location.pathname = target;
  deskSessionRead(true);
  expect(request).toHaveBeenCalledTimes(2);
});

it("only hands the clicked branch read to the matching screen once", async () => {
  const path = "/desk/attendance";
  const init = {
    method: "POST",
    body: JSON.stringify({
      action: "attendance",
      branch: "A",
      command: { op: "list" },
    }),
  };
  beginDeskNavigation(path, "A");
  expect(request).toHaveBeenCalledTimes(2);
  location.pathname = path;
  await deskSessionRead(true).response;
  await deskFetch(init);
  expect(request).toHaveBeenCalledTimes(2);
  await deskFetch(init);
  expect(request).toHaveBeenCalledTimes(3);
});

it.each(["branch", "filter", "write"])(
  "does not reuse a read across a changed %s",
  async (scenario) => {
    const path = "/desk/finance";
    beginDeskNavigation(path, "A");
    location.pathname = path;
    await deskSessionRead(true).response;
    const command =
      scenario === "write"
        ? { op: "payment" }
        : scenario === "filter"
          ? { op: "list", number: "M1" }
          : { op: "list" };
    const init = {
      method: "POST",
      body: JSON.stringify({
        action: "finance",
        branch: scenario === "branch" ? "B" : "A",
        command,
      }),
    };
    await deskFetch(init);
    expect(request).toHaveBeenLastCalledWith("/api/access", init);
    expect(request).toHaveBeenCalledTimes(3);
  },
);
