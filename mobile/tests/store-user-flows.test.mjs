// Real Home, file import and CaptureEngine against deterministic Android UI and audio adapters.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, test } from 'node:test';
import * as fs from 'node:fs/promises';
import React from 'react';
import { act, create } from 'react-test-renderer';
import * as library from './helpers/library-screen-loader.mjs';
import * as recorder from './helpers/recording-screen-loader.mjs';
import { documentDirectory, root } from './helpers/pdf-node-storage.mjs';
import { network } from './helpers/upload-native.mjs';
import { AppState, pressBack } from './helpers/library-screen-native.mjs';

registerHooks(library);
const secureStore=new Map();globalThis.__storeFlowSecure=secureStore;
registerHooks({resolve:(specifier,context,next)=>specifier==='expo-secure-store'?{shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(`
  const m=globalThis.__storeFlowSecure;export const getItemAsync=async k=>m.get(k)??null;
  export const setItemAsync=async(k,v)=>{m.set(k,v)};export const deleteItemAsync=async k=>{m.delete(k)};`)}:next(specifier,context)});
const { STORE_API, STORE_PRIVACY_URL, storeRoute } = await import('../src/services/storeEndpoint.ts');
process.env.EXPO_PUBLIC_ACCESS_MODE='store';
process.env.EXPO_PUBLIC_API_URL=STORE_API;
delete process.env.EXPO_PUBLIC_REQUIRE_DEMO_CODE;
const { HomeScreen }=await import('../src/screens/HomeScreen.tsx');
const { HomeContext, TUTORIAL_SEEN }=await import('../src/screens/shared.ts');
const { storePrivacy }=await import('../src/services/storePrivacy.ts');
const { removeStored, writeStored }=await import('../src/services/storage.ts');
const consentKey='store-upload-consent:v1:'+STORE_API;
const { setAppLanguage }=await import('../src/design/language.ts');
const { storeWording }=await import('../src/design/storeWording.ts');
const { koreanText }=await import('../src/design/koreanText.ts');
const { analyzePdf }=await import('../src/features/presentations/importer.ts');
const { loadPresentations }=await import('../src/features/presentations/store.ts');
const { serverPdfUnconfirmed }=await import('../src/features/presentations/serverDeck.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
after(()=>fs.rm(root,{recursive:true,force:true}));

test('first Home requires upload consent after the tutorial, has no keep-on-device path, and lets consent be withdrawn',async()=>{
  removeStored(TUTORIAL_SEEN);
  const box=value=>({value,set(next){this.value=next;},get(){return this.value;}});
  const home=Object.fromEntries(['p','vy','gap','hold','uploadBlur','uploadReturn','analyzing','setup','press','picker'].map(k=>[k,box(0)]));
  const routes=[],links=[];
  globalThis.openPolicy=url=>links.push(url);
  let tree;
  const mount=()=>act(async()=>{tree=create(React.createElement(HomeContext.Provider,{value:{home,go:(...a)=>routes.push(a)}},
    React.createElement(HomeScreen,{mode:'home',uploadLook:null})));});
  const prompts=()=>tree.root.findAllByType('privacy-modal');
  const prompt=()=>tree.root.findByProps({testID:'store-privacy-dialog'});
  const title=()=>prompt().findByProps({accessibilityRole:'header'}).props.children;
  const disclosure=()=>prompt().findByType('scroll').findByType('text').props.children;
  const choice=label=>prompt().findAllByType('pressable').find(button=>button.findAllByType('text')[0]?.props.children===label);
  await mount();
  assert.ok(tree.root.findByProps({accessibilityRole:'button',accessibilityLabel:'Close tutorial'}));
  assert.equal(storePrivacy.read(),null);assert.equal(prompts().length,0);assert.equal(network.requests.length,0);
  await act(loadPresentations);
  await act(async()=>assert.equal(pressBack(),true));
  assert.equal(prompts().length,1,'arriving at Home presents the choice automatically');
  assert.equal(storePrivacy.read(),null);assert.equal(network.requests.length,0);assert.deepEqual(routes,[]);
  await act(async()=>{AppState.emit('background');AppState.emit('active');});
  assert.equal(prompts().length,1,'returning while the choice is open does not duplicate it');
  assert.equal(title(),'Allow uploads to use OutLoud');
  assert.equal(prompts()[0].findAllByType('pressable').filter(button=>button.props.accessibilityLabel==='Report a problem').length,1);
  for(const word of ['recordings','ElevenLabs','OpenRouter','30 days','provider','local recordings','free','touch and hold OutLoud','Withdraw upload consent'])assert.ok(disclosure().includes(word), word);
  assert.equal(prompt().findByType('scroll').findAllByType('pressable').length,0,'all choices stay outside the scrolling disclosure');
  assert.equal(choice('Keep on device'),undefined,'there is no way to continue without uploads');assert.ok(choice('Allow uploads'));
  assert.deepEqual(prompt().findAllByType('pressable').filter(b=>b.props.accessibilityRole==='button').map(b=>b.findByType('text').props.children),['Allow uploads']);
  assert.equal(choice('Privacy policy').props.accessibilityRole,'link');
  const diagnostics=prompt().findByProps({testID:'store-diagnostics-choice'});
  assert.equal(diagnostics.props.accessibilityRole,'checkbox');
  assert.equal(diagnostics.props.accessibilityState.checked,false,'beta diagnostics are optional and start unticked');
  await act(async()=>choice('Privacy policy').props.onPress());
  assert.deepEqual(links,[STORE_PRIVACY_URL]);assert.equal(storeRoute(STORE_PRIVACY_URL),null);
  assert.equal(storePrivacy.read(),null);
  const pendingPrompt=prompts()[0];
  await act(async()=>{AppState.emit('background');setAppLanguage('ko');});
  await act(async()=>AppState.emit('active'));
  assert.deepEqual(prompts(),[pendingPrompt],'returning from the policy preserves the same consent prompt');
  assert.equal(title(),'OutLoud를 사용하려면 업로드를 허용해 주세요');assert.match(disclosure(),/30일/);assert.match(disclosure(),/무료/);
  assert.equal(prompts()[0].findAllByType('pressable').filter(button=>button.props.accessibilityLabel==='문제 신고').length,1);
  assert.deepEqual(links,[STORE_PRIVACY_URL]);
  assert.equal(storePrivacy.read(),null,'switching language leaves the online coaching choice open');
  const add=()=>tree.root.findByProps({accessibilityRole:'adjustable'}).props.onAccessibilityAction({nativeEvent:{actionName:'add'}});
  await act(async()=>add());
  assert.deepEqual(routes,[],'nothing opens while consent is missing');assert.equal(prompts().length,1);
  await act(async()=>tree.unmount());
  writeStored(consentKey,'offline');
  assert.equal(storePrivacy.read(),null,'a legacy Keep on device choice counts as no consent');
  await act(async()=>setAppLanguage('en'));
  await mount();
  assert.equal(prompts().length,1,'an install that kept data on device is asked again');
  const uri=new URL('private.pdf',documentDirectory).href;
  await fs.writeFile(new URL(uri),'%PDF synthetic local slide fixture');
  const { demoNative }=await import('./helpers/bundled-demo-native.mjs');
  // Build 102: a deck over the store's 100-page limit is refused at import, before any page is rendered.
  const renders=demoNative.renders;demoNative.pageCount=200;
  await assert.rejects(analyzePdf({id:'long-deck',title:'Long',uri},()=>{},new AbortController().signal),/up to 100 pages/);
  assert.equal(demoNative.renders,renders,'no pages rendered for an over-limit deck');
  demoNative.pageCount=100;
  await analyzePdf({id:'max-deck',title:'Max',uri},()=>{},new AbortController().signal);
  demoNative.pageCount=7;
  const deck=await analyzePdf({id:'private-deck',title:'Private slides',uri},()=>{},new AbortController().signal);
  assert.equal(deck.pages.length,7);assert.equal(deck.text,'pending');assert.equal(serverPdfUnconfirmed(deck.id),false);
  assert.equal(network.requests.length,0,'without consent nothing is uploaded');assert.ok((await fs.stat(new URL(deck.pages[0].uri))).size);
  await act(async()=>choice('Allow uploads').props.onPress());
  assert.equal(storePrivacy.read(),'enabled');assert.equal(prompts().length,0);
  await act(async()=>add());
  assert.equal(routes.at(-1)[0],'upload');
  await act(async()=>tree.unmount());
  await mount();
  assert.equal(prompts().length,0,'allowing uploads is remembered on a fresh Home mount');
  const withdrawButton=()=>tree.root.findAllByType('pressable').find(button=>
    button.findAllByType('text').some(text=>text.props.children==='Withdraw upload consent'));
  const openCredits=()=>tree.root.findByProps({accessibilityRole:'button',accessibilityLabel:'How OutLoud works'}).props.onLongPress();
  assert.equal(withdrawButton(),undefined,'withdrawal lives behind the long press');
  const tokenKey='outloud.installation.'+Array.from(STORE_API,ch=>ch.charCodeAt(0).toString(16)).join('');
  secureStore.set(tokenKey,'a'.repeat(43));storePrivacy.write('registered');
  const texts=()=>tree.root.findAllByType('text').map(text=>text.props.children);
  const settle=()=>act(async()=>{for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));});
  let deletion=500;network.requests.length=0;
  network.respond=(url,init)=>{assert.equal(url,STORE_API+'/installations/current/');assert.equal(init.method,'DELETE');return new Response(null,{status:deletion});};
  await act(async()=>openCredits());
  await act(async()=>withdrawButton().props.onPress());await settle();
  assert.equal(storePrivacy.read(),'registered','a failed deletion keeps consent');
  assert.ok(texts().includes('Could not delete your online data. Check your connection and try again.'),'a failed deletion is reported');
  assert.equal(secureStore.get(tokenKey),'a'.repeat(43));assert.equal(prompts().length,0);
  deletion=204;
  await act(async()=>withdrawButton().props.onPress());await settle();
  assert.equal(network.requests.length,2);assert.equal(new Headers(network.requests[1].headers).get('Authorization'),'Bearer '+'a'.repeat(43));
  assert.equal(storePrivacy.read(),null);assert.equal(secureStore.has(tokenKey),false);
  assert.equal(prompts().length,1,'withdrawing deletes server data and returns to the consent dialog');
  network.respond=null;network.requests.length=0;
  const before=routes.length;
  await act(async()=>add());
  assert.equal(routes.length,before,'nothing opens after withdrawal');
  await act(async()=>choice('Allow uploads').props.onPress());
  assert.equal(storePrivacy.read(),'enabled');
  await act(async()=>storePrivacy.write('expired'));
  await act(async()=>{AppState.emit('background');AppState.emit('active');});
  assert.match(disclosure(),/previous private workspace/);
  await act(async()=>choice('Privacy policy').props.onPress());
  assert.equal(storePrivacy.read(),'expired');assert.equal(routes.length,before);
  const allow=choice('Allow uploads').props.onPress;
  await act(async()=>{allow();allow();});
  assert.equal(storePrivacy.read(),'enabled');assert.equal(prompts().length,0);
  await act(async()=>add());
  assert.equal(routes.length,before+1);assert.equal(routes.at(-1)[0],'upload');
  storePrivacy.clear();
  const retry=storeWording('The previous provider request has an uncertain outcome. Retrying may incur another charge.');
  assert.match(retry,/OutLoud covers the cost/);assert.match(koreanText(retry),/OutLoud가 부담/);
  await act(async()=>tree.unmount());
});

