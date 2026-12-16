const test = require("node:test");
const assert = require("node:assert/strict");
const { hasSubstantiveExcerpt, relevantToTopic } = require("../source-relevance");

const attendanceTopic = "Should students without minimum attendance requirements be allowed to give their IATs?";

test("accepts a source excerpt matching the topic's key concepts", () => {
  assert.equal(
    relevantToTopic(
      attendanceTopic,
      "Attendance rules for internal assessment tests",
      "Universities use minimum attendance requirements before students can sit internal assessments. The policy has been evaluated across several departments.",
    ),
    true,
  );
});

test("rejects a superficially similar but unrelated student topic", () => {
  assert.equal(
    relevantToTopic(
      attendanceTopic,
      "Should students be allowed to include prayer in public school graduation ceremonies?",
      "A discussion of religious expression and ceremony policies in public schools.",
    ),
    false,
  );
});

test("rejects metadata matches that only share generic eligibility terms", () => {
  assert.equal(
    relevantToTopic(
      attendanceTopic,
      "Should Eligibility Standards Go Beyond Minimum Requirements?",
      "An academic committee considers cutoff scores and documentation requirements for admissions decisions.",
    ),
    false,
  );
});

test("does not accept sources without a substantive excerpt", () => {
  assert.equal(hasSubstantiveExcerpt("Reported by a publisher."), false);
  assert.equal(hasSubstantiveExcerpt("Attendance policy research ".repeat(5)), true);
});
