// Synthetic source data; native rendering/player boundaries only are mocked.
import {test} from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
import {resolve,load} from './helpers/ai-overview-screen-loader.mjs';registerHooks({resolve,load});
const React=await import('react');const {act,create}=await import('react-test-renderer');
const {runtime,AppState,HintRow,TestShell,shellPull}=await import('./helpers/ai-overview-screen-native.mjs');
const {DARK_PALETTE,LIGHT_PALETTE}=await import('../src/design/tokens.ts');runtime.palettes={dark:DARK_PALETTE,light:LIGHT_PALETTE};
const {ReviewScreen}=await import('../src/screens/ReviewScreen.tsx');
const {ListenBackScreen:LegacyListenBackScreen}=await import('../src/screens/FullReviewScreen.tsx');
const {OverviewScreen}=await import('../src/screens/OverviewScreen.tsx');
const {WaitScreen}=await import('../src/screens/WaitScreen.tsx');
// Claude (Anthropic), 2026-12-04: a back drag no longer fades the page; it hands its distance to the shell, which
// shrinks the page back into where it came from.
const {BackDragContext}=await import('../src/design/pageClosing.ts');
const {setSlideTileOrigin}=await import('../src/design/slideTileOrigins.ts');
const {ListenBackKaraokeScreen}=await import('../src/screens/ListenBackKaraokeScreen.tsx');
const {FeedbackScreen,regions}=await import('../src/screens/FeedbackScreen.tsx');
const {HomeFeedbackStats}=await import('../src/screens/HomeFeedbackStats.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
function setup(){
 AppState.currentState='active';
 runtime.frameHeight=844;runtime.frameCompact=false;
 runtime.scores=null;runtime.scoreSelections=[];runtime.routes=[];runtime.plays=[];runtime.players=[];runtime.scrolls=[];runtime.audio=new Map([['a','file://a.m4a']]);runtime.theme='dark';
 runtime.reducedMotion=true;
 runtime.nav={deckId:'deck',sel:0,slide:0,from:null,nav:null};
 const parts=[{attemptId:'a',segments:[{startMs:0,endMs:1000},{startMs:2000,endMs:3000}]},{attemptId:'b',segments:[{startMs:0,endMs:2000}]},null];
 runtime.model={deck:{id:'deck',title:'Synthetic deck',hue:'blue',pages:[],slides:[{title:'First'},{title:'Second'},{title:'Third'}],targets:[60,60,60],text:'ready',timing:{source:'suggested'},requirementsDefault:false},n:3,state:{run:{id:'run',parts,createdAt:new Date().toISOString(),sel:0,targetSum:180},fixes:0},times:[2,2,0],total:4,targetSum:180,lines:[],points:[[],[],[]],ai:[],transcripts:new Map([['a',{}],['b',{}]]),stages:new Map(),stats:{coverage:100,said:2,total:2,fpm:0,wpm:130,pace:'steady'}};
 runtime.feedback={items:[{slide:0,status:'reviewed',label:'4 findings',findingCount:4,assessed:true,hasFindings:true,tone:'warn'},{slide:1,status:'insufficient',label:'Insufficient evidence',findingCount:0,assessed:false,hasFindings:false,tone:'muted'},{slide:2,status:'not_recorded',label:'Not recorded',findingCount:0,assessed:false,hasFindings:false,tone:'muted'}],aggregate:{recorded:2,assessed:1,findings:4,slidesWithFindings:1,partial:0,pending:0,outdated:0,recoveryNeeded:0,insufficient:1,notAnalyzed:0},refresh:async()=>{},offline:false,notice:''};
}
const text=r=>JSON.stringify(r.toJSON());
const byText=(r,label)=>r.root.findAllByType('pressable').find(n=>n.findAllByType('text').some(t=>t.children.join('')===label));
const badge=r=>r.root.findAllByType('view').find(n=>n.props.style?.[0]?.minWidth===46);
const button=(r,label)=>r.root.findAllByType('pressable').find(x=>x.props.accessibilityLabel===label);
async function render(Component,props,f){let r;try{await act(async()=>{r=create(React.createElement(Component,props));});await f(r);}finally{if(r)await act(async()=>r.unmount());}}
/** The opacity a style gives, 1 when it sets none. */
const opacityOf=style=>[style].flat(Infinity).reduce((o,x)=>({...o,...(x||{})}),{}).opacity??1;
/** A stand-in for the shell's back drag: the last visit and distance (0 to 1) a page reported. */
function backDrag(){const sv=value=>({value,get(){return this.value;},set(v){this.value=v;}});return {visit:sv(-1),x:sv(0)};}
const withDrag=(drag,element)=>React.createElement(BackDragContext.Provider,{value:drag},element);
test('Review renders its score badge, three slide facts and selected-slide playback without page scrolling',async()=>{setup();await render(ReviewScreen,{},async r=>{
 assert.equal(badge(r).findByType('text').props.children,'—');assert.match(text(r),/Slide 1 of 3/);
 assert.equal(r.root.findAllByType('mini-slide').length,1);
 assert.match(text(r),/0:02 of 1:00 planned/);assert.match(text(r),/— fillers/);
 assert.equal(r.root.findByType('scroll').props.scrollEnabled,false);
 assert.ok(button(r,'Play slide 1 audio'));
 await act(async()=>runtime.back());assert.deepEqual(runtime.routes.at(-1),['rehearse',{deckId:'deck',slide:0,sel:0}]);
});});

test('Review shows just Not recorded when the selected slide has no captured audio', async () => {
 setup();
 runtime.nav = { ...runtime.nav, sel: 2 };
 try {
  for (const v3 of [null, { items: [null, null, { status: 'Not recorded', settled: true, score: null, v3: null }] }]) {
   runtime.v3 = v3;
   await render(ReviewScreen, {}, r => {
    const labels = r.root.findAllByType('text').map(node => node.children.join(''));
    assert.equal(labels.filter(label => label === 'Not recorded').length, 1);
    assert.doesNotMatch(text(r), /Nothing to fix|Overall per-slide feedback|FEEDBACK STATUS|Get AI feedback/);
    assert.match(text(r), /Slide 3 of 3/);
    assert.equal(button(r, 'Play slide 3 audio').props.disabled, true);
   });
  }
 } finally { runtime.v3 = null; }
});

test('Review hides feedback actions when the public installation cannot request AI',async()=>{
 setup();
 runtime.v3={canRequest:false,items:[{slide:0,status:'Feedback failed',settled:true,score:null}]};
 try {
  await render(ReviewScreen,{},async r=>{
   assert.match(text(r),/Feedback failed/);
   assert.doesNotMatch(text(r),/Retry feedback/);
  });
 } finally {runtime.v3=null;}
});

test('compact Review wraps slide text, scrolls long feedback, and preserves navigation',async()=>{
 setup();runtime.frameCompact=true;
 const title='서울을 둘러싼 산과 한강이 도시의 발전에 미친 영향';
 const quote='The rivers and mountains shape the city and the way people cross it.'.repeat(5);
 const step='강과 산의 관계를 청중이 이해할 수 있도록 순서대로 연결해서 설명해 주세요.'.repeat(8);
 const improvement={criterion:'explanation_depth',headline:'Link the landscape to its history',action:'Explain the connections.',example:'',explanation:[],steps:[step],over_limit:[],
  evidence:[{kind:'speech',text:quote}],gain_slide_points:13.3};
 runtime.model.deck.slides[0].title=title;
 runtime.v3={items:[{slide:0,status:'Graded',settled:true,score:70,v3:{improvements:[improvement],criteria:[]}}]};
 try{await render(ReviewScreen,{},async r=>{
  const gain=r.root.findAllByType('text').find(n=>n.children.join('')==='+13.3 pts');
  assert.equal(gain?.props.numberOfLines,1);
  assert.equal(gain.props.style.flat().find(style=>style?.borderRadius===999)?.flexShrink,0);
  const scroll=()=>r.root.findByType('scroll');
  const box=r.root.findAllByType('animated').find(n=>n.props.onLayout);
  await act(async()=>box.props.onLayout({nativeEvent:{layout:{y:165,height:483}}}));
  await act(async()=>scroll().props.onContentSizeChange(342,481));
  assert.equal(scroll().props.scrollEnabled,false);
  await act(async()=>scroll().props.onContentSizeChange(342,990));
  assert.equal(scroll().props.scrollEnabled,true);
  for(const complete of [title,`“${quote}”`,step]){
   const node=r.root.findAllByType('text').find(n=>n.children.join('')===complete);
   assert.ok(node);
   assert.equal(node.props.numberOfLines,undefined);
   if(complete!==title)assert.equal(node.props.maxFontSizeMultiplier,0);
  }
  const capture=(pageX,pageY,dx,dy)=>r.root.findByType('pan').props.onMoveShouldCapture({nativeEvent:{pageX,pageY}},{dx,dy});
  const offset=y=>act(async()=>scroll().props.onScroll({nativeEvent:{contentOffset:{y}}}));
  assert.equal(capture(200,380,0,22),true,'down at the top goes back');
  assert.equal(capture(200,380,0,-22),false,'up at the top reads more');
  await offset(130);
  assert.equal(capture(200,380,0,22),false,'down inside a scrolled page reads earlier text');
  assert.equal(capture(15,380,0,22),true,'the outer margin still goes back mid-scroll');
  assert.equal(capture(200,80,0,22),true,'the fixed header still goes back mid-scroll');
  assert.equal(capture(200,380,-40,4),true,'horizontal swipes still change the review page');
  await offset(507);
  assert.equal(capture(200,380,0,-22),true,'up at the end can open Q&A');
  await act(async()=>button(r,'Play slide 1 audio').props.onPress());
  const pan=r.root.findByType('pan').props;
  await act(async()=>{pan.onMove({}, {dx:-90,dy:0});pan.onRelease({}, {dx:-90,dy:0});});
  assert.match(text(r),/Overall per-slide feedback/);
  assert.equal(scroll().props.scrollEnabled,false);
  assert.equal(runtime.routes.length,0);
  assert.equal(runtime.players[0].paused,false);
  assert.equal(runtime.plays.length,1);
 });}finally{runtime.v3=null;}
});

test('Legacy Listen Back keeps ungraded score/status tiles and discloses partial audio before playing',async()=>{setup();await render(LegacyListenBackScreen,{},async r=>{
 const ring=r.root.findByType('score-ring');assert.equal(ring.props.value,'—');assert.match(ring.props.label,/Overall score/i);assert.doesNotMatch(text(r),/Strong|Weak|points said/);
 assert.match(text(r),/Insufficient evidence/);assert.match(text(r),/4 findings/);
 await act(async()=>r.root.findAllByType('pressable').find(x=>x.props.accessibilityLabel?.startsWith('Play the whole run')).props.onPress());
 assert.equal(runtime.plays.length,0);assert.match(text(r),/missing|unavailable|on this phone/i);
 await act(async()=>r.root.findByType('dialog').props.onConfirm());assert.equal(runtime.plays.length,1);assert.equal(runtime.plays[0].segments.length,2);
 await act(async()=>button(r,'Pause').props.onPress());assert.equal(r.root.findAllByType('dialog').length,0,'Pause must not prompt about already accepted missing audio');
 await act(async()=>r.root.findAllByType('pressable').find(x=>x.props.accessibilityLabel?.startsWith('Slide 2,')).props.onPress());assert.equal(runtime.routes.at(-1)[1].sel,1);
 });});
test('Home keeps ungraded metrics neutral and separates measured pace in both themes',async()=>{for(const theme of ['light','dark']){setup();runtime.theme=theme;
 runtime.model.state.run.parts[1].attemptId='a';
 await render(HomeFeedbackStats,{deckId:'deck',active:true,home:{p:{value:0},vy:{value:0}},onOpenReview:()=>{}},async r=>{
 assert.match(text(r),/—/);assert.match(text(r),/0:04/);assert.match(text(r),/of 3:00/);assert.match(text(r),/critical/);assert.match(text(r),/130/);assert.match(text(r),/wpm/);
 assert.equal(r.root.findAllByType('pressable').length,0);assert.doesNotMatch(r.root.findAllByType('text').map(n=>n.children.join('')).join(' '),/100%|On point|slide points said/);
 });
}});

// Claude (Anthropic), 2026-12-05: an upward swipe raises Audience Q&A under the finger out of the "↑ Q&A" hint (the
// Motion Lab's pull); the shell opens it when the finger lets go past the lab's rule.
test('Review raises Audience Q&A under an upward swipe over an opaque surface',async()=>{
 setup();runtime.reducedMotion=false;runtime.pulls=[];
 await render(ReviewScreen,{active:true},async r=>{
  const pan=()=>r.root.findByType('pan');
  assert.equal(r.root.findByType('enter').props.duration,220);
  assert.ok(r.root.findByType('enter').findByType('page-surface'));
  assert.equal(pan().props.onMoveShould({nativeEvent:{pageY:800}},{dx:0,dy:-90}),true);
  await act(async()=>{pan().props.onMove({}, {dx:0,dy:-90});r.update(React.createElement(ReviewScreen,{active:true}));});
  assert.equal(opacityOf(pan().props.style),1);
  assert.deepEqual(runtime.pulls.slice(0,2).map(call=>call[0]),['start','move']);
  assert.deepEqual(runtime.pulls[0][1],{deckId:'deck',sel:0,from:'review'});
  assert.equal(runtime.pulls[1][1],-90);
  await act(async()=>pan().props.onMove({}, {dx:0,dy:-260}));
  await act(async()=>pan().props.onRelease({}, {dx:0,dy:-260,vy:0}));
  assert.deepEqual(runtime.pulls.at(-1),['release',-260,0]);
  await act(async()=>r.update(React.createElement(ReviewScreen,{active:false})));
  assert.equal(opacityOf(pan().props.style),1);
  assert.ok(r.root.findByType('mini-slide'));
 });
});

test('Review swipes down to its opening page and keeps the selected slide',async()=>{
 for(const from of ['rehearse','full']){
  setup();runtime.nav={...runtime.nav,from,sel:1};
  if(from==='full')setSlideTileOrigin('deck',1,{x:123,y:321,radius:28,dir:'center',v:0,ripple:true});
  await render(ReviewScreen,{},async r=>{
   assert.equal(r.root.findByType('hints').children.at(-1),'Slide preview');
   const pan=r.root.findByType('pan');
   // As in the Motion Lab, a slow drag commits once the page is 28% of the way back (165 pt of 591).
   await act(async()=>{pan.props.onMove({}, {dx:0,dy:130});pan.props.onRelease({}, {dx:0,dy:130,vy:0});});
   assert.equal(runtime.routes.length,0,'a shorter drag springs back');
   await act(async()=>{pan.props.onMove({}, {dx:0,dy:200});pan.props.onRelease({}, {dx:0,dy:200,vy:0});});
   if(from==='full'){
    assert.equal(runtime.routes.at(-1)[0],'full');
    assert.equal(runtime.routes.at(-1)[1].sel,1);
    assert.equal(runtime.routes.at(-1)[1].transitionColor,DARK_PALETTE.surface);
    assert.deepEqual(runtime.routes.at(-1)[1].origin,{x:123,y:321,radius:28,dir:'center',v:0,ripple:true,color:DARK_PALETTE.surface});
   }else assert.deepEqual(runtime.routes.at(-1),['rehearse',{deckId:'deck',slide:1,sel:1}]);
  });
 }
});

test('pinned labels hand off to the actual review underlay before swipe completion', async () => {
 for (const [Source, screen, from, Underlay, underlayScreen, underlayLabel, expected] of [
  [FeedbackScreen, 'feedback', 'full', OverviewScreen, 'full', 'Audience Q&A', true],
  [ListenBackKaraokeScreen, 'listen', 'review', ReviewScreen, 'review', 'Next review', true],
  [ReviewScreen, 'review', 'full', OverviewScreen, 'full', 'Audience Q&A', false],
 ]) {
  setup();
  runtime.feedback.items = runtime.feedback.items.map(item => ({ ...item, findings: [] }));
  const underlying = { ...runtime.nav, screen: underlayScreen, visit: 1, from: 'rehearse' };
  const top = { ...runtime.nav, screen, visit: 2, from };
  const footerHandoff = { underlay: underlying, epoch: 7,
   exit: { value: { epoch: -1, progress: 0 }, set(value) { this.value = value; } } };
  const tree = () => React.createElement(React.Fragment, null,
   React.createElement(TestShell.Provider, { value: { nav: top, footerHandoff } }, React.createElement(Source)),
   React.createElement(TestShell.Provider, { value: { nav: underlying, footerHandoff } }, React.createElement(Underlay, { active: false })));
  let r;
  try {
   await act(async () => { r = create(tree()); });
   const source = () => r.root.findByType(Source);
   const incoming = () => r.root.findByType(Underlay).findAllByType(HintRow)
    .find(row => row.props.hints.some(hint => hint.text === underlayLabel));
   const opacity = row => row.parent.props.style.at(-1).opacity;
   const outgoing = () => source().findAllByType(HintRow).at(-1);
   assert.equal(opacity(outgoing()), 1);
   assert.equal(opacity(incoming()), 0);
   assert.equal(incoming().parent.props.pointerEvents, 'none');

   const drag = dy => act(async () => {
    source().findAllByType('pan')[0].props.onMove({}, { dx: 0, dy });
    r.update(tree());
   });
   await drag(135);
   assert.equal(opacity(outgoing()), 0);
   assert.equal(opacity(incoming()), expected ? 0.5 : 0);
   assert.equal(runtime.routes.length, 0, 'route activation still waits for the page fade');
   await drag(0);
   assert.equal(opacity(outgoing()), 1);
   assert.equal(opacity(incoming()), 0);
  } finally {
   if (r) await act(async () => r.unmount());
  }
 }
});

test('the revealed footer stays visible through route commit and never replays an older activation of the same visit', async () => {
 setup();
 runtime.feedback.items = runtime.feedback.items.map(item => ({ ...item, findings: [] }));
 const underlay = { ...runtime.nav, screen: 'full', visit: 1, from: 'rehearse' };
 const top = { ...runtime.nav, screen: 'feedback', visit: 2, from: 'full' };
 const exit = { value: { epoch: -1, progress: 0 }, set(value) { this.value = value; } };
 const incoming = (epoch, active = false) => React.createElement(TestShell.Provider,
  { key: 'overview', value: { nav: underlay, footerHandoff: { underlay, epoch, exit } } },
  React.createElement(OverviewScreen, { active }));
 const tree = () => React.createElement(React.Fragment, null,
  React.createElement(TestShell.Provider,
   { key: 'feedback', value: { nav: top, footerHandoff: { underlay, epoch: 7, exit } } },
   React.createElement(FeedbackScreen)),
  incoming(7));
 let r;
 try {
  await act(async () => { r = create(tree()); });
  const opacity = () => r.root.findByType(OverviewScreen).findByType(HintRow).parent.props.style.at(-1).opacity;
  const pan = () => r.root.findByType(FeedbackScreen).findByType('pan').props;
  await act(async () => { pan().onMove({}, { dx: 0, dy: 180 }); r.update(tree()); });
  assert.equal(opacity(), 1);
  await act(async () => pan().onRelease({}, { dx: 0, dy: 180 }));
  assert.equal(runtime.routes.at(-1)[0], 'full');
  assert.equal(opacity(), 1, 'the incoming hint remains fully visible while the route change is pending');
  await act(async () => r.update(React.createElement(React.Fragment, null, incoming(8, true))));
  assert.equal(opacity(), 1, 'committing navigation keeps that hint visible');
  await act(async () => r.update(React.createElement(React.Fragment, null, incoming(9))));
  assert.equal(opacity(), 0, 'a later activation must not reuse the old swipe progress');
 } finally {
  if (r) await act(async () => r.unmount());
 }
});

test('Full Review opens faster from rehearsal and returns to its selected slide preview',async()=>{
 setup();runtime.nav={...runtime.nav,from:'rehearse',nav:'fade',sel:1};
 await render(OverviewScreen,{},async r=>{
  assert.equal(r.root.findByType('enter').props.duration,150);
  assert.ok(r.root.findByType('enter').findByType('page-surface'));
  assert.equal(r.root.findByType('hints').children.at(-1),'Slide preview');
  const pan=r.root.findByType('pan');
  await act(async()=>{pan.props.onMove({}, {dy:90,dx:0});r.update(React.createElement(OverviewScreen));});
  assert.equal(opacityOf(r.root.findByType('pan').props.style),1,'the page keeps its opacity while it is dragged back');
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dy:200,dx:0}));
  assert.deepEqual(runtime.routes.at(-1),['rehearse',{deckId:'deck',slide:1,sel:1}]);
 });
 setup();runtime.nav={...runtime.nav,from:'home',nav:'fade'};await render(OverviewScreen,{},async r=>{
  assert.equal(r.root.findByType('enter').props.duration,220);
  assert.equal(r.root.findByType('hints').children.at(-1),'Home');
  await act(async()=>runtime.back());assert.deepEqual(runtime.routes.at(-1),['home']);
 });
});

