import React from 'react';
export const View='view',Pressable='pressable',Txt='text';
export const ScrollView=React.forwardRef(function ScrollView(props,ref){React.useImperativeHandle(ref,()=>({scrollTo:options=>runtime.scrolls.push(options)}));return React.createElement('scroll',props,props.children);});
export const StyleSheet={create:x=>x,absoluteFill:{}};
export const Enter=({children,kind,duration,scaleIn})=>React.createElement('enter',{kind,duration,scaleIn},children),PanView='pan',Glyph='glyph',UIIcon='icon',MiniSlide='mini-slide',ScoreRing='score-ring',PageSurface='page-surface',Pill='pill',IconRow='icon-row',Dialog='dialog';
export const runtime={model:null,feedback:null,nav:null,routes:[],audio:new Map(),plays:[],stops:0,players:[],scrolls:[],frameHeight:844,frameCompact:false};
const readyAccess={state:'ready'};
export const demoAccess={subscribe:()=>()=>{},getSnapshot:()=>runtime.serverAccess??readyAccess};
export const onlineAllowed=()=>runtime.onlineAllowed??true,subscribePrivacy=()=>()=>{};
// OpenAI Codex #44: expose background cancellation and exact queued-seek intent.
const appListeners=new Set();
export const AppState={currentState:'active',addEventListener(_event,listener){appListeners.add(listener);return {remove(){appListeners.delete(listener);}};},emit(state){this.currentState=state;for(const listener of appListeners)listener(state);}};
export function useDeckModel(){return runtime.model;}
export function useRunFeedbackStatus(_model,active){runtime.feedbackActive=active;return {...runtime.feedback,active};}
// Claude Code, prompted by Seoyeon (2026-11-15): screens read scores through useRunScores; these
// screen tests keep exercising the v2 path unless a test supplies runtime.v3.
export function useRunScores(model,active,slide){runtime.scoreActive=active;const v2=useRunPresentationScores(model,active,slide);return runtime.v3?{kind:'v3',scores:{items:runtime.v3.items,overall:runtime.v3.overall},v3:runtime.v3,v2}:{kind:'v2',scores:v2,v3:null,v2};}
export function useRunPresentationScores(model,active,slide){runtime.scoreSelections??=[];runtime.scoreSelections.push(slide);if(runtime.scores)return runtime.scores;const empty={score:null,level:null,status:'Not graded',state:null,result:null,target:null};return {items:Array.from({length:model?.n??0},(_,slide)=>({...empty,slide})),overall:empty,target:null,controller:{state:null,busy:false,notice:'',ask:false,refresh:async()=>{},generate:async()=>{},confirm:()=>{},cancel:()=>{}},notice:'',refresh:async()=>{}};}
export const SlideReviewSummary='slide-feedback',TakePlayback='take-playback',TranscriptCorrections='inline-transcript',ReviewRecordingTools='recording-tools';
export const subscribePlaybackId=()=>()=>{};
export const useStore=select=>select({version:0});
export const API_URL='https://synthetic.invalid';
export const getSavedAttempt=()=>null,readReview=()=>runtime.review??null;
export const readRequirements=()=>runtime.requirements??{deckId:null,contextId:null,revision:0};
export const requirementsDirty=()=>!!runtime.requirementsDirty;
export function useSlideReview(...args){runtime.slideReviewCalls?.push(args);return runtime.slideReview??{state:null,busy:false,initial:null,notice:'',ask:false,refresh:async()=>{},generate:async()=>{},confirm(){},cancel(){}};}
export function useReviewAudio(_api,id){return {audio:{uri:runtime.audio.get(id)??null,busy:false,error:''},audioSpec:null,validators:null,download:async()=>{}};}
export const TestShell=React.createContext(null);
export const useShell=()=>({nav:runtime.nav,go:(...args)=>runtime.routes.push(args),...React.useContext(TestShell)}),useBack=(_active,callback)=>{runtime.back=callback;},useNow=()=>Date.now(),useFrame=()=>({top:0,left:0,s:1,height:runtime.frameHeight,compact:runtime.frameCompact});
export const audioOf=id=>runtime.audio.get(id)??null,useWorkers=()=>new Map(),retryWorker=id=>(runtime.retriedWorkers??=[]).push(id);
export function useSegmentPlayer(){const[,render]=React.useState(0);const[p]=React.useState(()=>{const x={playingKey:null,paused:false,error:null,progress:0,elapsedMs:0,positionMs:null,uri:null};
 x.stop=()=>{runtime.stops++;x.playingKey=null;x.positionMs=null;x.uri=null;};
 x.playSegments=async(key,segments)=>{runtime.plays.push({key,segments});if(x.playingKey===key)x.paused=!x.paused;else{x.playingKey=key;x.paused=false;x.uri=segments[0]?.uri;x.positionMs=segments[0]?.startMs;}render(n=>n+1);};
 x.seekSegments=async(key,segments,elapsedMs,paused)=>{runtime.plays.push({key,segments,elapsedMs,paused});Object.assign(x,{playingKey:key,elapsedMs,paused,uri:segments[0]?.uri,positionMs:segments[0]?.startMs});render(n=>n+1);};
 x.setPaused=paused=>{if(x.playingKey){x.paused=paused;render(n=>n+1);}};
 x.play=(key,segment)=>x.playSegments(key,[segment]);return x;});if(!runtime.players.includes(p))runtime.players.push(p);return p;}
