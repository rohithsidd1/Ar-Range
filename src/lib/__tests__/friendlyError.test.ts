import {friendlyError} from '../cloud';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));
jest.mock('../supabase', () => ({
  supabase: {auth: {}, from: jest.fn(), rpc: jest.fn()},
}));
jest.mock('../../media/storage', () => ({
  publicUrl: jest.fn(),
}));

describe('friendlyError', () => {
  it('maps network failures', () => {
    expect(friendlyError({message: 'Network request failed'}, 'Fallback')).toBe(
      'No internet. Try again.',
    );
    expect(friendlyError({message: 'failed to fetch data'}, 'Fallback')).toBe(
      'No internet. Try again.',
    );
  });
  it('maps timeouts', () => {
    expect(friendlyError({message: 'Network timeout.'}, 'Fallback')).toBe(
      'No internet. Try again.',
    );
  });
  it('maps 23505 barcode duplicates', () => {
    expect(
      friendlyError(
        {code: '23505', message: 'duplicate key value violates "skus_barcode_key" (barcode)=(x)'},
        'Fallback',
      ),
    ).toBe('That barcode already exists.');
  });
  it('maps 23505 sku_code duplicates', () => {
    expect(
      friendlyError({code: '23505', message: 'duplicate key (sku_code)=(X)'}, 'Fallback'),
    ).toBe('That SKU code already exists.');
  });
  it('maps 23505 rack duplicates', () => {
    expect(
      friendlyError({code: '23505', message: 'duplicate key (racks_code_key) (code)=(B-1)'}, 'Fallback'),
    ).toBe('That rack code already exists.');
  });
  it('maps 23505 email duplicates', () => {
    expect(
      friendlyError({code: '23505', message: 'duplicate key (email)=(a@b.c)'}, 'Fallback'),
    ).toBe('That email already exists.');
  });
  it('strips P0001 prefix', () => {
    expect(
      friendlyError({message: 'P0001: Only 3 available on B-12'}, 'Fallback'),
    ).toBe('Only 3 available on B-12');
  });
  it('passes plain messages through', () => {
    expect(friendlyError({message: 'Only 3 available on B-12'}, 'Fallback')).toBe(
      'Only 3 available on B-12',
    );
  });
  it('falls back when empty', () => {
    expect(friendlyError(null, 'Fallback')).toBe('Fallback');
    expect(friendlyError({message: ''}, 'Fallback')).toBe('Fallback');
  });
});