test('Review hands its vertical drag to the shell while horizontal issue swipes move the content',async()=>{
 setup();runtime.reducedMotion=false;runtime.nav={...runtime.nav,visit:7};
 const drag=backDrag(),Tree=()=>withDrag(drag,React.createElement(ReviewScreen)),tree=()=>React.createElement(Tree);
 await render(Tree,{},async r=>{
  await act(async()=>{r.root.findByType('pan').props.onMove({}, {dx:0,dy:90});r.update(tree());});
  assert.deepEqual([drag.visit.value,drag.x.value],[7,90],'the measured downward distance is passed through without a cap');
  assert.ok(r.root.findAllByType('animated').filter(n=>n.findAllByType('mini-slide').length).every(n=>opacityOf(n.props.style)===1),'the page content does not fade');
  await act(async()=>{r.root.findByType('pan').props.onMove({}, {dx:-95,dy:2});r.update(tree());});
  const moving=r.root.findAllByType('animated').find(n=>n.props.style?.some?.(s=>s?.transform?.[0]?.translateX<0&&s.opacity===1));
  assert.ok(moving,'the issue follows the finger without fading the page to its underlay');
  assert.equal(moving.findAllByType('mini-slide').length,0,'the slide thumbnail stays fixed above the moving review');
 });
});

