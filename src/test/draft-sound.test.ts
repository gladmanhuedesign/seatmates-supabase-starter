import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDraftSound } from "@/hooks/use-draft-sound";

const start = vi.fn();
const close = vi.fn(async () => {});
class FakeAudioContext {
  state = "running";
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => {});
  close = close;
  createOscillator() {
    return { type: "sine", frequency: { value: 0 }, connect: vi.fn(), start, stop: vi.fn() };
  }
  createGain() {
    return { connect: vi.fn(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } };
  }
}

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("draft turn sound", () => {
  it("requires activation, chimes once per own pick, including consecutive picks, and respects mute", async () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const { result, rerender, unmount } = renderHook(({ turn }) => useDraftSound(turn), { initialProps: { turn: null as string | null } });
    rerender({ turn: "draft:1" });
    expect(start).not.toHaveBeenCalled();
    await act(async () => { await result.current.toggle(); });
    expect(start).toHaveBeenCalledTimes(2);
    rerender({ turn: "draft:1" });
    expect(start).toHaveBeenCalledTimes(2);
    rerender({ turn: "draft:2" });
    expect(start).toHaveBeenCalledTimes(4);
    rerender({ turn: null });
    expect(start).toHaveBeenCalledTimes(4);
    rerender({ turn: "draft:4" });
    expect(start).toHaveBeenCalledTimes(6);
    await act(async () => { await result.current.toggle(); });
    rerender({ turn: "draft:5" });
    expect(start).toHaveBeenCalledTimes(6);
    unmount();
    expect(close).toHaveBeenCalledOnce();
  });

  it("stays disabled when the browser cannot unlock sound", async () => {
    vi.stubGlobal("AudioContext", class { resume() { throw new Error("Blocked"); } close = close; });
    const { result } = renderHook(() => useDraftSound("draft:1"));
    await act(async () => { expect(await result.current.toggle()).toBe(false); });
    expect(result.current.enabled).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });
});