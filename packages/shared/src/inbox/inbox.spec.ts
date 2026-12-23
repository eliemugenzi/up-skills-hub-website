import { describe, expect, it } from 'vitest';
import { addInboxNoteSchema, inboxListQuerySchema, inboxPreview } from './index.js';

describe('inboxListQuerySchema (AD10)', () => {
  it('opens contact messages, every status, page 1 by default', () => {
    expect(inboxListQuerySchema.parse({})).toEqual({ kind: 'CONTACT', page: 1 });
  });

  it('rejects unknown kinds and statuses', () => {
    expect(inboxListQuerySchema.safeParse({ kind: 'SPAM' }).success).toBe(false);
    expect(inboxListQuerySchema.safeParse({ status: 'DONE' }).success).toBe(false);
  });
});

describe('addInboxNoteSchema', () => {
  it('trims and needs some text', () => {
    expect(addInboxNoteSchema.parse({ body: '  Called back. ' })).toEqual({ body: 'Called back.' });
    expect(addInboxNoteSchema.safeParse({ body: '   ' }).success).toBe(false);
    expect(addInboxNoteSchema.safeParse({ body: 'x'.repeat(1001) }).success).toBe(false);
  });
});

describe('inboxPreview', () => {
  it('puts the text on one line and shortens it', () => {
    expect(inboxPreview('\n  Hello   team,\nsecond line')).toBe('Hello team, second line');
    const long = inboxPreview('a'.repeat(300));
    expect(long).toHaveLength(140);
    expect(long.endsWith('…')).toBe(true);
  });
});
