const TOPIC_STOP_WORDS = new Set([
  "a", "about", "after", "against", "all", "also", "among", "an", "and", "any", "are",
  "as", "at", "be", "because", "been", "before", "being", "between", "both", "but", "by",
  "can", "could", "did", "do", "does", "during", "each", "for", "from", "give", "has",
  "have", "how", "if", "in", "into", "is", "it", "its", "may", "might", "more", "most",
  "must", "no", "not", "of", "on", "or", "our", "out", "over", "should", "so", "such",
  "than", "that", "the", "their", "them", "then", "there", "these", "they", "this",
  "those", "through", "to", "under", "up", "was", "we", "were", "what", "when", "where",
  "which", "who", "why", "will", "with", "without", "would", "you", "your", "allowed",
  "allow", "student", "students", "people", "person", "avoid", "avoiding", "change",
  "consider", "considered", "consume", "consuming", "drink", "drinking", "drinks", "eat",
  "eating", "help", "improve", "increase", "recover", "recovering", "reduce", "replace",
  "support", "take", "taking", "takes", "use", "using", "uses",
]);
const GENERIC_TOPIC_TERMS = new Set([
  "best", "effect", "effects", "eligibility", "good", "impact", "impacts", "issue", "issues",
  "maximum", "minimum", "policy", "policies", "requirement", "requirements", "research",
  "standard", "standards", "study", "studies",
]);

const MIN_SOURCE_EXCERPT_CHARS = 100;

function normalizeWords(value) {
  return new Set(String(value || "").toLowerCase().match(/[a-z0-9]+/g) || []);
}

function getTopicTerms(topic) {
  return [...normalizeWords(topic)]
    .filter((term) => term.length > 1 && !TOPIC_STOP_WORDS.has(term));
}

function buildSearchQuery(topic) {
  const terms = getTopicTerms(topic);
  if (!terms.length) return String(topic || "").trim();

  const hasOrsConcept = terms.some((term) => ["electrol", "ors"].includes(term));
  const hasAttendanceIat = terms.includes("attendance") && terms.some((term) => ["iat", "iats"].includes(term));
  const queryTerms = terms.filter((term) => (
    !(hasOrsConcept && ["electrol", "ors"].includes(term))
    && !(hasAttendanceIat && ["iat", "iats"].includes(term))
  ));
  if (hasOrsConcept) queryTerms.push("oral rehydration solution");
  if (hasAttendanceIat) queryTerms.push("internal assessment tests");
  return [...new Set(queryTerms)].join(" ");
}

function wordForms(word) {
  const forms = [word];
  if (word.endsWith("ies") && word.length > 4) forms.push(`${word.slice(0, -3)}y`);
  if (word.endsWith("s") && word.length > 3) forms.push(word.slice(0, -1));
  if (word.endsWith("es") && word.length > 4) forms.push(word.slice(0, -2));
  return forms;
}

function relevantToTopic(topic, title, excerpt) {
  const terms = getTopicTerms(topic);
  if (!terms.length) return false;

  const sourceText = `${title} ${excerpt}`.toLowerCase();
  const sourceWords = normalizeWords(sourceText);
  if (terms.some((term) => ["electrol", "ors"].includes(term))
    && /\boral\s+rehydration\s+(?:salts?|solutions?)\b/.test(sourceText)) {
    sourceWords.add("electrol");
    sourceWords.add("ors");
  }
  if (/\binternal\s+assessments?(?:\s+tests?)?\b/.test(sourceText)) {
    sourceWords.add("iat");
    sourceWords.add("iats");
  }
  const matched = terms.filter((term) => wordForms(term).some((form) => sourceWords.has(form))).length;
  const anchors = terms.filter((term) => !GENERIC_TOPIC_TERMS.has(term));
  const matchedAnchors = anchors.filter((term) => wordForms(term).some((form) => sourceWords.has(form))).length;
  let requiredMatches = terms.length;
  if (anchors.length) {
    requiredMatches = terms.length === 1 ? 1 : Math.max(2, Math.ceil(terms.length * 0.4));
  }
  const requiredAnchors = anchors.length ? 1 : 0;
  return matched >= requiredMatches && matchedAnchors >= requiredAnchors;
}

function hasSubstantiveExcerpt(excerpt) {
  return typeof excerpt === "string" && excerpt.trim().length >= MIN_SOURCE_EXCERPT_CHARS;
}

module.exports = { buildSearchQuery, hasSubstantiveExcerpt, relevantToTopic };