test('Slide Review never fades itself on a back drag, whatever lies beneath',async()=>{
 setup();runtime.nav={...runtime.nav,visit:3};
 for (const underlay of [null,{screen:'rehearse',deckId:'deck',visit:1}]) {
  const drag=backDrag();
  const Tree=()=>withDrag(drag,React.createElement(TestShell.Provider,{value:{footerHandoff:{underlay}}},React.createElement(ReviewScreen)));
  const tree=()=>React.createElement(Tree);
  let r;
  try {
   await act(async()=>{r=create(tree());});
   const pan=()=>r.root.findByType('pan');
   await act(async()=>{pan().props.onMove({}, {dx:0,dy:90});r.update(tree());});
   assert.equal(opacityOf(pan().props.style),1);
   assert.equal(drag.x.value,90);
  } finally {if(r)await act(async()=>r.unmount());}
 }
});

test('covered Review stops playback and can be reopened',async()=>{setup();await render(ReviewScreen,{active:true},async r=>{await act(async()=>button(r,'Play slide 1 audio').props.onPress());assert.equal(runtime.plays.length,1);await act(async()=>r.update(React.createElement(ReviewScreen,{active:false})));assert.ok(runtime.stops>0);await act(async()=>r.update(React.createElement(ReviewScreen,{active:true})));assert.ok(button(r,'Play slide 1 audio'));});});

test('Review has no native-invalid bare text outside Text',async()=>{setup();await render(ReviewScreen,{},async r=>{function walk(node,parent){if(typeof node==='string'||typeof node==='number'){assert.ok(['text','hints'].includes(parent),`Bare text under ${parent}: ${JSON.stringify(node)}`);return;}if(node)for(const child of node.children??[])walk(child,node.type);}walk(r.toJSON(),null);});});

test('Review playback uses selected slide segments and navigation changes the selected preview',async()=>{setup();await render(ReviewScreen,{},async r=>{
 await act(async()=>button(r,'Play slide 1 audio').props.onPress());assert.equal(runtime.plays[0].segments.length,2);
 runtime.nav={...runtime.nav,sel:1};await act(async()=>r.update(React.createElement(ReviewScreen)));
 assert.equal(r.root.findByType('mini-slide').props.title,'Second');assert.ok(button(r,'Play slide 2 audio'));
});});

test('unrecorded Review retains its slide preview and disables audio playback',async()=>{setup();runtime.nav.sel=2;await render(ReviewScreen,{},async r=>{assert.equal(r.root.findByType('mini-slide').props.title,'Third');assert.equal(button(r,'Play slide 3 audio').props.disabled,true);assert.equal(runtime.plays.length,0);});});

test('current Overview opens fixed Feedback and Listen Back controls and selected slide review',async()=>{
 setup();runtime.model.lines=[{text:'A recorded sentence.'}];await render(OverviewScreen,{},async r=>{
  assert.match(text(r),/0:04 with transcript/);
  for(const [label,route]of [['Feedback','feedback'],['Listen back','listen']]){
   const action=byText(r,label);assert.ok(action);let parent=action.parent;while(parent){assert.notEqual(parent.type,'scroll');parent=parent.parent;}
   await act(async()=>action.props.onPress());assert.equal(runtime.routes.at(-1)[0],route);assert.equal(runtime.routes.at(-1)[1].sel,0);
  }
  await act(async()=>button(r,'Slide 2, not graded').props.onPress());assert.deepEqual(runtime.routes.at(-1),['review',{deckId:'deck',sel:1,from:'full',transitionColor:'#1B1A1A'}]);
  await act(async()=>button(r,'Slide 3, not graded').props.onPress());assert.deepEqual(runtime.routes.at(-1),['review',{deckId:'deck',sel:2,from:'full',transitionColor:'#1B1A1A'}]);
 });
 runtime.model.lines=[];runtime.model.pending=true;
 runtime.nav={...runtime.nav,from:'full',sel:1};await render(ListenBackKaraokeScreen,{},async r=>{assert.match(text(r),/Transcript is still processing/);await act(async()=>runtime.back());assert.deepEqual(runtime.routes.at(-1),['full',{deckId:'deck',sel:1}]);});
});

// OpenAI Codex, 2026-11-21: scored Review tiles expose both the slide number and score in seven-column rows.
test('Overall Review keeps slide numbers visible above scores across a nineteen-slide grid',async()=>{
 setup();runtime.model.n=19;
 runtime.model.deck.slides=Array.from({length:19},(_,i)=>({title:`Slide ${i+1}`}));
 runtime.model.times=Array(19).fill(1);
 runtime.scores={overall:{score:83,status:'Scored',level:'competent'},items:Array.from({length:19},(_,i)=>({score:i===0?null:80+i,level:'competent',status:'Scored'}))};
 await render(OverviewScreen,{},async r=>{
  const tiles=r.root.findAllByType('pressable').filter(n=>n.props.accessibilityLabel?.startsWith('Slide '));
  assert.equal(tiles.length,19);
  assert.deepEqual(tiles[1].findAllByType('text').map(n=>n.props.children),[2,81]);
  await act(async()=>tiles[1].props.onPress());
  assert.deepEqual(runtime.routes.at(-1),['review',{deckId:'deck',sel:1,from:'full',transitionColor:DARK_PALETTE.gold}], 'selected feedback opens in its grade colour');
  assert.deepEqual(tiles[18].findAllByType('text').map(n=>n.props.children),[19,98]);
  assert.deepEqual(tiles[0].findAllByType('text').map(n=>n.props.children),[1]);
  const flat=style=>[style].flat(Infinity).reduce((o,x)=>({...o,...(x||{})}),{});
  assert.equal(r.root.findAll(n=>typeof n.type==='string'&&flat(n.props.style).height===46&&flat(n.props.style).flexDirection==='row').length,3);
  const grid=()=>r.root.findByProps({testID:'overall-review-slides'});
  assert.equal(grid().props.scrollEnabled,false);
  await act(async()=>grid().props.onLayout({nativeEvent:{layout:{height:100}}}));
  assert.equal(grid().props.scrollEnabled,true,'the same slides scroll when longer text leaves less space');
  await act(async()=>grid().props.onLayout({nativeEvent:{layout:{height:208}}}));
  assert.equal(grid().props.scrollEnabled,false);
 });
});

