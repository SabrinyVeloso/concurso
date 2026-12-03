import { describe, expect, it } from "vitest";
import { topics } from "../data/syllabus";
import { buildSuggestedPlan, getStudyDates } from "./planning";
import type { Profile } from "./types";

const profile: Profile = {
  user_id: "user-1",
  display_name: "Estudante",
  study_start_date: "2026-12-13",
  study_end_date: "2027-01-14",
  exam_date: "2027-01-17",
  daily_goal_minutes: 180,
  weekly_goal_minutes: 900,
  study_days: [0, 1, 2, 3, 4],
  theme: "light",
  notifications_enabled: true,
};

describe("suggested study plan", () => {
  it("only schedules the selected study weekdays before the planning end date", () => {
    const dates = getStudyDates(profile);
    expect(dates).toHaveLength(25);
    expect(dates.every((date) => profile.study_days.includes(new Date(`${date}T12:00:00`).getDay()))).toBe(true);
    expect(dates.at(-1)).toBe("2027-01-14");
  });

  it("covers every missing syllabus topic and meets the daily three-hour distribution", () => {
    const plan = buildSuggestedPlan(topics, topics, profile);
    const assigned = new Set(plan.map((item) => item.topic_key));
    expect(topics.every((topic) => assigned.has(topic.key))).toBe(true);

    for (const date of getStudyDates(profile)) {
      const daily = plan.filter((item) => item.planned_date === date);
      expect(daily.reduce((sum, item) => sum + item.planned_minutes, 0)).toBe(profile.daily_goal_minutes);
      expect(daily.every((item) => item.status === "pending")).toBe(true);
      expect(daily.filter((item) => topics.find((topic) => topic.key === item.topic_key)?.subject === "Conhecimentos Específicos")
        .reduce((sum, item) => sum + item.planned_minutes, 0)).toBe(90);
      expect(daily.filter((item) => topics.find((topic) => topic.key === item.topic_key)?.subject === "Português")
        .reduce((sum, item) => sum + item.planned_minutes, 0)).toBe(45);
      expect(daily.filter((item) => topics.find((topic) => topic.key === item.topic_key)?.subject === "Matemática")
        .reduce((sum, item) => sum + item.planned_minutes, 0)).toBe(45);
    }
  });
});