export const Easing={bezier:()=>v=>v},runOnJS=f=>f,cancelAnimation=()=>{};
export const withTiming=(value,_config,complete)=>{
 if(complete&&runtime.timingCallbacks)runtime.timingCallbacks.push(complete);
 else complete?.(true);
 return value;
};
export const useSharedValue=value=>{const r=React.useRef({value,get(){return this.value},set(v){this.value=v}});return r.current;};
export const useAnimatedStyle=fn=>runtime.readAnimatedStyles?{...fn(),read:fn}:fn(),useAnimatedProps=()=>({}),useReducedMotion=()=>runtime.reducedMotion??true;
export const GestureDetector='gesture-detector',useNativeGesture=config=>config,usePanGesture=config=>config;
export const State={ACTIVE:4};
export const GestureStateManager={fail:tag=>runtime.failedGestures?.push(tag),activate:tag=>runtime.activatedGestures?.push(tag)};
export const useAnimatedScrollHandler=handler=>event=>handler(event.nativeEvent);
export const useAnimatedReaction=(read,react)=>react(read());
export const FadeIn={duration:ms=>({duration:ms})};
export const createThemedStyles=x=>x;
export const useTheme=()=>({mode:runtime.theme??'dark',c:runtime.palettes?.[runtime.theme??'dark']??{text:'#fff',body:'#ddd',secondary:'#aaa',tertiary:'#888',good:'#0a0',warn:'#fa0',bad:'#f44',info:'#88f',strong:'#fff'}});
export const Defs='defs',LinearGradient='gradient',Path='path',Rect='rect',Stop='stop',Circle='circle';
export function HintRow({hints}){return React.createElement('hints',null,hints.filter(h=>!h.hidden).map(h=>h.onPress?React.createElement('pressable',{key:h.text,accessibilityRole:'button',accessibilityLabel:h.text,onPress:h.onPress},React.createElement('text',null,h.text)):h.text));}
const Animated=Object.assign(({children})=>React.createElement('svg',null,children),{View:'animated',ScrollView,createAnimatedComponent:component=>component});export default Animated;

export const RecordButton='record-button',Chip='chip',Pop='pop';
export function transcriptsFor(){return {transcripts:new Map(),stages:new Map()};}
export function resolveCompare(_id,which){runtime.choices??=[];runtime.choices.push(which);const c=runtime.model.state.compare;runtime.model.state.run=which==='new'?c.next:c.prev;runtime.model.state.compare=null;return runtime.model.state.run;}
export const FadeOut={duration:()=>undefined};
