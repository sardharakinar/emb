const logger = require('../config/logger');
const { expireJobs, warnExpiringJobs } = require('../services/employer-jobs.service');
const { refreshCategoryJobCounts } = require('../services/jobs.service');
const { sendJobAlerts } = require('../services/job-alerts.service');

const EVERY_MS = 15 * 60 * 1000;

async function step(name, task) {
  try {
    return await task();
  } catch (err) {
    logger.error({ err, task: name }, 'Scheduled task failed');
    return 0;
  }
}

async function runScheduledTasks(now = new Date()) {
  const warned = await step('warn-expiring', () => warnExpiringJobs(now));
  const expired = await step('expire', () => expireJobs({ now }));
  await step('category-counts', () => refreshCategoryJobCounts());
  const alerts = await step('job-alerts', () => sendJobAlerts(now));
  if (warned || expired || alerts) logger.info({ warned, expired, alerts }, 'Scheduled tasks done');
  return { warned, expired, alerts };
}

let running = null;

function runOnce(now) {
  if (!running) {
    running = runScheduledTasks(now).finally(() => {
      running = null;
    });
  }
  return running;
}

function startScheduler() {
  runOnce();
  const timer = setInterval(() => runOnce(), EVERY_MS);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { startScheduler, runScheduledTasks, runOnce };