test('long Overall Review grids scroll within the space above Feedback',async()=>{
 setup();runtime.model.n=41;runtime.model.deck.slides=Array.from({length:41},(_,i)=>({title:`Slide ${i+1}`}));
 runtime.model.times=Array(41).fill(1);
 await render(OverviewScreen,{},async r=>{
  const grid=()=>r.root.findByProps({testID:'overall-review-slides'});
  const canNavigate=dy=>r.root.findByType('pan').props.onMoveShouldCapture(
   {nativeEvent:{pageX:180,pageY:400+dy}},{dx:0,dy});
  assert.equal(grid().props.scrollEnabled,true);
  assert.equal(grid().props.style.maxHeight,208);
  assert.equal(r.root.findAllByType('pressable').filter(n=>n.props.accessibilityLabel?.startsWith('Slide ')).length,41);
  await act(async()=>grid().props.onLayout({nativeEvent:{layout:{y:260,height:208}}}));
  assert.equal(canNavigate(24),true);
  assert.equal(canNavigate(-24),false);
  grid().props.onScroll({nativeEvent:{contentOffset:{y:50}}});
  assert.equal(canNavigate(24),false);
  assert.equal(canNavigate(-24),false);
  grid().props.onScroll({nativeEvent:{contentOffset:{y:108}}});
  assert.equal(canNavigate(24),false);
  assert.equal(canNavigate(-24),true);
 });
});

test('Overall Review lets long timing and update text wrap without losing the update action',async()=>{
 setup();runtime.model.total=1800;runtime.model.targetSum=1800;
 let updates=0;
 runtime.v3={items:[],aggregate:{improvements:0},overall:{score:null,level:null,status:'Not graded',state:null},outdated:true,update:async()=>{updates++;}};
 try{await render(OverviewScreen,{},async r=>{
  // Claude (Anthropic), 2026-12-03: S10 stats read "30:00 · of 30:00" and "wpm".
  for(const label of ['30:00','of 30:00','wpm','From before your latest changes · Tap to update']){
   const node=r.root.findAllByType('text').find(n=>n.children.join('')===label);
   assert.ok(node,label);
   assert.equal(node.props.numberOfLines,undefined,label);
  }
  const update=button(r,'Update AI feedback for the latest changes');
  await act(async()=>update.props.onPress());
  assert.equal(updates,1);
 });}finally{runtime.v3=null;}
});

test('Overall Review preserves scrolling in the summary and hands off outward swipes at its edges',async()=>{
 setup();
 const title='청중에게 보여 줄 프레젠테이션 제목입니다. '.repeat(16);
 const status='This assessment is waiting for the selected slides to finish processing. '.repeat(12);
 runtime.model.deck.title=title;
 runtime.scores={overall:{score:null,level:null,status},items:[]};
 await render(OverviewScreen,{},async r=>{
  const summary=()=>r.root.findByProps({testID:'overall-review-summary'});
  for(const label of [title,status]){
   const node=summary().findAllByType('text').find(n=>n.children.join('')===label);
   assert.ok(node);
   assert.equal(node.props.numberOfLines,undefined);
   assert.equal(node.props.maxFontSizeMultiplier,0);
  }
  const canNavigate=(pageX,pageY,dy)=>r.root.findByType('pan').props.onMoveShould({nativeEvent:{pageX,pageY}},{dx:0,dy});
  assert.equal(summary().props.scrollEnabled,false);
  assert.equal(canNavigate(180,120,24),true);
  await act(async()=>{
   summary().props.onLayout({nativeEvent:{layout:{height:270}}});
   summary().props.onContentSizeChange(342,700);
  });
  assert.equal(summary().props.scrollEnabled,true);
  assert.equal(canNavigate(180,120,24),true);
  assert.equal(canNavigate(180,120,-24),false);
  summary().props.onScroll({nativeEvent:{contentOffset:{y:200}}});
  assert.equal(canNavigate(180,120,24),false);
  assert.equal(canNavigate(180,120,-24),false);
  summary().props.onScroll({nativeEvent:{contentOffset:{y:430}}});
  assert.equal(canNavigate(180,120,24),false);
  assert.equal(canNavigate(180,120,-24),true);
  assert.equal(canNavigate(15,120,24),true);
  assert.equal(canNavigate(180,620,-24),true);
 });
});

test('Listen Back from Wait returns to Full Review, and Full Review opens Listen Back with its own origin',async()=>{
 setup();runtime.nav={...runtime.nav,from:'wait',sel:1};
 await render(ListenBackKaraokeScreen,{},async r=>{
  const area=r.root.findByProps({testID:'listenTranscriptTouchArea'});
  await act(async()=>{area.props.onTouchStart({nativeEvent:{pageX:180,pageY:550}});
   area.props.onTouchEnd({nativeEvent:{pageX:180,pageY:740}});});
  assert.deepEqual(runtime.routes.at(-1),['full',{deckId:'deck',sel:1,from:'wait'}]);
 });
 await render(OverviewScreen,{},async r=>{
  await act(async()=>byText(r,'Listen back').props.onPress());
  assert.deepEqual(runtime.routes.at(-1),['listen',{deckId:'deck',sel:1,from:'full'}]);
 });
});

test('Full Review and Listen Back hand a downward drag to the shell instead of fading, then navigate',async()=>{
 setup();runtime.nav={...runtime.nav,visit:4};
 let drag=backDrag();
 const Overview=()=>withDrag(drag,React.createElement(OverviewScreen)),Listen=()=>withDrag(drag,React.createElement(ListenBackKaraokeScreen));
 await render(Overview,{},async r=>{
  const pan=r.root.findByType('pan');
  await act(async()=>{pan.props.onMove({}, {dy:90,dx:0});r.update(React.createElement(Overview));});
  assert.equal(opacityOf(r.root.findByType('pan').props.style),1);
  assert.deepEqual([drag.visit.value,drag.x.value],[4,90]);
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dy:200,dx:0}));
  assert.equal(runtime.routes.at(-1)[0],'home');
 });
 runtime.nav={...runtime.nav,from:'full',visit:5};drag=backDrag();
 await render(Listen,{},async r=>{
  const area=r.root.findByProps({testID:'listenTranscriptTouchArea'});
  await act(async()=>{area.props.onTouchStart({nativeEvent:{pageX:180,pageY:550}});
   area.props.onTouchMove({nativeEvent:{pageX:180,pageY:640}});
   r.update(React.createElement(Listen));});
  assert.equal(opacityOf(r.root.findAllByType('pan')[0].props.style),1);
  assert.deepEqual([drag.visit.value,drag.x.value],[5,90]);
  await act(async()=>area.props.onTouchEnd({nativeEvent:{pageX:180,pageY:740}}));
  assert.equal(runtime.routes.at(-1)[0],'full');
 });
});

// Claude (Anthropic), 2026-12-05: an upward swipe raises Audience Q&A out of the "↑ Audience Q&A" hint (the lab's pull).
// Build 90–98: Overall review itself stays still while Q&A rises.
test('Full Review stays in place and raises Audience Q&A under an upward swipe over an opaque surface',async()=>{
 setup();runtime.reducedMotion=false;runtime.pulls=[];
 await render(OverviewScreen,{active:true},async r=>{
  await act(async()=>{r.root.findByType('pan').props.onMove({}, {dx:0,dy:-90});r.update(React.createElement(OverviewScreen,{active:true}));});
  assert.equal(opacityOf(r.root.findByType('pan').props.style),1);
  assert.equal(r.root.findAllByType('animated').some(n=>n.props.style?.[1]?.transform?.[0]?.translateY<0),false);
  assert.deepEqual(runtime.pulls.map(call=>call[0]),['start','move']);
  assert.deepEqual(runtime.pulls[0][1],{deckId:'deck',sel:0,from:'full'});
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:0,dy:-300,vy:0}));
  assert.deepEqual(runtime.pulls.at(-1),['release',-300,0]);
  await act(async()=>r.update(React.createElement(OverviewScreen,{active:false})));
  await act(async()=>r.update(React.createElement(OverviewScreen,{active:false})));
  assert.equal(opacityOf(r.root.findByType('pan').props.style),1);
 });
});

// Claude (Anthropic), 2026-12-05: the real score hooks return a new (equal) object on every render. Overall review kept
// a copy of each one, which rendered it again: it re-rendered every frame while open (JJ felt it as lag and as a pause
// when raising Audience Q&A). It now keeps its copy until what it shows changes.
test('Full Review settles when its score hooks return a new but equal object on every render',async()=>{
 setup();runtime.freshHooks=true;runtime.scoreRenders=0;
 try{
  await render(OverviewScreen,{active:true},async r=>{
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,20));});
   const settled=runtime.scoreRenders;
   assert.ok(settled<20,`renders ${settled}`);
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,20));});
   assert.equal(runtime.scoreRenders,settled,'no render without a change');
   // New data still reaches the copy that the page keeps while covered.
   runtime.feedback={...runtime.feedback,aggregate:{...runtime.feedback.aggregate,findings:9}};
   await act(async()=>r.update(React.createElement(OverviewScreen,{active:true})));
   await act(async()=>r.update(React.createElement(OverviewScreen,{active:false})));
   assert.match(text(r),/9 verified points/);
  });
 }finally{runtime.freshHooks=false;}
});

