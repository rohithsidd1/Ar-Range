jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/tmp',
  writeFile: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(() => Promise.resolve({action: 'shared'})),
}));

import {PDFDocument} from 'pdf-lib';

import {buildLabelSheetPdf, buildSingleLabelPdf, qrMatrix} from '../labels';

describe('labels', () => {
  test('qrMatrix is square and larger than 21 modules', () => {
    const matrix = qrMatrix('ARR-RACK:3f9c1a2e-7b4d-4c8e-9f0a-123456789abc');
    expect(matrix.length).toBeGreaterThan(21);
    matrix.forEach(row => {
      expect(row.length).toBe(matrix.length);
    });
  });

  test('single-label PDF bytes start with %PDF', async () => {
    const bytes = await buildSingleLabelPdf(
      {code: 'B-12', qrToken: 'test-token', zone: 'B'},
      'Godown 1',
    );
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('%PDF');
  });

  test('sheet PDF for 7 racks has 2 pages', async () => {
    const racks = Array.from({length: 7}, (_, i) => ({
      code: `A-0${i + 1}`,
      qrToken: `token-${i}`,
      zone: 'A',
    }));
    const bytes = await buildLabelSheetPdf(racks, 'Godown 1');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });

  test('0 racks throws', async () => {
    await expect(buildLabelSheetPdf([], 'Godown 1')).rejects.toThrow(
      'No racks to print',
    );
  });
});
