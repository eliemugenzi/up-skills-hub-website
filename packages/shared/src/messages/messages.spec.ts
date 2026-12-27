import { describe, expect, it } from 'vitest';
import { detectMessageAttachmentType, sendMessageSchema } from './index.js';

const zipWith = (entry: string) =>
  new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...Array.from(Buffer.from(`....${entry}document.xml`))]);

describe('detectMessageAttachmentType', () => {
  it('tells file types apart from their bytes', () => {
    expect(detectMessageAttachmentType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(
      'application/pdf',
    );
    expect(detectMessageAttachmentType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      'image/jpeg',
    );
    expect(
      detectMessageAttachmentType(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      ),
    ).toBe('image/webp');
    expect(detectMessageAttachmentType(zipWith('word/'))).toContain('wordprocessingml');
    expect(detectMessageAttachmentType(zipWith('xl/'))).toContain('spreadsheetml');
    expect(detectMessageAttachmentType(zipWith('ppt/'))).toContain('presentationml');
    expect(detectMessageAttachmentType(zipWith('src/'))).toBe('application/zip');
    expect(detectMessageAttachmentType(new Uint8Array([0x4d, 0x5a]))).toBeNull();
  });
});

describe('sendMessageSchema', () => {
  it('trims text and treats blank as no text', () => {
    expect(sendMessageSchema.parse({ body: '  hi  ' })).toEqual({ body: 'hi' });
    expect(sendMessageSchema.parse({ body: '   ' })).toEqual({ body: undefined });
    expect(sendMessageSchema.safeParse({ body: 'x'.repeat(2001) }).success).toBe(false);
  });
});
