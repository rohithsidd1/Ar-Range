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

/**
 * SHARE — the OS sheet, on both platforms, with a filename that is safe.
 *
 * `react-native-share` opens the platform's own share sheet (`UIActivityView`
 * on iOS, the `ACTION_SEND` chooser on Android) for a `file://` URL, so there
 * is no platform branch here and none is needed: what has to be right is the
 * MIME type, which tells the receiving app what it is, and the filename,
 * which goes into a cache path and into the title the chooser shows. A rack
 * code is user-entered, so `/`, spaces and `..` are all reachable — hence
 * `sanitizeFilename` on every name that reaches the disk.
 */
describe('sharing a label PDF', () => {
  // `labels.ts` imports the module's default, which babel's interop reads off
  // the CJS mock, so the spy is the module object itself.
  const share = () => require('react-native-share');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('opens the share sheet with a PDF mime type and the written filename', async () => {
    const {generateAndShareSingleLabel} = require('../labels');
    await generateAndShareSingleLabel(
      {code: 'B-12', qrToken: 'test-token', zone: 'B'},
      'Godown 1',
    );
    const arg = share().open.mock.calls[0][0];
    expect(arg.type).toBe('application/pdf');
    expect(arg.url).toBe('file:///tmp/rack-label-B-12.pdf');
    expect(arg.filename).toBe('rack-label-B-12.pdf');
    // A dismissed chooser is not an error: the screen has nothing to say about
    // a user who closes the sheet.
    expect(arg.failOnCancel).toBe(false);
  });

  test('sanitises a rack code that would escape the cache directory', async () => {
    const {generateAndShareSingleLabel, sanitizeFilename} = require('../labels');
    expect(sanitizeFilename('A/../B 12')).toBe('A_.._B_12');
    await generateAndShareSingleLabel(
      {code: 'A/12 B', qrToken: 'test-token'},
      'Godown 1',
    );
    const arg = share().open.mock.calls[0][0];
    expect(arg.filename).toBe('rack-label-A_12_B.pdf');
    // No slash can survive into the path, so the file stays inside the cache.
    expect(arg.url.split('/').pop()).toBe('rack-label-A_12_B.pdf');
  });

  test('reports a cancelled sheet as cancelled, not as a failure', async () => {
    share().open.mockResolvedValueOnce({dismissedAction: 'dismissed'});
    const {sharePdf} = require('../labels');
    await expect(sharePdf('/tmp/x.pdf', 'Rack label')).resolves.toBe(
      'cancelled',
    );
  });

  test('raises a real error when the sheet cannot open', async () => {
    share().open.mockRejectedValueOnce(new Error('no activity'));
    const {sharePdf} = require('../labels');
    await expect(sharePdf('/tmp/x.pdf', 'Rack label')).rejects.toThrow(
      'Could not share',
    );
  });
});
