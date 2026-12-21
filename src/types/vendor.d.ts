/**
 * Minimal typings for WebAssembly codec packages that are lazy-loaded by the browser backend.
 * Declared here so the engine type-checks without pulling their full typings into every consumer.
 */
interface CodecImageData { data: Uint8ClampedArray; width: number; height: number }

declare module '@jsquash/jpeg/encode' {
  export default function encode(data: CodecImageData, options?: { quality?: number; progressive?: boolean; optimize_coding?: boolean }): Promise<ArrayBuffer>;
}
declare module '@jsquash/png/encode' {
  export default function encode(data: CodecImageData): Promise<ArrayBuffer>;
}
declare module '@jsquash/oxipng/optimise' {
  export default function optimise(data: ArrayBuffer, options?: { level?: number; interlace?: boolean; optimiseAlpha?: boolean }): Promise<ArrayBuffer>;
}
declare module '@jsquash/webp/encode' {
  export default function encode(data: CodecImageData, options?: { quality?: number; lossless?: number; method?: number; exact?: number }): Promise<ArrayBuffer>;
}
declare module '@jsquash/avif/encode' {
  export default function encode(data: CodecImageData, options?: { quality?: number; speed?: number }): Promise<ArrayBuffer>;
}
declare module '@jsquash/jxl/decode' {
  export default function decode(buffer: ArrayBuffer): Promise<CodecImageData | null>;
}
declare module 'libheif-js/wasm-bundle' {
  const libheif: {
    HeifDecoder: new () => {
      decode(buffer: Uint8Array): Array<{
        get_width(): number;
        get_height(): number;
        display(target: { data: Uint8ClampedArray; width: number; height: number }, cb: (result: unknown) => void): void;
      }>;
    };
  };
  export default libheif;
}
declare module 'utif2' {
  export interface IFD { width: number; height: number; [k: string]: unknown }
  export function decode(buf: ArrayBuffer): IFD[];
  export function decodeImage(buf: ArrayBuffer, ifd: IFD): void;
  export function toRGBA8(ifd: IFD): Uint8Array;
}
