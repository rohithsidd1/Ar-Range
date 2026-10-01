import {createSheet, setAccountDisabledHandler, setRpcTimeoutForTest} from '../api';
import {supabase} from '../supabase';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));
jest.mock('../cloud', () => ({
  friendlyError: (e: any, fb: string) => e?.message || fb,
  mapCatalogRequest: jest.fn(),
  mapMovement: jest.fn((r: any) => r),
  mapNotification: jest.fn(),
  mapRack: jest.fn(),
  mapSheet: jest.fn((r: any) => r),
  mapSheetIssue: jest.fn(),
  mapSheetLine: jest.fn(),
  mapSku: jest.fn(),
}));
jest.mock('../supabase', () => ({
  supabase: {
    auth: {getSession: jest.fn(), signOut: jest.fn()},
    rpc: jest.fn(),
  },
}));

const mocked = supabase as unknown as {
  auth: {getSession: jest.Mock; signOut: jest.Mock};
  rpc: jest.Mock;
};

describe('api rpc()', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAccountDisabledHandler(null);
    setRpcTimeoutForTest(15000);
  });
  it('times out a hanging rpc', async () => {
    setRpcTimeoutForTest(20);
    mocked.rpc.mockReturnValue(new Promise(() => {}));
    const res = await createSheet({type: 'in'});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('No internet. Try again.');
  });
  it('routes Not signed in through the auth handler', async () => {
    mocked.rpc.mockImplementation((name: string) => {
      if (name === 'current_profile') {
        return Promise.resolve({data: [{id: 'u1', active: false}], error: null});
      }
      return Promise.resolve({data: null, error: {message: 'Not signed in'}});
    });
    mocked.auth.getSession.mockResolvedValue({data: {session: {user: {id: 'u1'}}}});
    const flagged: string[] = [];
    setAccountDisabledHandler(() => flagged.push('disabled'));
    const res = await createSheet({type: 'in'});
    expect(res.ok).toBe(false);
    expect(flagged).toEqual(['disabled']);
    expect(mocked.auth.signOut).toHaveBeenCalled();
  });
});
