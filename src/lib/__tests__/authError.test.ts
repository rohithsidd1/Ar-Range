import {handleAuthError, setAccountDisabledHandler} from '../api';
import {supabase} from '../supabase';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));
jest.mock('../cloud', () => ({
  friendlyError: (e: any, fb: string) => e?.message || fb,
  mapCatalogRequest: jest.fn(),
  mapNotification: jest.fn(),
  mapRack: jest.fn(),
  mapSheet: jest.fn(),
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

describe('handleAuthError disabled account', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAccountDisabledHandler(null);
  });
  it('flags disabled when profile is inactive', async () => {
    const flagged: string[] = [];
    setAccountDisabledHandler(() => flagged.push('disabled'));
    mocked.auth.getSession.mockResolvedValue({data: {session: {user: {id: 'u1'}}}});
    mocked.rpc.mockResolvedValue({data: [{id: 'u1', active: false}], error: null});
    await handleAuthError('Not signed in');
    expect(flagged).toEqual(['disabled']);
    expect(mocked.auth.signOut).toHaveBeenCalled();
  });
  it('flags disabled when profile row is null', async () => {
    const flagged: string[] = [];
    setAccountDisabledHandler(() => flagged.push('disabled'));
    mocked.auth.getSession.mockResolvedValue({data: {session: {user: {id: 'u1'}}}});
    mocked.rpc.mockResolvedValue({data: null, error: null});
    await handleAuthError('Not signed in');
    expect(flagged).toEqual(['disabled']);
  });
  it('signs out without flag when no session', async () => {
    const flagged: string[] = [];
    setAccountDisabledHandler(() => flagged.push('disabled'));
    mocked.auth.getSession.mockResolvedValue({data: {session: null}});
    await handleAuthError('Not signed in');
    expect(flagged).toEqual([]);
    expect(mocked.auth.signOut).toHaveBeenCalled();
  });
  it('ignores non-auth errors', async () => {
    await handleAuthError('Only 3 available on B-12');
    expect(mocked.auth.getSession).not.toHaveBeenCalled();
  });
});
