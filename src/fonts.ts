import * as Font from 'expo-font';
import { FontDisplay } from 'expo-font';
import { useEffect, useState } from 'react';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_400Regular_Italic,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  PlusJakartaSans_800ExtraBold_Italic,
} from '@expo-google-fonts/plus-jakarta-sans';
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';

// Swap these imports and family names here if the visual direction changes later.
export const FONT_FAMILIES = {
  display: 'PlusJakartaSans_800ExtraBold',
  displayItalic: 'PlusJakartaSans_800ExtraBold_Italic',
  body: 'PlusJakartaSans_400Regular',
  bodyItalic: 'PlusJakartaSans_400Regular_Italic',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
  bodyExtraBold: 'PlusJakartaSans_800ExtraBold',
  light: 'PlusJakartaSans_400Regular',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const useAppFonts = (): [boolean] => {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let mounted = true;
    void Font.loadAsync({
      // display and bodyExtraBold share the ExtraBold face, so it is loaded once.
      [FONT_FAMILIES.bodyExtraBold]: { uri: PlusJakartaSans_800ExtraBold, display: FontDisplay.SWAP },
      [FONT_FAMILIES.displayItalic]: { uri: PlusJakartaSans_800ExtraBold_Italic, display: FontDisplay.SWAP },
      [FONT_FAMILIES.body]: { uri: PlusJakartaSans_400Regular, display: FontDisplay.SWAP },
      [FONT_FAMILIES.bodyItalic]: { uri: PlusJakartaSans_400Regular_Italic, display: FontDisplay.SWAP },
      [FONT_FAMILIES.bodyMedium]: { uri: PlusJakartaSans_500Medium, display: FontDisplay.SWAP },
      [FONT_FAMILIES.bodySemiBold]: { uri: PlusJakartaSans_600SemiBold, display: FontDisplay.SWAP },
      [FONT_FAMILIES.bodyBold]: { uri: PlusJakartaSans_700Bold, display: FontDisplay.SWAP },
      [FONT_FAMILIES.mono]: { uri: JetBrainsMono_400Regular, display: FontDisplay.SWAP },
      [FONT_FAMILIES.monoMedium]: { uri: JetBrainsMono_500Medium, display: FontDisplay.SWAP },
      [FONT_FAMILIES.monoBold]: { uri: JetBrainsMono_700Bold, display: FontDisplay.SWAP },
    }).then(() => { if (mounted) setLoaded(true); }).catch(() => { if (mounted) setLoaded(true); });
    return () => { mounted = false; };
  }, []);
  return [loaded];
};
