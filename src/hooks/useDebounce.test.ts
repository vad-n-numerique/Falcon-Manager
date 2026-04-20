import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useDebounce } from "./useDebounce";

describe("useDebounce", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("retourne la valeur initiale immédiatement", () => {
    const { result } = renderHook(() => useDebounce("hello", 300));
    expect(result.current).toBe("hello");
  });

  it("ne met pas à jour avant le délai", () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), {
      initialProps: { v: "initial" },
    });
    rerender({ v: "updated" });
    expect(result.current).toBe("initial");
  });

  it("met à jour après le délai", () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), {
      initialProps: { v: "initial" },
    });
    rerender({ v: "updated" });
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe("updated");
  });
});
