import { PrintJobState } from '@photobooth/shared';
import { PrintTask } from './printer-status';

export interface QueuedJob extends PrintTask {
  state: PrintJobState;
  createdAt: number;
  lastAttemptAt?: number;
  errorMessage?: string;
}

export class PrintQueue {
  private queue: QueuedJob[] = [];
  private processedKeys = new Set<string>(); // Idempotency cache

  public enqueue(task: PrintTask): { accepted: boolean; message?: string } {
    if (this.processedKeys.has(task.idempotencyKey)) {
      return { accepted: false, message: 'Duplicate idempotency key: print already processed or queued' };
    }

    this.processedKeys.add(task.idempotencyKey);
    this.queue.push({
      ...task,
      state: PrintJobState.QUEUED,
      createdAt: Date.now()
    });

    return { accepted: true };
  }

  public getNextJob(): QueuedJob | undefined {
    return this.queue.find((j) => j.state === PrintJobState.QUEUED || j.state === PrintJobState.RETRYING);
  }

  public updateJobState(jobId: string, state: PrintJobState, error?: string): void {
    const job = this.queue.find((j) => j.jobId === jobId);
    if (job) {
      job.state = state;
      job.lastAttemptAt = Date.now();
      if (error) job.errorMessage = error;
    }
  }

  public getQueueLength(): number {
    return this.queue.filter((j) => j.state !== PrintJobState.PRINTED && j.state !== PrintJobState.CANCELLED).length;
  }

  public getAllJobs(): QueuedJob[] {
    return [...this.queue];
  }
}
