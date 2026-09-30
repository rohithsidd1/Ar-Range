import {isAlreadyDone} from '../idempotent';

describe('isAlreadyDone', () => {
  it('matches line already done/cancelled', () => {
    expect(isAlreadyDone('Line already done')).toBe(true);
    expect(isAlreadyDone('Line already cancelled')).toBe(true);
    expect(isAlreadyDone('line already done')).toBe(true);
  });

  it('matches already raised', () => {
    expect(isAlreadyDone('Already raised')).toBe(true);
  });

  it('matches nothing to receive', () => {
    expect(isAlreadyDone('Nothing to receive: sheet is completed')).toBe(true);
  });

  it('matches sheet is already completed/cancelled/picked', () => {
    expect(isAlreadyDone('Sheet is already completed')).toBe(true);
    expect(isAlreadyDone('Sheet is already cancelled')).toBe(true);
    expect(isAlreadyDone('Sheet is already picked')).toBe(true);
  });

  it('matches request already approved/rejected', () => {
    expect(isAlreadyDone('Request already approved')).toBe(true);
    expect(isAlreadyDone('Request already rejected')).toBe(true);
  });

  it('matches already assigned only when the name is the chosen picker', () => {
    expect(isAlreadyDone('Already assigned to Picker One', 'Picker One')).toBe(true);
    expect(isAlreadyDone('Already assigned to Picker One', 'Picker Two')).toBe(false);
    expect(isAlreadyDone('Already assigned to Picker One')).toBe(false);
  });

  it('does not match unrelated errors', () => {
    expect(isAlreadyDone('Unknown sheet')).toBe(false);
    expect(isAlreadyDone('Only 5 available on B-12')).toBe(false);
    expect(isAlreadyDone('')).toBe(false);
    expect(isAlreadyDone(null)).toBe(false);
    expect(isAlreadyDone(undefined)).toBe(false);
  });
});
