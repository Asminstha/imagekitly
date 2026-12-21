/**
 * Hands File objects from the homepage dropzone to the workspace page after navigation.
 * Held only in memory (never persisted) and consumed exactly once.
 */
let pending: File[] = [];

export function stashFiles(files: File[]): void { pending = files; }
export function takeStashedFiles(): File[] { const f = pending; pending = []; return f; }
