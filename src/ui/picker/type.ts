import type {Colors} from '../../theme';

/**
 * @deprecated — Step 5 renders picker type through `<T scale="picker">`
 * and the token scales. Kept so older imports keep compiling; returns no
 * styles. New code uses `T`, `PrimaryButton picker`, `Card scale="picker"`.
 */
export const makePickerType = (_color: Colors) => ({});
