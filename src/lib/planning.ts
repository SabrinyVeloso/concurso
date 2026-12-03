import { dateOnly } from "./format";
import type { Profile } from "./types";
import type { Topic } from "../data/syllabus";

export type PlannedActivity = {
  topic_key: string;
  planned_date: string;
  planned_minutes: number;
  status: "pending";
  sort_order: number;
  note: string;
};

function nextDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return dateOnly(date);
}

export function getStudyDates(profile: Profile) {
  const dates: string[] = [];
  for (let date = profile.study_start_date; date <= profile.study_end_date && dates.length < 400; date = nextDate(date)) {
    if (profile.study_days.includes(new Date(`${date}T12:00:00`).getDay())) dates.push(date);
  }
  return dates;
}

export function buildSuggestedPlan(missingTopics: Topic[], allTopics: Topic[], profile: Profile): PlannedActivity[] {
  const dates = getStudyDates(profile);
  if (!dates.length || !missingTopics.length) return [];

  const dailyMinutes = profile.daily_goal_minutes;
  const subjectMinutes = [
    { subject: "Conhecimentos Específicos", minutes: Math.max(1, Math.floor(dailyMinutes / 2)) },
    { subject: "Português", minutes: Math.max(1, Math.floor(dailyMinutes / 4)) },
    { subject: "Matemática", minutes: dailyMinutes - Math.max(1, Math.floor(dailyMinutes / 2)) - Math.max(1, Math.floor(dailyMinutes / 4)) },
  ];

  if (subjectMinutes.some((item) => item.minutes < 1)) return [];

  const byDate: Array<Array<Omit<PlannedActivity, "sort_order">>> = dates.map(() => []);
  subjectMinutes.forEach(({ subject, minutes }) => {
    const outstanding = missingTopics.filter((topic) => topic.subject === subject);
    if (!outstanding.length) return;
    const availableTopics = allTopics.filter((topic) => topic.subject === subject);
    if (!availableTopics.length) return;
    const buckets: Topic[][] = dates.map(() => []);
    outstanding.forEach((topic, index) => {
      buckets[Math.floor(index * dates.length / outstanding.length)]?.push(topic);
    });

    buckets.forEach((bucket, dateIndex) => {
      const selectedTopics = bucket.length
        ? bucket
        : [availableTopics[dateIndex % availableTopics.length]];
      const base = Math.floor(minutes / selectedTopics.length);
      const remainder = minutes % selectedTopics.length;
      selectedTopics.forEach((topic, index) => {
        byDate[dateIndex]?.push({
          topic_key: topic.key,
          planned_date: dates[dateIndex],
          planned_minutes: base + (index < remainder ? 1 : 0),
          status: "pending",
          note: bucket.length ? "Plano inicial · ajuste esta atividade à sua rotina" : "Revisão programada",
        });
      });
    });
  });

  return byDate.flatMap((items) => items.map((item, index) => ({ ...item, sort_order: index })));
}
