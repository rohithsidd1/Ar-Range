import {planGo} from '../go';

describe('planGo', () => {
  it('nests a staff screen under the tab that owns it', () => {
    expect(planGo('CreateSku', {barcode: 'x'})).toEqual({
      kind: 'nested',
      tab: 'Stock',
      screen: 'CreateSku',
      params: {barcode: 'x'},
    });
  });

  it('nests a shared screen under its owning tab', () => {
    expect(planGo('SheetDetail', {id: 'sh1'})).toEqual({
      kind: 'nested',
      tab: 'Home',
      screen: 'SheetDetail',
      params: {id: 'sh1'},
    });
  });

  it('omits params when the caller passed none', () => {
    expect(planGo('Users')).toEqual({kind: 'nested', tab: 'More', screen: 'Users'});
  });

  it('navigates a picker screen directly, since it has no tab', () => {
    expect(planGo('PickerLine', {lineId: 'l1'})).toEqual({
      kind: 'direct',
      name: 'PickerLine',
      params: {lineId: 'l1'},
    });
  });

  it('omits params on a direct navigation too', () => {
    expect(planGo('PickerHome')).toEqual({kind: 'direct', name: 'PickerHome'});
  });

  it('never produces an undefined params key', () => {
    // A navigator can treat `{params: undefined}` and a missing `params`
    // differently, so the shape has to be exact.
    for (const screen of ['Users', 'PickerHome']) {
      expect('params' in planGo(screen)).toBe(false);
    }
  });

  it('resolves every registered staff screen to a known tab', () => {
    for (const screen of ['Home', 'Sheets', 'Inbox', 'Stock', 'More']) {
      expect(planGo(screen).kind).toBe('nested');
    }
  });
});
