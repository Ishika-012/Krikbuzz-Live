const { ensureDemoMatch, simulateNextBall } = require("./simulator.service");

let timer = null;
let running = false;
let savedOptions = null;

function scheduleNextTick(delayMs) {
  if (!running) return;
  if (timer) clearTimeout(timer);

  timer = setTimeout(async () => {
    if (!running) return;

    const intervalMs =
      Number(savedOptions?.intervalMs || process.env.SIMULATOR_INTERVAL_MS) || 2500;
    const overBreakMs =
      Number(savedOptions?.overBreakMs || process.env.OVER_BREAK_MS) || 0;
    const hooks = {
      onBall: savedOptions?.onBall,
      onOverComplete: savedOptions?.onOverComplete,
    };

    let nextDelay = intervalMs;

    try {
      const result = await simulateNextBall("demo", hooks);
      if (result && result.overCompleted && overBreakMs > 0) {
        nextDelay = overBreakMs;
      }
    } catch (err) {
      console.error("Simulator tick error:", err.message);
    }

    if (running) {
      scheduleNextTick(nextDelay);
    }
  }, delayMs);
}

async function startSimulator(options = {}) {
  savedOptions = { ...savedOptions, ...options };
  if (running) return;

  const intervalMs =
    Number(savedOptions.intervalMs || process.env.SIMULATOR_INTERVAL_MS) || 2500;

  await ensureDemoMatch();
  running = true;
  console.log(`Ball simulator started for 'demo' (interval: ${intervalMs}ms)`);

  scheduleNextTick(intervalMs);
}

function pauseSimulator() {
  if (!running) return false;
  running = false;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  console.log("Ball simulator paused by admin.");
  return true;
}

async function resumeSimulator() {
  if (running) return false;
  if (!savedOptions) {
    throw new Error("Simulator has not been initialized yet");
  }
  await startSimulator(savedOptions);
  return true;
}

function stopSimulator() {
  pauseSimulator();
}

function getSimulatorStatus() {
  return { running };
}

module.exports = {
  startSimulator,
  pauseSimulator,
  resumeSimulator,
  stopSimulator,
  getSimulatorStatus,
};
