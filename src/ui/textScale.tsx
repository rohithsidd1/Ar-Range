import React, {createContext, useContext} from 'react';

/**
 * A forced text scale for a subtree.
 *
 * `maxFontScale` is 1.3 and the design proves that is the ceiling, but no
 * single `<T>` can carry that to the components around it: `Tile`, `Stat`,
 * `RackTag` and the rest all render their own `<T>` internally, so the scale
 * has to arrive through context if a whole specimen is to be reviewed at 1.3.
 *
 * Only the Gallery's `130 %` section uses it, and only to render the ten
 * components whose wrap budget the `360 × 800 at 130 % text` board actually
 * exercises. It changes `maxFontSizeMultiplier` and nothing else — no padding,
 * no slot height, no gap — which is exactly what the frames show: at 130 % the
 * type grows and the boxes around it do not.
 *
 * A screen must never mount this. If it did, a user would be looking at a
 * layout the design was never reviewed at.
 */
const TextScaleContext = createContext<number | undefined>(undefined);

export const TextScale: React.FC<{value: number; children: React.ReactNode}> = ({
  value,
  children,
}) => <TextScaleContext.Provider value={value}>{children}</TextScaleContext.Provider>;

/** The forced scale for this subtree, or undefined when the OS owns it. */
export const useTextScale = (): number | undefined => useContext(TextScaleContext);
