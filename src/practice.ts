/**
 * The practice classes from the course playlist.
 *
 * The playlist mixes concept lectures with chapterwise error-practice classes:
 * for every topic the teacher first teaches the rule and then drills it with
 * a practice class. The concept lectures became chapters here; the practice
 * classes are surfaced next to the topic they belong to, so a student can
 * drill the same questions that were drilled in class.
 *
 * `index` is the position of the video in the course playlist, so every link
 * opens the video inside the playlist context and "next" walks the course.
 */
export interface PracticeVideo {
  id: string;
  index: number;
  title: string;
}

/** The course playlist the chapters and the practice classes come from. */
export const COURSE_PLAYLIST = "PLmjlFv2tz6m8gwcYdblPgESeR7vFiu4zX";

/** The teacher's own free practice batch — every chapterwise practice class. */
export const FREE_PRACTICE_PLAYLIST = "PLsMCL_P04son4HdwFAHVIQ8VjAv4BZ3BJ";

/** Practice classes keyed by the topic slug of the chapter they drill. */
export const PRACTICE_VIDEOS: Record<string, PracticeVideo[]> = {
  pronouns: [
    { id: "Y5s9vhZYJtc", index: 14, title: "Pronoun practice — part 1" },
    { id: "2CTEWSsZYsw", index: 15, title: "Pronoun practice — part 2" },
    { id: "Fg9joYVl-9g", index: 16, title: "Pronoun practice — part 3" },
  ],
  adjectives: [
    { id: "MFeu2pNw2vE", index: 20, title: "Adjective practice — part 1" },
    { id: "r29XqkZuz7A", index: 21, title: "Adjective practice — part 2" },
  ],
  nouns: [
    { id: "G_WAo-DoobQ", index: 24, title: "Noun practice — part 1" },
    { id: "kdoKwfPHrqI", index: 25, title: "Noun practice — part 2" },
  ],
  verbs: [
    { id: "YhfYsgsEISU", index: 29, title: "Verb practice — part 1" },
    { id: "YNKKCKIkCNA", index: 30, title: "Verb practice — part 2" },
  ],
  "subject-verb-agreement": [
    { id: "vlEuB1JTjTY", index: 33, title: "Subject–verb agreement practice" },
  ],
  adverbs: [
    { id: "PNe6XOvYiRs", index: 36, title: "Adverb practice — part 1" },
    { id: "FUk3Q-aZVRI", index: 37, title: "Adverb practice — part 2" },
  ],
  tenses: [
    { id: "J0v6BjfnV2g", index: 40, title: "Tense practice — part 1" },
    { id: "WfNyf23LTck", index: 41, title: "Tense practice — part 2" },
  ],
  conjunctions: [
    { id: "M6Q7DgKvAsE", index: 44, title: "Conjunction practice — part 1" },
    { id: "vZXt3MVhRS0", index: 45, title: "Conjunction practice — part 2" },
  ],
  articles: [{ id: "9WfJUo8TL2w", index: 47, title: "Article practice" }],
  prepositions: [
    { id: "YdoRcpsA-6s", index: 50, title: "Preposition practice — part 1" },
    { id: "uMEqsnKSw4A", index: 51, title: "Preposition practice — part 2" },
  ],
  "advanced-verbs": [
    { id: "zrdzfxWCLZA", index: 54, title: "Advanced verb practice — part 1" },
    { id: "sYetE9TipR0", index: 55, title: "Advanced verb practice — part 2" },
  ],
  "error-patterns": [
    { id: "HrjaW8u3B1U", index: 67, title: "Superfluous words practice" },
    { id: "aBBvf36IuGs", index: 72, title: "Miscellaneous error practice — lecture 1" },
  ],
};

/** The practice classes for a topic, or an empty list when it has none. */
export function practiceFor(topicSlug: string): PracticeVideo[] {
  return PRACTICE_VIDEOS[topicSlug] ?? [];
}

/** A watch link that keeps the video inside the course playlist. */
export function watchUrl(video: PracticeVideo): string {
  return `https://www.youtube.com/watch?v=${video.id}&list=${COURSE_PLAYLIST}&index=${video.index}`;
}

/** A playlist link, optionally starting at a position. */
export function playlistUrl(listId: string, index?: number): string {
  const base = `https://www.youtube.com/playlist?list=${listId}`;
  return index ? `${base}&index=${index}` : base;
}

export interface DrillLink {
  href: string;
  title: string;
}

const AGREEMENT_TENSE: DrillLink = {
  href: "/practice/error-spotting/error-spotting-agreement-and-tense",
  title: "Agreement & tense drills",
};
const ARTICLES_PREPOSITIONS: DrillLink = {
  href: "/practice/error-spotting/error-spotting-articles-and-prepositions",
  title: "Articles & preposition drills",
};
const PRONOUNS_CONJUNCTIONS: DrillLink = {
  href: "/practice/error-spotting/error-spotting-pronouns-and-conjunctions",
  title: "Pronoun & conjunction drills",
};
const SENTENCE_IMPROVEMENT: DrillLink = {
  href: "/practice/sentence-improvement/sentence-improvement-drills",
  title: "Sentence improvement drills",
};
const PASSAGE_DRILLS: DrillLink = {
  href: "/practice/passage-practice/cloze-and-para-jumble-drills",
  title: "Cloze & para jumble drills",
};
const MIXED_DRILLS: DrillLink = {
  href: "/practice/mixed-practice/mixed-error-drills",
  title: "Mixed error drills",
};

/** In-site question drills that test the rules of each topic. */
const DRILLS_FOR: Record<string, DrillLink[]> = {
  strategy: [MIXED_DRILLS],
  "grammar-basics": [MIXED_DRILLS],
  pronouns: [PRONOUNS_CONJUNCTIONS, MIXED_DRILLS],
  adjectives: [SENTENCE_IMPROVEMENT, MIXED_DRILLS],
  nouns: [AGREEMENT_TENSE, MIXED_DRILLS],
  verbs: [SENTENCE_IMPROVEMENT, MIXED_DRILLS],
  "subject-verb-agreement": [AGREEMENT_TENSE, MIXED_DRILLS],
  adverbs: [SENTENCE_IMPROVEMENT, MIXED_DRILLS],
  tenses: [AGREEMENT_TENSE, SENTENCE_IMPROVEMENT],
  conjunctions: [PRONOUNS_CONJUNCTIONS],
  articles: [ARTICLES_PREPOSITIONS],
  prepositions: [ARTICLES_PREPOSITIONS],
  "advanced-verbs": [SENTENCE_IMPROVEMENT, MIXED_DRILLS],
  conditionals: [AGREEMENT_TENSE],
  voice: [SENTENCE_IMPROVEMENT],
  narration: [SENTENCE_IMPROVEMENT, MIXED_DRILLS],
  "error-patterns": [AGREEMENT_TENSE, ARTICLES_PREPOSITIONS, PRONOUNS_CONJUNCTIONS, MIXED_DRILLS],
  "para-jumbles": [PASSAGE_DRILLS],
  "cloze-test": [PASSAGE_DRILLS],
};

/** The question drills for a topic, or an empty list when it has none. */
export function drillsFor(topicSlug: string): DrillLink[] {
  return DRILLS_FOR[topicSlug] ?? [];
}
