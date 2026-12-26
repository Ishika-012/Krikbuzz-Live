const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const {
  PREDICTION_BUCKETS,
  getBucketForRuns,
  scorePrediction,
} = require("../src/constants/prediction-buckets");
const {
  chatRateLimit,
  resetRateLimitStore,
  MAX_MESSAGES,
} = require("../src/modules/chat/chat.rate-limit");
const {
  buildInningsStats,
  buildFallbackHighlights,
} = require("../src/modules/summary/summary.service");

describe("Prediction buckets & scoring (M4)", () => {
  it("defines the three required buckets", () => {
    assert.deepEqual(PREDICTION_BUCKETS, ["0-5", "6-10", "11+"]);
  });

  it("maps run totals to the correct bucket", () => {
    assert.equal(getBucketForRuns(0), "0-5");
    assert.equal(getBucketForRuns(5), "0-5");
    assert.equal(getBucketForRuns(6), "6-10");
    assert.equal(getBucketForRuns(10), "6-10");
    assert.equal(getBucketForRuns(11), "11+");
    assert.equal(getBucketForRuns(24), "11+");
  });

  it("awards 10 for exact match, 3 for adjacent bucket, 0 otherwise", () => {
    assert.deepEqual(scorePrediction("6-10", 8), {
      actualBucket: "6-10",
      points: 10,
    });
    assert.deepEqual(scorePrediction("0-5", 7), {
      actualBucket: "6-10",
      points: 3,
    });
    assert.deepEqual(scorePrediction("11+", 9), {
      actualBucket: "6-10",
      points: 3,
    });
    assert.deepEqual(scorePrediction("0-5", 14), {
      actualBucket: "11+",
      points: 0,
    });
    assert.deepEqual(scorePrediction("invalid", 4), {
      actualBucket: "0-5",
      points: 0,
    });
  });
});

describe("Chat rate limiter (M5)", () => {
  beforeEach(() => resetRateLimitStore());

  function makeRes() {
    return {
      statusCode: 200,
      headers: {},
      body: null,
      set(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
  }

  it("allows 5 messages within 10s and blocks the 6th with HTTP 429", () => {
    const req = { user: { id: "user-1" } };

    for (let i = 0; i < MAX_MESSAGES; i++) {
      const res = makeRes();
      let calledNext = false;
      chatRateLimit(req, res, () => {
        calledNext = true;
      });
      assert.equal(calledNext, true, `message ${i + 1} should pass`);
    }

    const res6 = makeRes();
    let calledNext6 = false;
    chatRateLimit(req, res6, () => {
      calledNext6 = true;
    });
    assert.equal(calledNext6, false);
    assert.equal(res6.statusCode, 429);
    assert.ok(Number(res6.headers["Retry-After"]) >= 1);
  });

  it("requires authentication", () => {
    const res = makeRes();
    let nextCalled = false;
    chatRateLimit({}, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });
});

describe("Innings stats & highlights fallback (M2 / G2)", () => {
  const sampleBalls = [
    {
      batter: "Virat Kohli",
      bowler: "Pat Cummins",
      runsOffBat: 4,
      extras: 0,
      totalRuns: 4,
      isLegal: true,
      wicket: false,
      outcome: "four",
    },
    {
      batter: "Virat Kohli",
      bowler: "Pat Cummins",
      runsOffBat: 0,
      extras: 1,
      totalRuns: 1,
      isLegal: false,
      wicket: false,
      outcome: "extra",
    },
    {
      batter: "Virat Kohli",
      bowler: "Pat Cummins",
      runsOffBat: 6,
      extras: 0,
      totalRuns: 6,
      isLegal: true,
      wicket: false,
      outcome: "six",
    },
    {
      batter: "Rohit Sharma",
      bowler: "Mitchell Starc",
      runsOffBat: 0,
      extras: 0,
      totalRuns: 0,
      isLegal: true,
      wicket: true,
      dismissalType: "bowled",
      outcome: "wicket",
    },
  ];

  it("computes runs, wickets, legal-ball overs, run rate, top scorer, and best bowler", () => {
    const stats = buildInningsStats(sampleBalls);
    assert.equal(stats.runs, 11);
    assert.equal(stats.wickets, 1);
    assert.equal(stats.overs, "0.3"); // 3 legal balls; extra excluded
    assert.equal(stats.runRate, 22);
    assert.equal(stats.fours, 1);
    assert.equal(stats.sixes, 1);
    assert.equal(stats.extras, 1);
    assert.equal(stats.topScorer.name, "Virat Kohli");
    assert.equal(stats.topScorer.runs, 10);
    assert.equal(stats.bestBowler.name, "Mitchell Starc");
    assert.equal(stats.bestBowler.wickets, 1);
  });

  it("produces exactly 3 grounded highlight bullets", () => {
    const stats = buildInningsStats(sampleBalls);
    const highlights = buildFallbackHighlights("IND", stats);
    assert.equal(highlights.length, 3);
    assert.match(highlights[0], /11\/1/);
    assert.match(highlights[1], /Virat Kohli/);
    assert.match(highlights[2], /Mitchell Starc/);
  });
});
