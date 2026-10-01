import {font, type Colors} from '../../theme';

export const makePickerType = (color: Colors) => ({
  huge: {
    fontFamily: font.extraBold,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  big: {
    fontFamily: font.extraBold,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: color.ink,
  },
  label: {
    fontFamily: font.regular,
    fontSize: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  barcode: {
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  primaryBtn: {
    minHeight: 64,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  primaryTxt: {
    fontFamily: font.extraBold,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: color.white,
    textAlign: 'center' as const,
  },
  outlineBtn: {
    minHeight: 64,
    borderWidth: 2,
    borderColor: color.ink,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  outlineTxt: {
    fontFamily: font.extraBold,
    fontSize: 20,
    lineHeight: 24,
    color: color.ink,
    textAlign: 'center' as const,
  },
});
