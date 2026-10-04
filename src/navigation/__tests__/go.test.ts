import {planGo} from '../go';

describe('planGo', () => {
  it('nests a staff screen under the tab that owns it', () => {
    expect(planGo('CreateSku', {barcode: 'x'})).toEqual({
      kind: 'nested',
      tab: 'StockTab',
      screen: 'CreateSku',
      params: {barcode: 'x'},
    });
  });

  it('nests a shared screen under its owning tab', () => {
    expect(planGo('SheetDetail', {id: 'sh1'})).toEqual({
      kind: 'nested',
      tab: 'HomeTab',
      screen: 'SheetDetail',
      params: {id: 'sh1'},
    });
  });

  it('omits params when the caller passed none', () => {
    expect(planGo('Users')).toEqual({kind: 'nested', tab: 'MoreTab', screen: 'Users'});
  });

  it('nests StockIn under the Home tab with its params intact', () => {
    expect(planGo('StockIn', {})).toEqual({
      kind: 'nested',
      tab: 'HomeTab',
      screen: 'StockIn',
      params: {},
    });
  });

  it('resolves the Find alias to the Stock root with the find tab', () => {
    expect(planGo('Find', {q: 'soap'})).toEqual({
      kind: 'nested',
      tab: 'StockTab',
      screen: 'Stock',
      params: {q: 'soap', tab: 'find'},
    });
  });

  it('resolves Racks/Catalog/History aliases to the Stock root', () => {
    for (const [alias, tab] of [
      ['Racks', 'racks'],
      ['Catalog', 'catalog'],
      ['History', 'history'],
    ] as const) {
      expect(planGo(alias)).toEqual({
        kind: 'nested',
        tab: 'StockTab',
        screen: 'Stock',
        params: {tab},
      });
    }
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
