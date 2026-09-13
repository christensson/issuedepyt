// The maximum number of requests that run at the same time.
// A browser opens approximately six connections to one host. More requests than
// that do not start earlier. They wait in a queue and make each request slower.
export const MAX_CONCURRENT_REQUESTS = 6;

// Make a function that runs not more than "limit" tasks at the same time.
// Each call gives a promise. The promise gives the result of the task.
export const createLimiter = (limit: number) => {
  let active = 0;
  const waiting: Array<() => void> = [];

  const acquire = async (): Promise<void> => {
    if (active < limit) {
      active += 1;
      return;
    }
    // Wait for a free place. The function that releases the place gives it
    // directly to this task, thus it does not change the counter.
    await new Promise<void>((resolve) => waiting.push(resolve));
  };

  const release = (): void => {
    const next = waiting.shift();
    if (next) {
      next();
      return;
    }
    active -= 1;
  };

  return async <T>(task: () => Promise<T>): Promise<T> => {
    await acquire();
    try {
      return await task();
    } finally {
      release();
    }
  };
};
