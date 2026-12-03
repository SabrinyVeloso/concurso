import { describe, expect, it } from "vitest";
import { formatDuration, percent } from "./format";

describe("format helpers", () => {
  it("formats elapsed seconds without relying on a timer tick", () => {
    expect(formatDuration(0)).toBe("00:00:00");
    expect(formatDuration(3661)).toBe("01:01:01");
    expect(formatDuration(-5)).toBe("00:00:00");
  });

  it("returns zero when a percentage has no denominator", () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });
});
