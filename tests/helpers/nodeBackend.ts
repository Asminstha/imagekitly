import sharp from 'sharp';
import { ImageError, type CodecBackend, type RawImage } from '../../src/engine/types';

/**
 * Reference backend for tests: libvips (via sharp) decodes/encodes the "native" formats so the
 * pipeline, the custom codecs and the batch logic can be verified against a real codec in Node.
 * (The browser backend uses the browser's decoders and WebAssembly encoders instead.)
 */
export const nodeBackend: CodecBackend = {
  async decode(bytes, format) {
    try {
      const { data, info } = await sharp(Buffer.from(bytes), { limitInputPixels: false })
        .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength).slice() };
    } catch (e) {
      throw new ImageError('corrupt', `decode ${format}: ${(e as Error).message}`);
    }
  },
  async encode(img, format, o) {
    const s = sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), { raw: { width: img.width, height: img.height, channels: 4 } });
    let out: Buffer;
    switch (format) {
      case 'jpeg': out = await s.removeAlpha().jpeg({ quality: o.quality, mozjpeg: true }).toBuffer(); break;
      case 'png': out = await s.png({ compressionLevel: 9 }).toBuffer(); break;
      case 'webp': out = await s.webp({ quality: o.quality, lossless: o.lossless, effort: 2, smartSubsample: false }).toBuffer(); break;
      case 'avif': out = await s.avif({ quality: o.quality, effort: 2 }).toBuffer(); break;
      default: throw new ImageError('unsupported-operation', `node backend cannot encode ${format}`);
    }
    return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
  },
};

export async function rawOf(bytes: Uint8Array): Promise<RawImage> {
  return nodeBackend.decode(bytes, 'png');
}
