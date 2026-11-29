import { subDays } from "date-fns";
export function CountObject7DaysAgo() {
  // ставится конкретная дата, тк в этом учебном проекте нужно показать
  // функционал, связаный с показом статистики
  const now = new Date(2026, 10, 29);
  const SevendaysAgo = subDays(now, 7);
  return SevendaysAgo;
}
