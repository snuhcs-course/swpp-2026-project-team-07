import {installAnimationFrames} from './helpers/animation-frames.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {resolve,load} from './helpers/qa-screen-loader.mjs';registerHooks({resolve,load});
const React=await import('react');const {act,create}=await import('react-test-renderer');
const {QAScreen}=await import('../src/screens/QAScreen.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const nextFrame=installAnimationFrames();
const question=i=>({id:String(i).padStart(32,'a'),panelist:'Audience',role:'Student',slide_index:0,topic:'Topic',question:'Question '+i,follow_up:'Follow '+i});
function setup(count,state='completed'){
 globalThis.qaScreenRoutes=[];globalThis.qaScreenModel={transcribed:true,transcripts:new Map(),stages:new Map(),deck:{id:'screen-'+count,hue:'blue',pages:[],slides:[]},state:{run:{id:'run-'+count,parts:[]}}};
 globalThis.qaScreenValue={requirements:{audience:'General audience',requiredDurationSeconds:300},requirementsDirty:false,state:{state,stale:false,attempt_id:'take',requirements:{audience:'General audience'},result:state==='completed'?{job_id:count,stale:false,questions:Array.from({length:count},(_,i)=>question(i+1))}:null},notice:'',busy:false,generate:()=>{throw new Error('Navigation must not generate')},refresh:()=>{}};
 // The actual token name comes from the app constants.
}
const text=r=>JSON.stringify(r.toJSON());
test('one/two/three ready questions navigate and stop at actual last question',async()=>{
 for(const count of [1,2,3]){
  setup(count);let r;
  try{await act(async()=>{r=create(React.createElement(QAScreen));});
   for(let i=0;i<count;i++){
    assert.match(text(r),new RegExp('Question '+(i+1)+' of '+count));
    const pan=r.root.findByType('pan');
    await act(async()=>{pan.props.onMoveShould({nativeEvent:{pageY:200}},{dx:-100,dy:0});pan.props.onMove({}, {dx:-100,dy:0});pan.props.onRelease({}, {dx:-100,dy:0});});
    nextFrame();nextFrame();
   }
   assert.match(text(r),new RegExp('Question '+count+' of '+count));
   assert.match(text(r),/Last question/);
  }finally{if(r)await act(async()=>r.unmount());}
 }
});
test('pending Q&A does not advertise next navigation or recording',async()=>{
 setup(3,'submitted');let r;try{await act(async()=>{r=create(React.createElement(QAScreen));});
 assert.match(text(r),/being prepared/);assert.doesNotMatch(text(r),/"text":"Next"/);
 assert.equal(r.root.findAll(node=>node.type==='view'&&node.props.testID==='qa-loading-dots').length,1);
 assert.equal(r.root.findAllByType('record-button').length,0);
 assert.equal(r.root.findAllByType('ring').length,0);
 }finally{if(r)await act(async()=>r.unmount());}
});

test('pending to complete batch becomes navigable without leaving or regenerating',async()=>{
 setup(3,'submitted');let r;
 try{
  await act(async()=>{r=create(React.createElement(QAScreen));});
  const model=globalThis.qaScreenModel;setup(3);globalThis.qaScreenModel=model;
  await act(async()=>r.update(React.createElement(QAScreen)));
  assert.match(text(r),/Question 1 of 3/);
  assert.doesNotMatch(text(r),/qa-loading-dots/);
  for(let i=0;i<2;i++){
   await act(async()=>{const pan=r.root.findByType('pan');pan.props.onMoveShould({nativeEvent:{pageY:200}},{dx:-100,dy:0});pan.props.onMove({}, {dx:-100,dy:0});pan.props.onRelease({}, {dx:-100,dy:0});});
   nextFrame();nextFrame();
  }
  assert.match(text(r),/Question 3 of 3/);assert.match(text(r),/Last question/);
  await act(async()=>{const pan=r.root.findByType('pan');pan.props.onMoveShould({nativeEvent:{pageY:200}},{dx:100,dy:0});pan.props.onMove({}, {dx:100,dy:0});pan.props.onRelease({}, {dx:100,dy:0});});
  assert.match(text(r),/Question 2 of 3/);
 }finally{if(r)await act(async()=>r.unmount());}
});

const action=(r,label)=>r.root.findAllByType('pressable').find(n=>n.props.accessibilityLabel===label);
test('failed Q&A read keeps the saved audience visible without falsely requiring audience entry',async()=>{
 setup(0,'absent');globalThis.qaScreenValue.state=null;globalThis.qaScreenValue.requirements.audience='Synthetic saved audience';globalThis.qaScreenValue.notice='Q&A could not read the selected run.';let reads=0;globalThis.qaScreenValue.refresh=()=>{reads++;};let r;
 try{await act(async()=>{r=create(React.createElement(QAScreen));});assert.match(text(r),/Synthetic saved audience/);assert.doesNotMatch(text(r),/Audience not set|audience is missing/);assert.equal(!!action(r,'Edit presentation time and audience'),false);const refresh=action(r,'Refresh audience questions status');assert.ok(refresh);await act(async()=>refresh.props.onPress());assert.equal(reads,1);assert.equal(globalThis.qaScreenRoutes.length,0);}finally{if(r)await act(async()=>r.unmount());}
});
test('a transcribed rehearsal with a saved audience can explicitly request its first questions after a failed read',async()=>{
 setup(0,'absent');
 globalThis.qaScreenValue.state=null;
 globalThis.qaScreenValue.notice='Offline or unavailable. Saved Q&A is retained.';
 let generations=0,renderer;
 globalThis.qaScreenValue.generate=()=>{generations++;};
 try{
  await act(async()=>{renderer=create(React.createElement(QAScreen));});
  assert.equal(generations,0);
  const generate=action(renderer,'Generate questions');assert.ok(generate);
  await act(async()=>generate.props.onPress());assert.equal(generations,1);
 }finally{if(renderer)await act(async()=>renderer.unmount());}
});
test('a failed read opens this rehearsal’s saved question and answer without treating another rehearsal as current',async()=>{
 const {saveQaV2,readQaV2}=await import('../src/features/qa/store.ts');
 const {API_URL}=await import('../src/services/api.ts');
 setup(0,'absent');
 const model=globalThis.qaScreenModel;model.deck.id='history-after-failed-read';model.state.run.id='matching-run';
 const first={...question(1),question:'What is the timing of the pilot?'};
 const saved={runId:model.state.run.id,audience:'Students',questions:[first],answers:{'0-0':{id:'answer-one',questionId:first.id,questionJobId:81,audioUri:'file:///synthetic-answer.wav',durationMs:12000,status:'done',at:'2026-11-20'}},createdAt:'2026-11-20'};
 saveQaV2(API_URL,model.deck.id,81,saved);
 saveQaV2(API_URL,model.deck.id,82,{...saved,runId:'different-run',questions:[{...first,question:'How was the weather?'}],answers:{}});
 globalThis.qaScreenValue.state=null;globalThis.qaScreenValue.notice='Offline or unavailable. Saved Q&A is retained.';
 let renderer;
 try{
  await act(async()=>{renderer=create(React.createElement(QAScreen));});
  assert.match(text(renderer),/What is the timing of the pilot/);assert.doesNotMatch(text(renderer),/How was the weather/);
  assert.ok(action(renderer,'Play your recorded answer'));assert.match(text(renderer),/Saved Q&A/);
  assert.equal(renderer.root.findAllByType('record-button').length,0);
  await act(async()=>action(renderer,'Next saved Q&A or return to current questions').props.onPress());
  assert.match(text(renderer),/Offline or unavailable/);
  assert.deepEqual(readQaV2(API_URL,model.deck.id,81).answers,saved.answers);
 }finally{if(renderer)await act(async()=>renderer.unmount());}
});
test('a recovered question set from a different selected audience is available through Saved Q&A only',async()=>{
 const {saveQaV2}=await import('../src/features/qa/store.ts');const {API_URL}=await import('../src/services/api.ts');
 setup(0,'absent');const model=globalThis.qaScreenModel;model.deck.id='different-audience-fixture';
 const qa=globalThis.qaScreenValue;qa.requirements.contextId='current-context';qa.requirements.audience='New audience';
 qa.scope={context_id:'current-context',slides:[]};
 const q={...question(1),panelist:'P1',role:'Student from the audience',topic:'The project outcomes',question:'What explains these findings?',follow_up:'What would you change?'};
 saveQaV2(API_URL,model.deck.id,140,{runId:model.state.run.id,scope:{...qa.scope,context_id:'older-context'},questions:[q],audience:'Original audience',answers:{},createdAt:'2026-01-01'});
 let renderer;try{
  await act(async()=>{renderer=create(React.createElement(QAScreen));});
  assert.match(text(renderer),/New audience/);assert.doesNotMatch(text(renderer),/What explains these findings/);
  const history=action(renderer,'View saved Q&A');
  assert.equal(history.findByType('icon').props.name,'i-replay');
  assert.equal(history.findAllByType('text').length,0);
  await act(async()=>history.props.onPress());
  assert.match(text(renderer),/What explains these findings/);assert.match(text(renderer),/Original audience/);
  assert.equal(renderer.root.findAllByType('record-button').length,0);
 }finally{if(renderer)await act(async()=>renderer.unmount());}
});
test('unfinished selected sources wait for transcription without generating or a detour',async()=>{
 setup(0,'absent');const model=globalThis.qaScreenModel;model.transcribed=false;model.state.run.parts=[{attemptId:'ready'},null,{attemptId:'waiting'},{attemptId:'ready'}];model.transcripts.set('ready',{});model.stages.set('waiting','processing');globalThis.qaScreenValue.state=null;globalThis.qaScreenValue.notice='Offline or unavailable. Saved Q&A is retained.';let r;
 try{await act(async()=>{r=create(React.createElement(QAScreen));});assert.match(text(r),/upload|transcrib/i);assert.doesNotMatch(text(r),/Offline|Audience not set|audience is missing/);assert.equal(r.root.findAll(node=>node.props?.accessibilityLabel==='Review selected recordings').length,0);assert.ok(action(r,'Refresh audience questions status'));}finally{if(r)await act(async()=>r.unmount());}
});
// Build 102 (John): a silent slide is named, and its button records that slide again in Rehearse.
test('a slide recorded without speech is named and its button opens that slide in Rehearse',async()=>{
 setup(0,'absent');const model=globalThis.qaScreenModel;model.state.run.parts=[{attemptId:'ready'},{attemptId:'silent'}];model.transcripts.set('ready',{});model.stages.set('silent','no_speech');globalThis.qaScreenValue.state=null;let r;
 try{await act(async()=>{r=create(React.createElement(QAScreen));});assert.match(text(r),/Slide 2 was recorded without any speech/);const again=action(r,'Record slide 2 again');assert.ok(again);await act(async()=>again.props.onPress());assert.deepEqual(globalThis.qaScreenRoutes.at(-1),['rehearse',{deckId:model.deck.id,slide:1,sel:1}]);}finally{if(r)await act(async()=>r.unmount());}
});
test('question batch retains its historical audience when current presentation audience differs',async()=>{
 setup(1);globalThis.qaScreenValue.requirements.audience='Current presentation audience';globalThis.qaScreenValue.state.requirements.audience='Historical audience';let r;
 try{await act(async()=>{r=create(React.createElement(QAScreen));});assert.match(text(r),/Question 1 of 1.*Historical audience/);assert.doesNotMatch(text(r),/Current presentation audience/);}finally{if(r)await act(async()=>r.unmount());}
});
test('a Q&A pull preview leaves cached history and retry confirmation alone until activation', async () => {
 setup(1);
 const {readQaV2}=await import('../src/features/qa/store.ts');
 const {API_URL}=await import('../src/services/api.ts');
 const model=globalThis.qaScreenModel;
 model.deck.id='qa-pull-preview-fixture';
 globalThis.qaScreenValue.ask=true;
 let renderer;
 try {
  await act(async()=>{renderer=create(React.createElement(QAScreen,{active:false,previewing:true}));});
  assert.equal(readQaV2(API_URL,model.deck.id,1),null);
  assert.doesNotMatch(text(renderer),/Confirm retry/);
  await act(async()=>renderer.update(React.createElement(QAScreen)));
  assert.ok(readQaV2(API_URL,model.deck.id,1));
  assert.match(text(renderer),/Confirm retry/);
 } finally { if(renderer)await act(async()=>renderer.unmount()); }
});

test('Q&A footer is visible during the pull preview and becomes interactive once open',async()=>{
 setup(3);
 let renderer;
 try{
  await act(async()=>{renderer=create(React.createElement(QAScreen,{active:false,previewing:true}));});
  const backHint=()=>renderer.root.findByType('hints').props.hints.find(hint=>['Slide feedback','Overall Review'].includes(hint.text));
  assert.ok(backHint());
  assert.equal(backHint().onPress,undefined);
  await act(async()=>renderer.update(React.createElement(QAScreen)));
  assert.equal(typeof backHint().onPress,'function');
 }finally{if(renderer)await act(async()=>renderer.unmount());}
});

test('tapping the mounted Q&A Back hint returns to its selected Review without generating',async()=>{
 setup(3);let r;
 try{await act(async()=>{r=create(React.createElement(QAScreen));});const hint=r.root.findByType('hints').props.hints.find(h=>['Slide feedback','Overall Review'].includes(h.text));assert.equal(typeof hint?.onPress,'function');await act(async()=>hint.onPress());assert.deepEqual(globalThis.qaScreenRoutes,[['review',{nav:null,deckId:'screen-3',sel:0}]]);}finally{if(r)await act(async()=>r.unmount());}
});
