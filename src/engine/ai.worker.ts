/// <reference lib="webworker" />

import type { EngineMoveRequest, EngineMoveResponse } from '../types/chess';
import { chooseBestMove, chooseHintMove } from './search';

interface WorkerErrorResponse {
  id: string;
  type: EngineMoveRequest['type'];
  error: string;
}

const workerScope: DedicatedWorkerGlobalScope =
  self as unknown as DedicatedWorkerGlobalScope;

workerScope.onmessage = (event: MessageEvent<EngineMoveRequest>) => {
  const request = event.data;
  const start = performance.now();

  try {
    const result =
      request.type === 'hint'
        ? chooseHintMove(request.fen)
        : chooseBestMove(request.fen, request.difficulty);

    const response: EngineMoveResponse = {
      id: request.id,
      type: request.type,
      from: result.from,
      to: result.to,
      ...(result.promotion ? { promotion: result.promotion } : {}),
      scoreCp: result.scoreCp,
      depth: result.depth,
      elapsedMs: Math.round(performance.now() - start),
    };

    workerScope.postMessage(response);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Engine search failed';
    const errorResponse: WorkerErrorResponse = {
      id: request.id,
      type: request.type,
      error: errorMsg,
    };
    workerScope.postMessage(errorResponse);
  }
};
