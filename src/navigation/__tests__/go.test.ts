import {planGo} from '../go';

describe('planGo', () => {
  it('navigates a root screen by name, with no nesting', () => {
    expect(planGo('CreateSku', {barcode: 'x'})).toEqual({
      kind: 'direct',
      name: 'CreateSku',
      params: {barcode: 'x'},
    });
  });

  it('navigates a former shared screen by name — one stack, no owner', () => {
    expect(planGo('SheetDetail', {id: 'sh1'})).toEqual({
      kind: 'direct',
      name: 'SheetDetail',
      params: {id: 'sh1'},
    });
  });

  it('omits params when the caller passed none', () => {
    expect(planGo('Users')).toEqual({kind: 'direct', name: 'Users'});
  });

  it('navigates StockIn by name with its params intact', () => {
    expect(planGo('StockIn', {})).toEqual({
      kind: 'direct',
      name: 'StockIn',
      params: {},
    });
  });

  it('switches to the Sheets tab for the Sheets root', () => {
    expect(planGo('Sheets')).toEqual({kind: 'tab', tab: 'SheetsTab'});
  });

  it('switches tabs carrying the tab params', () => {
    expect(planGo('Sheets', {filter: 'in'})).toEqual({
      kind: 'tab',
      tab: 'SheetsTab',
      params: {filter: 'in'},
    });
  });

  it('resolves the Find alias to the Stock tab with the find sub-tab', () => {
    expect(planGo('Find', {q: 'soap'})).toEqual({
      kind: 'tab',
      tab: 'StockTab',
      params: {q: 'soap', tab: 'find'},
    });
  });

  it('resolves Racks/Catalog/History aliases to the Stock tab', () => {
    for (const [alias, tab] of [
      ['Racks', 'racks'],
      ['Catalog', 'catalog'],
      ['History', 'history'],
    ] as const) {
      expect(planGo(alias)).toEqual({
        kind: 'tab',
        tab: 'StockTab',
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
    for (const screen of ['Users', 'PickerHome', 'Sheets']) {
      expect('params' in planGo(screen)).toBe(false);
    }
  });

  it('resolves every tab root to its tab', () => {
    for (const [screen, tab] of [
      ['Home', 'HomeTab'],
      ['Sheets', 'SheetsTab'],
      ['Inbox', 'InboxTab'],
      ['Stock', 'StockTab'],
      ['More', 'MoreTab'],
    ] as const) {
      expect(planGo(screen)).toEqual({kind: 'tab', tab});
    }
  });
});
