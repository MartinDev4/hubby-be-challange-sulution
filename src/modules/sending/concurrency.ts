export const pLimit = (concurrency: number) => {
    let active = 0;
    const queue: (() => void)[] = [];
  
    const next = () => {
      active--;
      if (queue.length) queue.shift()!();
    };
  
    return async <T>(fn: () => Promise<T>) => {
      if (active >= concurrency) {
        await new Promise<void>((res) => queue.push(res));
      }
  
      active++;
  
      try {
        return await fn();
      } finally {
        next();
      }
    };
  }