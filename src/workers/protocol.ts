import type { FormatId, ImageErrorCode, ProcessOptions, Stage } from '../engine/types';

export type WorkerInput =
  | { kind: 'bytes'; bytes: ArrayBuffer; name: string }
  | { kind: 'raw'; width: number; height: number; data: ArrayBuffer; name: string; sourceFormat: FormatId; originalBytes: number };

export interface WorkerRequest {
  type: 'process';
  id: string;
  input: WorkerInput;
  options: ProcessOptions;
  limits: { maxFileBytes: number; maxPixels: number };
}

export interface WireResult {
  bytes: ArrayBuffer;
  mime: string;
  ext: string;
  width: number;
  height: number;
  originalBytes: number;
  originalWidth: number;
  originalHeight: number;
  sourceFormat: FormatId;
  outputFormat: FormatId;
  lossless: boolean;
  quality?: number;
  targetBytes?: number;
  targetMet?: boolean;
  larger: boolean;
  transparencyFlattened: boolean;
  metadataKept: boolean;
  verified: boolean;
  notes: string[];
  warnings: string[];
  ms: number;
}

export type WorkerResponse =
  | { type: 'progress'; id: string; stage: Stage; percent: number }
  | { type: 'done'; id: string; result: WireResult }
  | { type: 'error'; id: string; code: ImageErrorCode | 'unknown'; message: string };