test('expired online access still saves a recorder-clock take and local playback URI, without an upload or provider handoff',async()=>{
  const hook=registerHooks(recorder);
  const { CaptureEngine }=await import('../src/features/rehearsal/CaptureEngine.tsx');
  const { getSavedAttempt }=await import('../src/features/recording/storage.ts');
  const { readCapture }=await import('../src/features/recording/incrementalState.ts');
  const { captures,resetCaptureFixture }=await import('./helpers/recording-screen-audio.mjs');
  const deck={id:'offline-recording',title:'Local rehearsal',uri:'file:///slides.pdf',pageCount:2};
  const ref=React.createRef();let tree;
  try{
    storePrivacy.write('expired');resetCaptureFixture();
    globalThis.continuousCapture={start(){throw Error('Live uploading started without consent');}};
    await act(async()=>{tree=create(React.createElement(CaptureEngine,{ref,deck,preferIncremental:true,onMeter(){},onMustStop(){},onInterrupted(){}}));});
    assert.equal(await ref.current.checkLiveFeedback(), false, 'a countdown without online access skips the server capability check');
    // A capability result from before consent was withdrawn cannot enable live capture.
    await act(async()=>{await ref.current.start(()=>0, Promise.resolve(true));});
    const audio=captures.at(-1);audio.durationMillis=2000;await act(async()=>ref.current.slideChanged(1));
    audio.durationMillis=5000;let take;await act(async()=>{take=await ref.current.stop();});
    const saved=getSavedAttempt(take.attemptId);
    assert.equal(saved.state,'saved');assert.equal(saved.auto_process_api,undefined);assert.equal(readCapture(take.attemptId),null);
    assert.match(saved.recording.audio_uri,/^file:\/\//);assert.equal(saved.recording.duration_ms,5000);
    assert.deepEqual(saved.recording.slide_events,[{slide_index:0,at_ms:0},{slide_index:1,at_ms:2000}]);assert.equal(network.requests.length,0);
  }finally{if(tree)await act(async()=>tree.unmount());delete globalThis.continuousCapture;hook.deregister();}
});

test('public review shows saved words offline and only reports transcription when the take and consent support it', async () => {
  const hook = registerHooks(await import('./helpers/ai-overview-screen-loader.mjs'));
  let tree;
  try {
    const { OverviewScreen } = await import('../src/screens/OverviewScreen.tsx');
    const { ListenBackKaraokeScreen } = await import('../src/screens/ListenBackKaraokeScreen.tsx');
    const { runtime, HintRow } = await import('./helpers/ai-overview-screen-native.mjs');
    const audio = { attemptId: 'take', startMs: 0, endMs: 4000 };
    runtime.nav = { deckId: 'deck', sel: 0, from: 'full' };
    runtime.feedback = { aggregate: { findings: 0 } };
    runtime.model = {
      deck: { id: 'deck', title: 'Local talk', slides: [{ title: 'Local slide' }] }, n: 1,
      state: { run: { core: 'whole run', createdAt: new Date().toISOString(), parts: [{ attemptId: 'take', segments: [audio] }] } },
      total: 4, times: [4], targetSum: 60, stages: new Map([['take', 'local']]), pending: true, lines: [],
    };
    const screens = () => React.createElement(React.Fragment, null, React.createElement(OverviewScreen), React.createElement(ListenBackKaraokeScreen));
    const labels = () => tree.root.findAllByType('text').map(n => n.props.children);
    const listenRow = () => tree.root.findAllByType('pressable').find(n => n.findAllByType('text').some(t => t.props.children === 'Listen back'));
    const textHint = () => tree.root.findAllByType(HintRow).flatMap(n => n.props.hints).find(h => h.text === 'Tap a word');
    const setStage = async stage => {
      runtime.model.stages = new Map([['take', stage]]);
      await act(async () => tree.update(screens()));
    };
    storePrivacy.clear();
    await act(async () => { tree = create(screens()); });
    assert.deepEqual(listenRow().findAllByType('text').map(n => n.props.children), ['Listen back', '0:04']);
    assert.ok(labels().includes('No transcript for this run'));
    assert.equal(textHint().hidden, true);
    await act(async () => storePrivacy.write('enabled'));
    assert.ok(labels().includes('No transcript for this run'), 'a local-only take has not been submitted');
    await setStage('awaiting');
    assert.ok(labels().includes('No transcript for this run'), 'an upload alone does not establish a public transcription job');
    await setStage('processing');
    assert.ok(labels().includes('Transcript is still processing.'));
    await act(async () => storePrivacy.write('expired'));
    assert.ok(labels().includes('No transcript for this run'), 'a stale job status cannot imply that online coaching is active');
    runtime.model.lines = [{ key: 'word', slide: 0, text: 'Saved words', audio,
      words: [{ text: 'Saved', start_ms: 0, end_ms: 300 }, { text: 'words', start_ms: 310, end_ms: 550 }] }];
    await act(async () => tree.update(screens()));
    assert.ok(labels().includes('0:04 with transcript'));
    assert.ok(tree.root.findByProps({ accessibilityLabel: 'Saved words' }));
    assert.equal(textHint().hidden, false);
  } finally { if (tree) await act(async () => tree.unmount()); hook.deregister(); }
});
