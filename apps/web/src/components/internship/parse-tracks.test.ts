import { parseTracks } from './parse-tracks';

describe('parseTracks', () => {
  it('splits "Name: text." sentences into tracks', () => {
    expect(
      parseTracks(
        'Academic track: fulfil your attachment with weekly logs. Professional track: move into paid client work.',
      ),
    ).toEqual([
      { title: 'Academic track', text: 'Fulfil your attachment with weekly logs.' },
      { title: 'Professional track', text: 'Move into paid client work.' },
    ]);
  });

  it('returns null for plain text', () => {
    expect(parseTracks('We offer academic and professional tracks.')).toBeNull();
    expect(parseTracks('Note: only one track this year.')).toBeNull();
  });
});