// Claude (Anthropic), 2026-12-05: every pull ends open or back in the hint (JJ saw Q&A stop half-way after a pause).
test('Full Review: a terminated pull ends from where the finger was, and a new gesture forgets a lost one',async()=>{
 setup();runtime.reducedMotion=false;runtime.pulls=[];runtime.pullBusy=false;
 await render(OverviewScreen,{active:true},async r=>{
  const pan=()=>r.root.findByType('pan');
  await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-300});});
  await act(async()=>pan().props.onTerminate());
  assert.deepEqual(runtime.pulls.at(-1),['release',-300,0]);
  runtime.pulls=[];
  await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-100});});
  await act(async()=>pan().props.onTerminate());
  assert.deepEqual(runtime.pulls.map(call=>call[0]),['start','move','release']);
  assert.deepEqual(runtime.pulls.at(-1),['release',-100,0]);
  // A gesture whose release never came: the shell settles it when the finger lifts, and the next gesture starts anew.
  runtime.pulls=[];
  await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-200});});
  shellPull.settle();
  await act(async()=>pan().props.onMove({}, {dx:0,dy:-220}));
  assert.deepEqual(runtime.pulls.map(call=>call[0]),['start','move'],'a settled pull no longer follows the finger');
  await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-150});});
  assert.deepEqual(runtime.pulls.map(call=>call[0]),['start','move','start','move']);
  await act(async()=>pan().props.onRelease({}, {dx:0,dy:-150,vy:0}));
  // While an earlier pull still shrinks back, a new swipe waits for it, then catches the next one under the finger.
  runtime.pulls=[];runtime.pullBusy=true;
  await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-120});});
  assert.deepEqual(runtime.pulls,[]);
  runtime.pullBusy=false;
  await act(async()=>pan().props.onMove({}, {dx:0,dy:-180}));
  assert.deepEqual(runtime.pulls.map(call=>call[0]),['start','move']);
  assert.equal(runtime.pulls[1][1],-180);
  await act(async()=>pan().props.onRelease({}, {dx:0,dy:-180,vy:0}));
 });
});

test('A finger that rests before it lifts lets go of the pull at rest, not at its last speed',async()=>{
 setup();runtime.reducedMotion=false;runtime.pulls=[];runtime.pullBusy=false;
 const realNow=Date.now;let now=1000;Date.now=()=>now;
 try{
  await render(OverviewScreen,{active:true},async r=>{
   const pan=()=>r.root.findByType('pan');
   await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-100});});
   now=1010;await act(async()=>pan().props.onMove({}, {dx:0,dy:-200}));
   // A wobble of under 2 points while resting is not movement.
   now=1200;await act(async()=>pan().props.onMove({}, {dx:0,dy:-201}));
   now=1300;await act(async()=>pan().props.onRelease({}, {dx:0,dy:-201,vy:-3}));
   assert.deepEqual(runtime.pulls.at(-1),['release',-201,0]);
   now=2000;await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-100});});
   now=2010;await act(async()=>pan().props.onMove({}, {dx:0,dy:-200}));
   now=2020;await act(async()=>pan().props.onRelease({}, {dx:0,dy:-200,vy:-3}));
   assert.deepEqual(runtime.pulls.at(-1),['release',-200,-3000],'a moving finger hands over its speed');
  });
  await render(ReviewScreen,{active:true},async r=>{
   const pan=()=>r.root.findByType('pan');
   runtime.pulls=[];now=3000;
   await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-300});});
   now=3500;await act(async()=>pan().props.onRelease({}, {dx:0,dy:-300,vy:-2}));
   assert.deepEqual(runtime.pulls.at(-1),['release',-300,0]);
   runtime.pulls=[];
   await act(async()=>{pan().props.onGrant();pan().props.onMove({}, {dx:0,dy:-280});});
   await act(async()=>pan().props.onTerminate());
   assert.deepEqual(runtime.pulls.at(-1),['release',-280,0],'Review: a terminated pull ends from where the finger was');
  });
 }finally{Date.now=realNow;}
});

// OpenAI Codex, 2026-11-21: slide navigation in Listen back now uses only its arrows.
test('Listen Back ignores horizontal swipes and changes slides with arrows',async()=>{
 setup();runtime.reducedMotion=false;
 await render(ListenBackKaraokeScreen,{},async r=>{
  const area=r.root.findByProps({testID:'listenTranscriptTouchArea'});
  await act(async()=>{area.props.onTouchStart({nativeEvent:{pageX:180,pageY:550}});
   area.props.onTouchEnd({nativeEvent:{pageX:85,pageY:553}});});
  assert.match(text(r),/Slide 1 · First/);
  await act(async()=>button(r,'Next slide').props.onPress());
  assert.match(text(r),/Slide 2 · Second/);
  assert.equal(runtime.plays.length,0,'arrow navigation stays idle until Play or a word tap');
 });
});

// OpenAI Codex matched Feedback's horizontal motion to the existing Q&A slide-only transition.
test('Feedback cards slide past a stationary page indicator while downward swipes return to review',async()=>{
 setup();runtime.reducedMotion=false;
 runtime.feedback.items[0].findings=[{category:'timing',suggestion:'Shorten the opening',speech_quote:'',start_ms:0,end_ms:0}];
 runtime.feedback.items[1].findings=[{category:'delivery',suggestion:'Pause before the result',speech_quote:'',start_ms:0,end_ms:0}];
 runtime.feedback.items[2].findings=[];
 await render(FeedbackScreen,{},async r=>{
  const pager=()=>r.root.findAllByType('view').find(n=>n.props.style?.bottom===86&&n.props.style?.flexDirection==='row');
  const indicator=pager();
  assert.ok(indicator);
  await act(async()=>{r.root.findByType('pan').props.onMove({}, {dx:-90,dy:2});r.update(React.createElement(FeedbackScreen));});
  const moving=r.root.findAllByType('animated').find(n=>n.props.style?.[1]?.transform?.[0]?.translateX<0);
  assert.ok(moving);assert.equal(moving.props.style[1].opacity,1);
  assert.ok(!moving.findAllByType('view').includes(indicator),'the page indicator stays outside the horizontal transform');
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:-90,dy:2}));
  assert.match(text(r),/2 of 2/);
  assert.equal(pager(),indicator);
  assert.equal(indicator.findAllByType('pager-dot').at(-1).props.active,true);
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:90,dy:2}));
  assert.match(text(r),/1 of 2/);
  assert.equal(pager(),indicator);
  await act(async()=>r.root.findByType('pan').props.onMove({}, {dx:-65,dy:200}));
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:-65,dy:200}));
  assert.equal(runtime.routes.at(-1)[0],'full');
 });
});

test('Wait opens Listen Back above Full Review so a downward fade has the right destination',async()=>{
 setup();await render(WaitScreen,{},async r=>{
  await act(async()=>byText(r,'Listen back while you wait').props.onPress());
  assert.deepEqual(runtime.routes.slice(-2),[
   ['full',{deckId:'deck',sel:0,from:'wait',nav:null}],
   ['listen',{deckId:'deck',sel:0,from:'full'}],
  ]);
 });
});

test('Wait opens Overall Review when a full recording finishes with no speech',async t=>{
 setup();
 runtime.scores={items:[],overall:{score:null,level:null,status:'No speech detected in this run',state:null}};
 t.mock.timers.enable({apis:['setTimeout']});
 await render(WaitScreen,{},async r=>{
  assert.match(text(r),/No speech detected in this run/);
  assert.doesNotMatch(text(r),/Review ·|Just now|full run|You can listen while this finishes/i);
  await act(async()=>t.mock.timers.tick(249));
  assert.equal(runtime.routes.length,0);
  await act(async()=>t.mock.timers.tick(1));
  assert.deepEqual(runtime.routes.at(-1),['full',{deckId:'deck',sel:0,from:'wait',nav:null}]);
 });
 await render(OverviewScreen,{},async r=>{
  assert.match(text(r),/No speech detected in this run/);
  assert.doesNotMatch(text(r),/with transcript/);
  assert.doesNotMatch(text(r),/Overall feedback ·|Just now|full run/i);
  await act(async()=>byText(r,'Listen back').props.onPress());
  assert.equal(runtime.routes.at(-1)[0],'listen');
 });
});

test('Wait finishes an accepted Home swipe ahead of the ready timer',async t=>{
 // The accepted swipe goes Home at once, before the ready timer, and the shell shrinks the page away.
 setup();runtime.scores={items:[],overall:{score:null,level:null,status:'No speech detected in this run',state:null}};
 t.mock.timers.enable({apis:['setTimeout']});
 await render(WaitScreen,{},async r=>{
  await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:0,dy:200}));
  assert.deepEqual(runtime.routes,[['home']]);
  await act(async()=>t.mock.timers.tick(5000));
  assert.deepEqual(runtime.routes,[['home']],'the ready timer does not navigate again');
 });
});

for (const condition of ['demo code required','public coaching off']) test(`Wait shows the saved recording without polling with ${condition}`,async t=>{
 setup();
 if(condition==='demo code required')runtime.serverAccess={state:'locked'};
 else runtime.onlineAllowed=false;
 t.mock.timers.enable({apis:['setTimeout']});
 const timeouts=t.mock.method(globalThis,'setTimeout');
 try{await render(WaitScreen,{},async r=>{
  assert.match(text(r),/Recording saved/);
  assert.match(text(r),/Online feedback unavailable/);
  assert.doesNotMatch(text(r),/in progress|while you wait|Full review against the rubric/);
  assert.equal(runtime.scoreActive,false);
  assert.equal(runtime.feedbackActive,false);
  assert.equal(timeouts.mock.calls.some(call=>call.arguments[1]===180_000),false);
  await act(async()=>t.mock.timers.tick(181_000));
  assert.deepEqual(runtime.routes,[]);
  await act(async()=>byText(r,'Listen back').props.onPress());
  assert.equal(runtime.routes.at(-1)[0],'listen');
  await act(async()=>byText(r,'Go Home').props.onPress());
  assert.deepEqual(runtime.routes.at(-1),['home']);
 });}finally{delete runtime.serverAccess;delete runtime.onlineAllowed;}
});

