const { ensureDemoMatch, simulateNextBall } = require("./simulator.service");

let timer = null;
let running = false;

async function startSimulator(options = {}) {
  if (running) return;

  const intervalMs = Number(options.intervalMs || process.env.SIMULATOR_INTERVAL_MS) || 2500;
  const overBreakMs = Number(options.overBreakMs || process.env.OVER_BREAK_MS) || 0;
  const hooks = {
    onBall: options.onBall,
    onOverComplete: options.onOverComplete,
  };

  await ensureDemoMatch();
  running = true;
  console.log(`Ball simulator started for 'demo' (interval: ${intervalMs}ms)`);

  async function tick() {
    if (!running) return;

    let delay = intervalMs;

    try {
      const result = await simulateNextBall("demo", hooks);
      if (result && result.overCompleted && overBreakMs > 0) {
        delay = overBreakMs;
      }
    } catch (err) {
      console.error("Simulator tick error:", err.message);
    }

    if (running) {
      timer = setTimeout(tick, delay);
    }
  }

  timer = setTimeout(tick, intervalMs);
}

function stopSimulator() {
  running = false;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

module.exports = {
  startSimulator,
  stopSimulator,
};
