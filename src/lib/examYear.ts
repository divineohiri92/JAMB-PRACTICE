export function getUpcomingJambYear(today: Date = new Date()): number {
  const year = today.getFullYear()
  // JAMB normally holds UTME in the first part of the year. From June onward,
  // default new learners to the next cycle; the learner can always choose another year.
  return today.getMonth() >= 5 ? year + 1 : year
}

export function getExamYearOptions(today: Date = new Date(), count = 6): number[] {
  const firstYear = getUpcomingJambYear(today)
  return Array.from({ length: Math.max(1, count) }, (_, index) => firstYear + index)
}

export function withSelectedExamYear(options: number[], selectedYear?: number): number[] {
  if (!selectedYear || options.includes(selectedYear)) return options
  return [...options, selectedYear].sort((left, right) => left - right)
}
