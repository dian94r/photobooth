export class RetryManager {
  public static async withExponentialBackoff<T>(
    operation: () => Promise<T>,
    maxRetries = 3,
    initialDelayMs = 500
  ): Promise<T> {
    let attempt = 0;
    let delay = initialDelayMs;

    while (true) {
      try {
        return await operation();
      } catch (err) {
        attempt++;
        if (attempt >= maxRetries) {
          throw err;
        }
        console.warn(`[RetryManager] Operation failed (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2; // exponential backoff
      }
    }
  }
}