test('Legacy Listen Back entered from rehearsal returns to the selected rehearsal slide',async()=>{
 setup();runtime.nav={...runtime.nav,from:'rehearse',slide:0,sel:1};await render(LegacyListenBackScreen,{},async r=>{
  await act(async()=>button(r,'Back to slides').props.onPress());assert.deepEqual(runtime.routes.at(-1),['rehearse',{nav:null,deckId:'deck',slide:1}]);
 });
});


test('comparison keeps the selected take and returns to rehearsal',async()=>{
 const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 for(const choice of ['old','new']){
  setup();runtime.choices=[];runtime.nav.sel=1;runtime.model.state.takes=2;
  const prev=runtime.model.state.run,next={...prev,id:'new',takeNo:2};runtime.model.state.compare={slides:[1],whole:false,prev,next};
  await render(CompareScreen,{},async r=>{
   if(choice==='new')await act(async()=>byText(r,'New take').props.onPress());
   const keep=r.root.findByType('record-button');
   assert.equal(keep.props.label,choice==='new'?'Keep new take':'Keep old take');
   assert.ok(r.root.findAllByType('text').some(node=>node.props.children===keep.props.label));
   await act(async()=>keep.props.onPress());
   assert.deepEqual(runtime.choices,[choice]);
   assert.equal(runtime.routes.at(-1)[0],'rehearse');
   assert.equal(runtime.routes.at(-1)[1].sel,1);
   assert.equal(runtime.model.state.compare,null);
  });
 }
});

test('comparison swipes change the active take while action buttons stay outside the animated details',async()=>{
 const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 setup();runtime.reducedMotion=false;
 const prev=runtime.model.state.run;
 runtime.model.state.compare={slides:[1],whole:false,prev,next:{...prev,id:'new',takeNo:2}};
 await render(CompareScreen,{},async r=>{
  const details=r.root.findAllByType('animated').find(node=>node.props.pointerEvents==='none');
  assert.ok(details);
  assert.ok(details.findAllByType('text').some(node=>node.props.children==='Fillers'));
  assert.equal(details.findAllByType('pressable').length,0);
  assert.equal(details.findAllByType('record-button').length,0);
  for(const [dx,vx,label,playLabel] of [[-90,0,'Keep new take','Play new take'],[-90,0.8,'Keep new take','Play new take'],[90,0,'Keep old take','Play old take']]){
   await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx,dy:0,vx,vy:0}));
   assert.equal(r.root.findByType('record-button').props.label,label);
   assert.ok(button(r,playLabel));
  }
 });
});

test('comparison describes the selected duration against the other take at displayed precision',async()=>{
 const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 const {koreanText}=await import('../src/design/koreanText.ts');
 for(const [newMs,oldLabel,newLabel] of [
  [1200,'0:01 longer than the new take','0:01 shorter than the old take'],
  [2400,'Same time','Same time'],
  [2500,'0:01 shorter than the new take','0:01 longer than the old take'],
 ]){
  setup();
  const prev=runtime.model.state.run;
  const next={...prev,parts:[prev.parts[0],{attemptId:'retake',segments:[{startMs:0,endMs:newMs}]},null]};
  runtime.model.state.compare={slides:[1],whole:false,prev,next};
  await render(CompareScreen,{},async r=>{
   assert.ok(r.root.findAllByType('text').some(node=>node.props.children===oldLabel));
   await act(async()=>byText(r,'New take').props.onPress());
   assert.ok(r.root.findAllByType('text').some(node=>node.props.children===newLabel));
  });
 }
 assert.equal(koreanText('0:01 longer than the new take'),'새 녹음보다 0:01 길어요');
 assert.equal(koreanText('0:01 shorter than the old take'),'이전 녹음보다 0:01 짧아요');
});

test('comparison prompts before leaving and discards only the new take on confirmation',async()=>{
 const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 setup();runtime.choices=[];runtime.nav.sel=1;
 const prev=runtime.model.state.run,next={...prev,id:'new',takeNo:2};
 const compare={slides:[1],whole:false,prev,next};
 runtime.model.state.compare=compare;
 await render(CompareScreen,{},async r=>{
  await act(async()=>byText(r,'New take').props.onPress());
  const swipeDown=()=>r.root.findByType('pan').props.onRelease({}, {dx:0,dy:90,vx:0,vy:0.8});
  await act(async()=>swipeDown());
  assert.equal(r.root.findByType('dialog').props.title,'Discard new take?');
  assert.equal(r.root.findByType('pan').props.disabled,true);
  assert.deepEqual(runtime.routes,[]);
  assert.equal(runtime.model.state.compare,compare);
  await act(async()=>r.root.findByType('dialog').props.onCancel());
  assert.equal(r.root.findAllByType('dialog').length,0);
  assert.equal(r.root.findByType('record-button').props.label,'Keep new take');
  await act(async()=>runtime.back());
  assert.equal(r.root.findByType('dialog').props.title,'Discard new take?');
  await act(async()=>runtime.back());
  assert.equal(r.root.findAllByType('dialog').length,0);
  assert.deepEqual(runtime.choices,[]);
  assert.deepEqual(runtime.routes,[]);
  assert.equal(runtime.model.state.compare,compare);
  await act(async()=>swipeDown());
  await act(async()=>r.root.findByType('dialog').props.onConfirm());
  assert.deepEqual(runtime.choices,['old']);
  assert.equal(runtime.model.state.run,prev);
  assert.equal(runtime.model.state.compare,null);
  assert.equal(runtime.routes.at(-1)[0],'rehearse');
  assert.equal(runtime.routes.at(-1)[1].sel,1);
 });
});

test('comparison keep action stays centred between Play and footer hints across window sizes',async()=>{
 const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 for(const [frameHeight,compact] of [[844,false],[1200,false],[760,true],[700,true]]){
  setup();runtime.frameHeight=frameHeight;runtime.frameCompact=compact;
  const prev=runtime.model.state.run;runtime.model.state.compare={slides:[0],whole:false,prev,next:{...prev,id:'new',takeNo:2}};
  await render(CompareScreen,{},async r=>{
   const button=r.root.findByType('record-button');
   const top=button.props.style.at(-1).top;
   const label=r.root.findAllByType('text').find(node=>node.props.children==='Keep old take');
   const hintTop=(compact?760:844)-24-22;
   assert.equal(top-526,hintTop-(top+116));
   assert.equal(label.props.style.at(-1).top,top+94);
   assert.ok(label.props.style.at(-1).top+22<hintTop);
  });
 }
});


test('returning from overall slide review reveals its selected tile in Overall review',async()=>{
 setup();runtime.nav={...runtime.nav,from:'full',sel:1};await render(ReviewScreen,{},async r=>{
  await act(async()=>runtime.back());assert.equal(runtime.routes.at(-1)[0],'full');assert.equal(runtime.routes.at(-1)[1].sel,1);
 });
 setup();runtime.nav={...runtime.nav,from:'review',sel:1};await render(LegacyListenBackScreen,{},async r=>{
  await act(async()=>button(r,'Back to review').props.onPress());assert.equal(runtime.routes.at(-1)[0],'review');assert.equal(runtime.routes.at(-1)[1].sel,1);
 });
});


test('Android Back from slide review returns to its selected tile in Overall review',async()=>{
 setup();runtime.nav={...runtime.nav,from:'full',sel:1};delete runtime.model.deck.slides[1].title;
 await render(ReviewScreen,{},async r=>{
  assert.match(text(r),/Slide 2 of 3/);assert.doesNotMatch(text(r),/Just now|full run/i);
  await act(async()=>runtime.back());assert.equal(runtime.routes.at(-1)[0],'full');assert.equal(runtime.routes.at(-1)[1].sel,1);
 });
});

test('swiping past the last slide returns to overall feedback without replacing its origin',async()=>{
 for(const [from,expected] of [['full',{deckId:'deck',sel:2}],['rehearse',{deckId:'deck',sel:2,from:'rehearse'}]]){
  setup();runtime.nav={...runtime.nav,from,sel:2};
  await render(ReviewScreen,{},async r=>{
   await act(async()=>r.root.findByType('pan').props.onRelease({}, {dx:-90,dy:0}));
   assert.deepEqual(runtime.routes.at(-1),['full',expected]);
  });
 }
});


test('Keep current reviews retained audio when a mixed retake selects a newly recorded slide',async()=>{
 const {mergeTake}=await import('../src/domain/run.ts'),{CompareScreen}=await import('../src/screens/CompareScreen.tsx');
 const ctx={n:3,targets:[60,60,60],deckTarget:180,lastFullTotal:null,takeNo:1,id:'old'};
 const first=mergeTake(null,{attemptId:'old',visits:[{slide:0,startMs:0,endMs:2000}],spoken:[true,false,false],whole:false,createdAt:'2026-10-16T00:00:00Z'},ctx).run;
 const candidate=mergeTake(first,{attemptId:'new',visits:[{slide:0,startMs:0,endMs:1000},{slide:1,startMs:1000,endMs:10000}],spoken:[true,true,false],whole:false,createdAt:'2026-10-16T00:01:00Z'},{...ctx,takeNo:2,id:'new'});
 assert.equal(candidate.run.sel,1);assert.deepEqual(candidate.compare.slides,[0]);
 for(const which of ['old','new']){
  setup();runtime.model.state={...runtime.model.state,takes:2,run:first,compare:candidate.compare};runtime.nav.sel=1;
  await render(CompareScreen,{},async r=>{
   if(which==='new')await act(async()=>r.root.findAllByType('pressable').find(n=>n.findAllByType('text').some(t=>t.children.join('')==='New take')).props.onPress());
   await act(async()=>r.root.findByType('record-button').props.onPress());
   const selected=runtime.routes.at(-1)[1].sel;assert.equal(selected,which==='old'?0:1);assert.ok(runtime.model.state.run.parts[selected]);
  });
 }
});
test('restored comparison ignores an unrelated inherited slide selection',async()=>{
 setup();const {CompareScreen}=await import('../src/screens/CompareScreen.tsx');const prev=runtime.model.state.run;
 runtime.nav.sel=0;runtime.model.state.takes=2;runtime.model.state.compare={slides:[1],whole:false,prev,next:{...prev,sel:1,takeNo:2}};
 await render(CompareScreen,{},async r=>{await act(async()=>r.root.findByType('record-button').props.onPress());assert.equal(runtime.routes.at(-1)[1].sel,1);});
});

