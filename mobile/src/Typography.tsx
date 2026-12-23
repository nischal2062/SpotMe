import React, { forwardRef } from 'react';
import { Text as NativeText, TextInput as NativeInput, TextProps, TextInputProps } from 'react-native';

// Preserve native accessibility and font scaling; apply only our font family.
export const Text = forwardRef<React.ElementRef<typeof NativeText>, TextProps>((props, ref) =>
  <NativeText {...props} ref={ref} style={[{ fontFamily: 'Manrope' }, props.style]} />);
Text.displayName = 'SpotMeText';
export const TextInput = forwardRef<React.ElementRef<typeof NativeInput>, TextInputProps>((props, ref) =>
  <NativeInput {...props} ref={ref} style={[{ fontFamily: 'Manrope' }, props.style]} />);
TextInput.displayName = 'SpotMeInput';

export const FONT_FAMILY = [{
  fontFamily: 'Manrope',
  fontDefinitions: [
    { path: require('../assets/fonts/Manrope_400Regular.ttf'), weight: 400 },
    { path: require('../assets/fonts/Manrope_500Medium.ttf'), weight: 500 },
    { path: require('../assets/fonts/Manrope_600SemiBold.ttf'), weight: 600 },
    { path: require('../assets/fonts/Manrope_700Bold.ttf'), weight: 700 },
    { path: require('../assets/fonts/Manrope_800ExtraBold.ttf'), weight: 800 },
  ],
}];
