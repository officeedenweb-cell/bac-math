/**
 * Heti gyakorló for the website: the teacher's choice for the week, or – when she
 * chose nothing – the automatic one (the same as the daily job saves). Cached per
 * week; saving in the admin refreshes it. Server-only: the caller passes the week
 * key (reading the clock is the page's business, after connection()).
 */
import config from "@payload-config";
import { cacheLife, cacheTag } from "next/cache";
import { getPayload } from "payload";
import type { PracticeSet } from "../content/types";
import { weekLabel } from "../weekly";
import { resolveWeeklyChoice } from "../weekly-choice";
import { CONTENT_TAG } from "../../payload/hooks/revalidate";
import { getPracticeSet, getTopic } from "./index";

export interface WeeklyPick {
  week: string;
  label: string;
  set: PracticeSet;
  topic: { id: string; title: string } | null;
  note?: string;
  /** Chosen by the system (the teacher set nothing for this week). */
  auto: boolean;
}

export async function getWeeklyPractice(week: string): Promise<WeeklyPick | null> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("max");
  const payload = await getPayload({ config });
  const choice = await resolveWeeklyChoice(payload, week);
  if (!choice) return null;
  const set = await getPracticeSet(choice.setId);
  if (!set) return null;
  const topic = await getTopic(set.topicId);
  return {
    week,
    label: weekLabel(week),
    set,
    topic: topic ? { id: topic.id, title: topic.title } : null,
    ...(choice.note ? { note: choice.note } : {}),
    auto: choice.auto,
  };
}