test('Home restores the verified score color and current critical/duration/pace metrics in both themes',async()=>{for(const theme of ['dark','light']){setup();runtime.theme=theme;
 runtime.scores={items:[{score:30,level:'beginning'},{score:67,level:'competent'}],overall:{score:67,level:'competent',status:'Graded',state:null,result:null,target:null}};
 let opened=0;await render(HomeFeedbackStats,{deckId:'deck',active:true,home:{p:{value:0},vy:{value:0}},onOpenReview:()=>opened++},async r=>{
  const score=button(r,'Open full review, presentation score 67 percent');assert.ok(score);
  assert.equal(score.findAll(n=>n.props.value===67)[0].props.style.at(-1).color,runtime.palettes[theme].gold);
  assert.match(text(r),/critical/);assert.match(text(r),/0:04/);assert.match(text(r),/130/);
  await act(async()=>score.props.onPress());assert.equal(opened,1);
 });
}});

test('Home opens the selected run when an older server cannot score a combined rehearsal',async()=>{setup();
 runtime.scores={items:[{score:67,level:'competent'},{score:null,level:null}],overall:{score:null,level:null,status:'Combined recordings',state:null,result:null,target:null}};
 let opened=0;
 await render(HomeFeedbackStats,{deckId:'deck',active:true,home:{p:{value:0},vy:{value:0}},onOpenReview:()=>opened++},async r=>{
  assert.match(text(r),/—/);assert.match(text(r),/Overall score unavailable/);assert.doesNotMatch(text(r),/Record a full run/);
  await act(async()=>button(r,'Open full review').props.onPress());assert.equal(opened,1);
 });
});

test('Home metrics stay aligned as a recorded presentation changes score state',async()=>{
 for(const compact of [false,true]){
  setup();runtime.frameCompact=compact;
  const props={deckId:'deck',active:true,home:{p:{value:0},vy:{value:0}},onOpenReview:()=>{}};
  const setScore=(score,status)=>{runtime.scores={items:[],overall:{score,status,level:'competent',state:null}};};
  setScore(67,'Graded');
  await render(HomeFeedbackStats,props,async r=>{
   const metricTop=()=>{
    const [slot,columns]=r.root.findByType('animated').children;
    assert.equal(slot.props.style.height,76,'recorded states reserve the same fixed score slot');
    return slot.props.style.height+columns.props.style.marginTop;
   };
   const redraw=()=>act(async()=>r.update(React.createElement(HomeFeedbackStats,props)));
   const scoredTop=metricTop();
   setScore(null,'Combined recordings');
   await redraw();
   assert.match(text(r),/Overall score unavailable/);
   assert.equal(metricTop(),scoredTop);
   runtime.model.state.run.parts[1].attemptId='a';
   setScore(null,'Not graded');
   await redraw();
   assert.doesNotMatch(text(r),/Overall score unavailable/);
   assert.equal(metricTop(),scoredTop);
  });
 }
});

test('Full Review shows the selected score progress while older source feedback is still missing',async()=>{
 setup();
 runtime.v3={items:[],aggregate:{improvements:0},overall:{score:null,level:null,status:'Scoring selected takes…',state:null},missing:true};
 try {
  await render(OverviewScreen,{},async r=>{
   assert.match(text(r),/Scoring selected takes/);
   assert.equal(button(r,'Get AI feedback for this recording'),undefined);
  });
 } finally {runtime.v3=null;}
});

test('Home stats fade continuously at a halfway carousel position',async()=>{
 setup();const home={p:{value:0.5},vy:{value:0}};
 for(const index of [0,1])await render(HomeFeedbackStats,{deckId:'deck',home,index,count:2,active:index===0,onOpenReview:()=>{}},async r=>{
  const panel=r.root.findByType('animated');
  assert.equal(panel.props.style[1].opacity,0.5);
  assert.equal(panel.props.pointerEvents,index===0?'box-none':'none');
 });
});

test('Legacy Listen Back dragging within a slide previews and seeks that exact offset without starting idle audio',async()=>{
 setup();runtime.audio.set('b','file://b.m4a');runtime.model.times=[20,40,0];runtime.model.total=60;
 runtime.model.state.run.parts[0].segments=[{startMs:1000,endMs:11000},{startMs:20000,endMs:30000}];
 runtime.model.state.run.parts[1].segments=[{startMs:5000,endMs:45000}];
 await render(LegacyListenBackScreen,{},async r=>{
  const track=()=>r.root.findAllByType('pan').find(n=>n.props.accessibilityLabel==='Whole run audio review');
  await act(async()=>track().props.onLayout({nativeEvent:{layout:{x:0,width:300}}}));
  await act(async()=>track().props.onGrant({nativeEvent:{pageX:91}}));
  assert.match(text(r),/0:15/,'drag preview shows the intra-slide timestamp');
  assert.equal(runtime.plays.length,0,'preview never commits native playback');
  await act(async()=>track().props.onRelease());
  const p=runtime.players[0];assert.equal(p.elapsedMs,15000);assert.equal(p.paused,true);
  assert.deepEqual(runtime.plays.at(-1).segments,[{uri:'file://a.m4a',startMs:1000,endMs:11000},{uri:'file://a.m4a',startMs:20000,endMs:30000},{uri:'file://b.m4a',startMs:5000,endMs:45000}]);
 });
});

const runTrack=r=>r.root.findAllByType('pan').find(n=>n.props.accessibilityLabel==='Whole run audio review');
async function prepareTrack(r){await act(async()=>runTrack(r).props.onLayout({nativeEvent:{layout:{x:0,width:300}}}));}
function longRun(){setup();runtime.audio.set('b','file://b.m4a');runtime.model.times=[20,40,0];runtime.model.total=60;runtime.model.state.run.parts[0].segments=[{startMs:1000,endMs:11000},{startMs:20000,endMs:30000}];runtime.model.state.run.parts[1].segments=[{startMs:5000,endMs:45000}];}
test('Legacy Listen Back commits playing seeks, keeps paused seeks paused and cancels a gesture without seeking',async()=>{
 longRun();await render(LegacyListenBackScreen,{},async r=>{
  await prepareTrack(r);await act(async()=>r.root.findAllByType('pressable').find(n=>n.props.accessibilityLabel?.startsWith('Play the whole run')).props.onPress());
  await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));assert.equal(runtime.players[0].paused,true);
  await act(async()=>runTrack(r).props.onRelease());assert.equal(runtime.plays.at(-1).elapsedMs,15000);assert.equal(runtime.players[0].paused,false);
  await act(async()=>button(r,'Pause').props.onPress());
  await act(async()=>{runTrack(r).props.onGrant({nativeEvent:{pageX:166}});});
  await act(async()=>runTrack(r).props.onRelease());assert.equal(runtime.players[0].elapsedMs,40000);assert.equal(runtime.players[0].paused,true);
  await act(async()=>r.root.findAllByType('pressable').find(n=>n.props.accessibilityLabel?.startsWith('Play the whole run')).props.onPress());const before=runtime.plays.length;
  await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));
  await act(async()=>runTrack(r).props.onTerminate());assert.equal(runtime.plays.length,before);assert.equal(runtime.players[0].paused,false);
 });
});
test('Legacy Listen Back does not silently jump a missing target and partial confirmation retains its exact offset',async()=>{
 longRun();runtime.audio.delete('b');await render(LegacyListenBackScreen,{},async r=>{
  await prepareTrack(r);await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:166}}));await act(async()=>runTrack(r).props.onRelease());
  assert.equal(runtime.plays.length,0);assert.match(text(r),/Audio for slide 2/);assert.equal(r.root.findAllByType('dialog').length,0);
  await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));await act(async()=>runTrack(r).props.onRelease());
  assert.equal(runtime.plays.length,0);await act(async()=>r.root.findByType('dialog').props.onConfirm());
  assert.equal(runtime.plays.at(-1).elapsedMs,15000);assert.equal(runtime.players[0].paused,true);assert.equal(runtime.plays.at(-1).segments.length,2);
 });
});
test('Legacy Listen Back discards scrub and missing-audio confirmation after selected recordings change',async()=>{
 longRun();await render(LegacyListenBackScreen,{},async r=>{
  await prepareTrack(r);await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));const release=runTrack(r).props.onRelease;
  runtime.model={...runtime.model,state:{...runtime.model.state,run:{...runtime.model.state.run,parts:[{attemptId:'new',segments:[{startMs:0,endMs:20000}]},...runtime.model.state.run.parts.slice(1)]}}};
  await act(async()=>r.update(React.createElement(LegacyListenBackScreen)));await act(async()=>release());assert.equal(runtime.plays.length,0);
 });
 longRun();runtime.audio.delete('b');await render(LegacyListenBackScreen,{},async r=>{
  await prepareTrack(r);await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));await act(async()=>runTrack(r).props.onRelease());const confirm=r.root.findByType('dialog').props.onConfirm;
  runtime.model={...runtime.model,state:{...runtime.model.state,run:{...runtime.model.state.run,parts:[null,...runtime.model.state.run.parts.slice(1)]}}};
  await act(async()=>r.update(React.createElement(LegacyListenBackScreen)));await act(async()=>confirm());assert.equal(runtime.plays.length,0);
 });
});
test('Legacy Listen Back cancels scrub on background or navigation and exposes five-second accessible seeks',async()=>{
 for(const leave of ['background','navigation','back']){
  longRun();await render(LegacyListenBackScreen,{},async r=>{
   await prepareTrack(r);await act(async()=>runTrack(r).props.onGrant({nativeEvent:{pageX:91}}));const release=runTrack(r).props.onRelease;
   if(leave==='background')await act(async()=>{AppState.emit('background');AppState.emit('active');});
   else if(leave==='back')await act(async()=>runtime.back());
   else await act(async()=>r.update(React.createElement(LegacyListenBackScreen,{active:false})));
   await act(async()=>release());assert.equal(runtime.plays.length,0);
  });
 }
 longRun();await render(LegacyListenBackScreen,{},async r=>{
  await act(async()=>runTrack(r).props.onAccessibilityAction({nativeEvent:{actionName:'increment'}}));
  assert.equal(runtime.players[0].elapsedMs,5000);assert.equal(runtime.players[0].paused,true);assert.equal(runTrack(r).props.accessibilityValue.now,5);assert.match(runTrack(r).props.accessibilityValue.text,/0:05 of 1:00/);
  await act(async()=>runTrack(r).props.onAccessibilityAction({nativeEvent:{actionName:'decrement'}}));assert.equal(runtime.players[0].elapsedMs,0);
 });
});

