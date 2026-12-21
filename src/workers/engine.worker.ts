/// <reference lib="webworker" />
import { browserBackend } from '../engine/backends/browser';
import { processImage } from '../engine/pipeline';
import { ImageError } from '../engine/types';
import type { WorkerRequest, WorkerResponse } from './protocol';

// Cancellation is done by the pool terminating this worker, so no abort messages are needed.
const post = (msg: WorkerResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  if (req.type !== 'process') return;
  try {
    const input = req.input.kind === 'bytes'
      ? { kind: 'bytes' as const, bytes: new Uint8Array(req.input.bytes), name: req.input.name }
      : {
          kind: 'raw' as const,
          raw: { width: req.input.width, height: req.input.height, data: new Uint8ClampedArray(req.input.data) },
          name: req.input.name, sourceFormat: req.input.sourceFormat, originalBytes: req.input.originalBytes,
        };
    const res = await processImage(input, req.options, browserBackend, {
      limits: req.limits,
      onProgress: (stage, percent) => post({ type: 'progress', id: req.id, stage, percent }),
    });
    const { bytes, ...rest } = res;
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    post({ type: 'done', id: req.id, result: { ...rest, bytes: ab } }, [ab]);
  } catch (e) {
    if (e instanceof ImageError) post({ type: 'error', id: req.id, code: e.code, message: e.message });
    else post({ type: 'error', id: req.id, code: 'unknown', message: e instanceof Error ? e.message : 'Something went wrong while processing this image.' });
  }
};
