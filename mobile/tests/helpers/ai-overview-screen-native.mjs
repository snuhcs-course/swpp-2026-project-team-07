import React from 'react';
export const View='view',Pressable='pressable',Txt='text';
export const ScrollView=React.forwardRef(function ScrollView(props,ref){React.useImperativeHandle(ref,()=>({scrollTo:options=>runtime.scrolls.push(options)}));return React.createElement('scroll',props,props.children);});
export const StyleSheet={create:x=>x,absoluteFill:{}};
export const Enter=({children,kind,duration})=>React.createElement('enter',{kind,duration},children),PanView='pan',Glyph='glyph',UIIcon='icon',MiniSlide='mini-slide',ScoreRing='score-ring',PageSurface='page-surface',Pill='pill',IconRow='icon-row',Dialog='dialog';
export const runtime={model:null,feedback:null,nav:null,routes:[],audio:new Map(),plays:[],stops:0,players:[],scrolls:[],frameHeight:844,frameCompact:false};
const readyAccess={state:'ready'};
export const demoAccess={subscribe:()=>()=>{},getSnapshot:()=>runtime.serverAccess??readyAccess};
export const onlineAllowed=()=>runtime.onlineAllowed??true,subscribePrivacy=()=>()=>{};
// OpenAI Codex #44: expose background cancellation and exact queued-seek intent.
const appListeners=new Set();
export const AppState={currentState:'active',addEventListener(_event,listener){appListeners.add(listener);return {remove(){appListeners.delete(listener);}};},emit(state){this.currentState=state;for(const listener of appListeners)listener(state);}};
export function useDeckModel(){return runtime.model;}
// Claude (Anthropic), 2026-12-05: like the real hooks, return the same object while nothing changed, so a screen that
// snapshots these values in an effect does not re-render forever.
export function useRunFeedbackStatus(_model,active){runtime.feedbackActive=active;const source=runtime.feedback;const kept=React.useMemo(()=>({...source,active}),[source,active]);return runtime.freshHooks?{...source,active}:kept;}
// Claude Code, prompted by Seoyeon (2026-11-15): screens read scores through useRunScores; these
// screen tests keep exercising the v2 path unless a test supplies runtime.v3.
export function useRunScores(model,active,slide){runtime.scoreActive=active;runtime.scoreRenders=(runtime.scoreRenders??0)+1;
 // Claude (Anthropic), 2026-12-05: with freshHooks the stubs return a new (equal) object on every render, as the real hooks do.
 if(runtime.freshHooks&&runtime.scoreRenders>200)throw new Error('the page re-renders without end');
 const v2=useRunPresentationScores(model,active,slide);const v3=runtime.v3;const make=()=>v3?{kind:'v3',scores:{items:v3.items,overall:v3.overall},v3,v2}:{kind:'v2',scores:v2,v3:null,v2};const kept=React.useMemo(make,[v3,v2]);return runtime.freshHooks?make():kept;}
export function useRunPresentationScores(model,active,slide){runtime.scoreSelections??=[];runtime.scoreSelections.push(slide);const scores=runtime.scores,n=model?.n;const fallback=React.useMemo(()=>{const empty={score:null,level:null,status:'Not graded',state:null,result:null,target:null};return {items:Array.from({length:n??0},(_,slide)=>({...empty,slide})),overall:empty,target:null,controller:{state:null,busy:false,notice:'',ask:false,refresh:async()=>{},generate:async()=>{},confirm:()=>{},cancel:()=>{}},notice:'',refresh:async()=>{}};},[n]);return scores??fallback;}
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
// Claude (Anthropic), 2026-12-05: the shell's upward pull of Audience Q&A, recorded; letting go opens it past the lab's rule.
let pulling=false;
const pull={start:(patch,at)=>{(runtime.pulls??=[]).push(['start',patch,at]);if(runtime.pullBusy)return false;pulling=true;return true;},move:dy=>{(runtime.pulls??=[]).push(['move',dy]);},
 release:(dy,vy)=>{pulling=false;(runtime.pulls??=[]).push(['release',dy,vy]);const p=Math.max(0,-dy/(runtime.frameHeight*0.8));return p>0.28||-vy/(runtime.frameHeight*0.8)>1.1;},
 active:()=>pulling,busy:()=>!!runtime.pullBusy,settle:()=>{pulling=false;}};
export const shellPull=pull;
export const useShell=()=>({nav:runtime.nav,go:(...args)=>runtime.routes.push(args),pull,...React.useContext(TestShell)}),useBack=(_active,callback)=>{runtime.back=callback;},useNow=()=>Date.now(),useFrame=()=>({top:0,left:0,s:1,height:runtime.frameHeight,compact:runtime.frameCompact});
export const audioOf=id=>runtime.audio.get(id)??null,useWorkers=()=>new Map();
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
export const useAnimatedReaction=(read,react)=>react(read());
export const FadeIn={duration:ms=>({duration:ms})};
export const createThemedStyles=x=>x;
export const useTheme=()=>({mode:runtime.theme??'dark',c:runtime.palettes?.[runtime.theme??'dark']??{text:'#fff',body:'#ddd',secondary:'#aaa',tertiary:'#888',good:'#0a0',warn:'#fa0',bad:'#f44',info:'#88f',strong:'#fff'}});
export const Defs='defs',LinearGradient='gradient',Path='path',Rect='rect',Stop='stop',Circle='circle';
export function HintRow({hints}){return React.createElement('hints',null,hints.filter(h=>!h.hidden).map(h=>h.onPress?React.createElement('pressable',{key:h.text,accessibilityRole:'button',accessibilityLabel:h.text,onPress:h.onPress},React.createElement('text',null,h.text)):h.text));}
const Animated=Object.assign(({children})=>React.createElement('svg',null,children),{View:'animated'});export default Animated;

export const RecordButton='record-button',Chip='chip',Pop='pop';
export function transcriptsFor(){return {transcripts:new Map(),stages:new Map()};}
export function resolveCompare(_id,which){runtime.choices??=[];runtime.choices.push(which);const c=runtime.model.state.compare;runtime.model.state.run=which==='new'?c.next:c.prev;runtime.model.state.compare=null;return runtime.model.state.run;}
// Claude (Anthropic), 2026-12-03: stand-ins for the G2 surfaces and motion helpers.
export const SmoothSurface='smooth-surface',SmoothPressable='pressable',SmoothView='view',PagerDot='pager-dot',TypingDots='typing-dots',ChipFill='chip-fill';
export const RollingNumber=({value})=>React.createElement('text',null,String(value));
// Claude (Anthropic), 2026-12-04: stand-ins for the reveal, skeleton and hint nudge motions.
export const POP_EASE=v=>v,SkeletonLines='skeleton-lines',NudgeIcon=({children})=>children,Reveal=({children})=>children;
