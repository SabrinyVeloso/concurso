import { describe, expect, it } from "vitest";
import { subjects, topics } from "./syllabus";

describe("official SETEC syllabus", () => {
  it("includes the three required subjects and a unique stable key for each topic", () => {
    expect(new Set(topics.map((topic) => topic.key)).size).toBe(topics.length);
    expect(new Set(topics.map((topic) => topic.subject))).toEqual(new Set(subjects));
    expect(topics).toHaveLength(100);
    expect(subjects.map((subject) => topics.filter((topic) => topic.subject === subject).length)).toEqual([19, 13, 68]);
  });

  it("keeps the expanded computing categories available for review", () => {
    expect(topics.some((topic) => topic.category.includes("Windows 10"))).toBe(true);
    expect(topics.some((topic) => topic.category.includes("Word 2016"))).toBe(true);
    expect(topics.some((topic) => topic.category.includes("Excel 2016"))).toBe(true);
  });
});
