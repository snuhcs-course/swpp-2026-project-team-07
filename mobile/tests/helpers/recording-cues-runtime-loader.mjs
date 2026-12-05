// Native/model boundaries for real Rehearse, cue hook/cache/client and panel tests.
import { resolve as storageResolve } from './storage-native-loader.mjs';
import { resolve as domainResolve } from './domain-loader.mjs';
export { load } from './domain-loader.mjs';
const native = new URL('./recording-cues-runtime-native.mjs', import.meta.url).href;
export function resolve(specifier, context, nextResolve) {
  if (specifier === './serverDeck' && context.parentURL?.endsWith('/useSlideProfiles.ts'))
    return { url: new URL('./cue-server-deck.mjs', import.meta.url).href, shortCircuit: true };
  if (specifier.endsWith('/modules/outloud-recorder') || specifier.endsWith('/recording/incremental') || specifier.endsWith('/recording/LiveFeedbackPanel'))
    return { url: new URL('./recording-screen-incremental.mjs', import.meta.url).href, shortCircuit: true };
  if (specifier === 'expo-router') return {url:new URL('./recording-screen-ui.mjs',import.meta.url).href,shortCircuit:true};
  if (['react-native', 'react-native-reanimated', 'react-native-svg', 'expo-haptics', 'expo-screen-orientation', 'expo-status-bar', 'react-native-safe-area-context'].includes(specifier) ||
      /\/(frame|icons|PanView|SlideCard|ui|squircle|motion)$/.test(specifier) || specifier === './shared' ||
      /\/(CaptureEngine|takes|useSegmentPlayer|importer|useDeckModel)$/.test(specifier) ||
      specifier.endsWith('/rehearsal/analysis') || specifier.endsWith('/recording/storage') || specifier.endsWith('/presentations/store') || specifier === './TakePlayback') {
    return { url: native, shortCircuit: true };
  }
  return domainResolve(specifier, context, (value, parent) => storageResolve(value, parent, nextResolve));
}
