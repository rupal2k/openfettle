import { describe, it, expect } from 'vitest';
import { matchPlaces, localAnswer } from './match.js';

describe('matchPlaces', () => {
  it('finds the labs place for blood test results', () => {
    expect(matchPlaces('blood test results')[0]).toBe('labs');
  });
  it('finds self-checks for "how stressed am I"', () => {
    expect(matchPlaces('how stressed am I')).toContain('self-checks');
  });
  it('returns [] for nonsense', () => {
    expect(matchPlaces('asdfgh')).toEqual([]);
  });
  it('never returns more than 3 (or max)', () => {
    expect(matchPlaces('workout plan settings food sleep stats history').length).toBeLessThanOrEqual(3);
    expect(matchPlaces('workout plan settings food sleep stats history', undefined, 1).length).toBe(1);
  });
  it('is case and width insensitive', () => {
    expect(matchPlaces('BLOOD TEST')[0]).toBe('labs');
  });
});

describe('localAnswer', () => {
  it('routes crisis text to talk-to-someone', () => {
    expect(localAnswer('I want to kill myself')).toEqual({ reply: null, places: ['talk-to-someone'], crisis: true });
  });
  it('returns matches without crisis otherwise', () => {
    const a = localAnswer('blood test results');
    expect(a.crisis).toBe(false);
    expect(a.reply).toBeNull();
    expect(a.places[0]).toBe('labs');
  });
});
