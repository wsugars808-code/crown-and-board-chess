import type {
  DifficultyTier,
  EngineMoveRequest,
  EngineMoveResponse,
} from '../types/chess';
import { chooseBestMove, chooseHintMove } from './search';

interface PendingRequest {
  id: string;
  request: EngineMoveRequest;
  minDelayMs: number;
  startedAt: number;
  delayTimer: ReturnType<typeof setTimeout> | null;
  resolve: (response: EngineMoveResponse) => void;
  reject: (reason: Error) => void;
}

interface WorkerErrorEnvelope {
  id: string;
  type: EngineMoveRequest['type'];
  error: string;
}

function isErrorEnvelope(
  data: EngineMoveResponse | WorkerErrorEnvelope
): data is WorkerErrorEnvelope {
  return 'error' in data && typeof data.error === 'string';
}

function createAbortError(message = 'AI request cancelled'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export class ChessAIClient {
  private worker: Worker | null = null;
  private workerDisabled = false;
  private pending = new Map<string, PendingRequest>();
  private reqCounter = 0;

  private ensureWorker(): Worker | null {
    if (
      this.workerDisabled ||
      typeof window === 'undefined' ||
      typeof Worker === 'undefined'
    ) {
      return null;
    }

    if (!this.worker) {
      try {
        this.worker = new Worker('./assets/ai.worker.js', {
          type: 'module',
        });
        this.worker.onmessage = (
          event: MessageEvent<EngineMoveResponse | WorkerErrorEnvelope>
        ) => {
          this.handleWorkerMessage(event.data);
        };
        this.worker.onerror = () => {
          // If the worker script cannot load or fails, seamlessly fall back to in-thread search
          this.workerDisabled = true;
          this.terminateWorker();
          const queued = Array.from(this.pending.values());
          for (const entry of queued) {
            this.runInThreadFallback(entry);
          }
        };
      } catch {
        this.workerDisabled = true;
        this.worker = null;
        return null;
      }
    }
    return this.worker;
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  private handleWorkerMessage(
    data: EngineMoveResponse | WorkerErrorEnvelope
  ): void {
    const entry = this.pending.get(data.id);
    if (!entry) {
      // Stale or cancelled response — ignore cleanly
      return;
    }

    if (isErrorEnvelope(data)) {
      this.pending.delete(data.id);
      entry.reject(new Error(data.error));
      return;
    }

    this.completeWithMinDelay(entry, data);
  }

  private completeWithMinDelay(
    entry: PendingRequest,
    response: EngineMoveResponse
  ): void {
    const elapsed = performance.now() - entry.startedAt;
    const remaining = Math.max(0, entry.minDelayMs - elapsed);

    if (remaining <= 1) {
      this.pending.delete(entry.id);
      entry.resolve({
        ...response,
        elapsedMs: Math.round(performance.now() - entry.startedAt),
      });
      return;
    }

    entry.delayTimer = setTimeout(() => {
      if (!this.pending.has(entry.id)) return;
      this.pending.delete(entry.id);
      entry.resolve({
        ...response,
        elapsedMs: Math.round(performance.now() - entry.startedAt),
      });
    }, remaining);
  }

  private runInThreadFallback(entry: PendingRequest): void {
    entry.delayTimer = setTimeout(() => {
      if (!this.pending.has(entry.id)) return;
      try {
        const result =
          entry.request.type === 'hint'
            ? chooseHintMove(entry.request.fen)
            : chooseBestMove(entry.request.fen, entry.request.difficulty);

        const response: EngineMoveResponse = {
          id: entry.request.id,
          type: entry.request.type,
          from: result.from,
          to: result.to,
          ...(result.promotion ? { promotion: result.promotion } : {}),
          scoreCp: result.scoreCp,
          depth: result.depth,
          elapsedMs: Math.round(performance.now() - entry.startedAt),
        };
        this.completeWithMinDelay(entry, response);
      } catch (err) {
        this.pending.delete(entry.id);
        entry.reject(
          err instanceof Error ? err : new Error('Engine search failed')
        );
      }
    }, 0);
  }

  private rejectAllPending(error: Error): void {
    for (const entry of this.pending.values()) {
      if (entry.delayTimer !== null) {
        clearTimeout(entry.delayTimer);
      }
      entry.reject(error);
    }
    this.pending.clear();
  }

  private nextId(prefix: string): string {
    this.reqCounter += 1;
    return `${prefix}_${Date.now()}_${this.reqCounter}`;
  }

  requestBestMove(
    fen: string,
    difficulty: DifficultyTier,
    minDelayMs = 400
  ): Promise<EngineMoveResponse> {
    return this.dispatchRequest(
      {
        id: this.nextId('bestmove'),
        type: 'bestmove',
        fen,
        difficulty,
      },
      minDelayMs
    );
  }

  requestHint(fen: string): Promise<EngineMoveResponse> {
    return this.dispatchRequest(
      {
        id: this.nextId('hint'),
        type: 'hint',
        fen,
        difficulty: 'club',
      },
      0
    );
  }

  private dispatchRequest(
    request: EngineMoveRequest,
    minDelayMs: number
  ): Promise<EngineMoveResponse> {
    const startedAt = performance.now();

    return new Promise<EngineMoveResponse>((resolve, reject) => {
      const entry: PendingRequest = {
        id: request.id,
        request,
        minDelayMs,
        startedAt,
        delayTimer: null,
        resolve,
        reject,
      };
      this.pending.set(request.id, entry);

      const worker = this.ensureWorker();
      if (worker) {
        worker.postMessage(request);
        return;
      }

      this.runInThreadFallback(entry);
    });
  }

  cancelPending(): void {
    const hadPending = this.pending.size > 0;
    this.rejectAllPending(createAbortError());
    if (hadPending && this.worker) {
      this.terminateWorker();
    }
  }

  dispose(): void {
    this.rejectAllPending(createAbortError('AI client disposed'));
    this.terminateWorker();
  }
}

export const chessAI = new ChessAIClient();