test('a retained accessibility action cannot seek the previous selected recording after source change',async()=>{
 longRun();await render(LegacyListenBackScreen,{},async r=>{
  const oldAction=runTrack(r).props.onAccessibilityAction;
  runtime.audio.set('new','file://new.m4a');
  runtime.model={...runtime.model,state:{...runtime.model.state,run:{...runtime.model.state.run,parts:[{attemptId:'new',segments:[{startMs:1000,endMs:21000}]},...runtime.model.state.run.parts.slice(1)]}}};
  await act(async()=>r.update(React.createElement(LegacyListenBackScreen)));
  await act(async()=>oldAction({nativeEvent:{actionName:'increment'}}));
  assert.equal(runtime.plays.length,0,'the stale handler must not load or seek the old audio source');
 });
});

// Supplied Claude patch, OpenAI Codex integration, Iteration 2 (2026-11-20): two regions and full text.
test('Feedback shows two regions and opens the whole point when the server flags text as too long',async()=>{
 setup();
 const improvement={criterion:'explanation_depth',headline:'Mountains left out',problem:'',action:'Link them.',example:'“"The river divides the city."”',
  explanation:['The slide shows the mountains, but you never mention them','You describe only the river'],steps:['Link the river and the mountains'],
  over_limit:[],evidence:[{kind:'speech',id:'s2.1',slide_index:1,start_ms:12000,end_ms:15000,text:'Seoul is shaped by the Han River.'}],gain_slide_points:4,gain_overall_points:1.4};
 runtime.v3={items:[{slide:1,attemptId:'a',v3:{improvements:[improvement],criteria:[]}}],overall:{attemptId:'a',run:{whole:{status:'scored',top_priorities:[]}}},outdated:false};
 try{
  await render(FeedbackScreen,{},async r=>{
   const page=text(r);
   for(const part of ['Mountains left out','You describe only the river','YOU SAID','Seoul is shaped by the Han River.','SAY:','“The river divides the city.”','TRY:','Link the river and the mountains','Explanation','+1.4 pts','1 of 1'])
    assert.ok(page.includes(part),part);
   assert.equal(byText(r,'Read all'),undefined,'nothing is cut, so nothing to open');
   improvement.headline='Connect the river and the surrounding mountains';
   // OpenAI Codex, 2026-11-20: an empty explanation gives the headline the remaining region height.
   const originalExplanation=improvement.explanation;
   const originalEvidence=improvement.evidence;
   improvement.explanation=[];
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   const headline=()=>r.root.findAllByType('text').find(n=>n.children.join('')===improvement.headline);
   const quotedLines=headline().props.numberOfLines;
   assert.ok(quotedLines>2,'a title without bullets uses the space above the quote');
   const quoteMeasure=r.root.findAllByType('text').find(n=>n.children.join('')==='“Seoul is shaped by the Han River.”'&&n.props.onTextLayout);
   await act(async()=>quoteMeasure.props.onTextLayout({nativeEvent:{lines:[{}]}}));
   const shortQuoteLines=headline().props.numberOfLines;
   assert.ok(shortQuoteLines>quotedLines,'a one-line quote releases its unused height to the title');
   improvement.evidence=[];
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   assert.ok(headline().props.numberOfLines>shortQuoteLines,'without a quote the title can fill more of the region');
   improvement.evidence=originalEvidence;
   improvement.explanation=[...originalExplanation,'The third explanation is available in full text'];
   improvement.steps.push('Add a second step','Add a third step');
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   const longHeadline=headline();
   assert.ok(longHeadline.props.numberOfLines>=2,'the title keeps at least two lines alongside explanation bullets');
   assert.ok(!longHeadline.props.adjustsFontSizeToFit,'Android must not shrink the headline unpredictably');
   assert.ok(longHeadline.props.style.flat().some(s=>s?.fontSize===23),'longer card titles use a smaller fixed font');
   assert.ok(text(r).includes('You describe only the river…'),'hidden explanation bullets end with an ellipsis');
   assert.ok(text(r).includes('Add a second step…'),'hidden steps end with an ellipsis');
   // OpenAI Codex, 2026-11-20: compact cards reserve room for the pinned quote and category tag.
   runtime.frameCompact=true;
   improvement.headline='강과 산의 관계를 더 분명하게 설명해 주세요';
   improvement.explanation=originalExplanation;
   improvement.steps=['Link the river and the mountains'];
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   const koreanTitle=r.root.findAllByType('text').find(n=>n.children.join('')===improvement.headline);
   assert.ok(koreanTitle.props.numberOfLines>=2);
   assert.ok(koreanTitle.props.style.flat().some(s=>s?.fontSize===20),'a 24-character Korean title uses the two-line compact size');
   assert.equal(regions(760).r1[1]-regions(760).r1[0],321);
   assert.ok(text(r).includes('Explanation'),'the category stays visible in the first region');
   const fullLegacyTitle='The explanation of the river and surrounding mountains needs more context to make the relationship clear';
   improvement.headline=fullLegacyTitle;
   improvement.explanation=[];
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   const fullCardTitle=r.root.findAllByType('text').find(n=>n.children.join('')===fullLegacyTitle);
   assert.ok(fullCardTitle,'the original specific title stays on the card');
   assert.ok(fullCardTitle.props.numberOfLines>=6,'without bullets, the original title uses the space above the quote');
   assert.ok(fullCardTitle.props.style.flat().some(s=>s?.fontSize===18),'legacy titles use a readable smaller size');
   assert.equal(r.root.findAllByType('view').some(n=>n.props.style?.minHeight===0&&n.props.style?.overflow==='hidden'),true,
    'the title area clips independently before the quote, so the sections cannot overlap');
   improvement.over_limit=['example'];
   await act(async()=>r.update(React.createElement(FeedbackScreen)));
   await act(async()=>byText(r,'Read all').props.onPress());
   assert.equal(r.root.findAllByType('scroll').length,1,'the whole point opens full screen');
   assert.ok(text(r).includes(fullLegacyTitle),'Read all preserves the complete original title');
   const detailPan=()=>r.root.findAllByType('pan').find(n=>n.props.accessibilityViewIsModal);
   const detailScroll=r.root.findByType('scroll');
   await act(async()=>detailScroll.props.onScroll({nativeEvent:{contentOffset:{y:60}}}));
   assert.equal(detailPan().props.onMoveShouldCapture({}, {dy:120,dx:0}),false,'the detail scrolls before dismissing');
   await act(async()=>detailScroll.props.onScroll({nativeEvent:{contentOffset:{y:0}}}));
   assert.equal(detailPan().props.onMoveShouldCapture({}, {dy:45,dx:0}),true);
   // Claude (Anthropic), 2026-12-05: a pull moves the detail with the Motion Lab's Water drop (it never fades); a short
   // pull springs back and one past the lab's release rule closes it into where it opened. Without a frame clock (as
   // here, and with reduced motion) the Water drop settles at once.
   await act(async()=>{
    detailPan().props.onMove({}, {dy:45,dx:0});
    r.update(React.createElement(FeedbackScreen));
   });
   assert.equal(opacityOf(detailPan().props.style),1,'the detail does not fade while it is pulled');
   await act(async()=>{
    detailPan().props.onRelease({}, {dy:45,dx:0,vy:0});
    r.update(React.createElement(FeedbackScreen));
   });
   assert.ok(detailPan(),'a short pull keeps the detail open');
   await act(async()=>detailPan().props.onRelease({}, {dy:200,dx:0,vy:0}));
   assert.equal(detailPan(),undefined);
   await act(async()=>byText(r,'Read all').props.onPress());
   await act(async()=>runtime.back());
   assert.equal(r.root.findAllByType('scroll').length,0);
   assert.equal(runtime.routes.length,0,'Back closes the full text before leaving the page');
   await act(async()=>runtime.back());
   assert.equal(runtime.routes.at(-1)[0],'full');
  });
 }finally{runtime.v3=null;}
});
