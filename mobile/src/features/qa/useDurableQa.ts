import { readCoachingJson } from '../../services/storeBudget';
import { backendFetch as fetch } from '../../services/backendFetch';
import {useCallback,useEffect,useLayoutEffect,useRef,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {API_URL} from '../../services/api';
import {readStored,writeStored} from '../../services/storage';
import {normalizeApi} from '../transcription/analysisStorage';
import {readReview} from '../transcription/reviewStorage';
import {bump,useStore} from '../presentations/store';
import {readRequirements,getRequirementsVersion,subscribeRequirements} from '../presentations/requirementsStore';
import {createCorrectionClient,initializeCorrections,readCorrections} from '../presentations/correctionStore';
import {requirementsDirty} from '../presentations/requirementsDraft';
import {initialQaEnabled} from './automatic';
import {recoverLocalQuestions,saveHistoricalQuestions} from './store';
import {markNewWording} from '../localization/firstWording';
import type {DeckModel} from '../presentations/useDeckModel';
import {qaScope,qaMissingSlide,qaUsable,qaAnchor,qaOutdated,parseQaState,qaActive,QaResponseError,type QaState} from './state';
class QaRequestError extends Error {
 constructor(readonly status:number, submitting=false, code?:string) {
  super(code==='no_speech'?'One of your slides was recorded without any speech. Record it again, then generate questions.'
   :code==='missing_transcript'||code==='invalid_transcript'||code==='invalid_alignment'
   ?'The server could not use the selected transcript. Review your recordings before generating questions.'
   :code==='missing_audience'?'Presentation audience is missing. Edit presentation time and audience to add it.'
   :status===400?(submitting?'The server rejected question generation for this rehearsal. Review its recordings, then refresh.':'Q&A could not read the selected run. Review its recordings, then refresh.')
   :status===409?'Q&A inputs changed. Refresh before retrying.'
   :status>=500?'Q&A service is unavailable. Saved Q&A is retained.':'Q&A is unavailable on this server. Your recordings are preserved.');
 }
 get rejected() { return [400, 401, 403, 404, 409, 422].includes(this.status); }
}
const locks=new Map<string,'refresh'|'generate'>();
const api=()=>normalizeApi(API_URL);
export function useDurableQa(model:DeckModel,automatic=false,visible=true){
 useStore(s=>s.version);useSyncExternalStore(subscribeRequirements,getRequirementsVersion);
 const requirements=readRequirements(model.deck.id,API_URL);
 const deckId=model.deck.id,runId=model.state.run?.id;
 const dirty=requirementsDirty(model.deck.id,API_URL);
 const scope=qaScope(model.state.run??{parts:[]},requirements.contextId),scopeJson=String(JSON.stringify(scope)),id=String(qaAnchor(scope)??'');
 const noSpeech=qaMissingSlide(model.state.run,model.stages)>=0;
 const identity=JSON.stringify([api(),id,scope]),key=`qa-state:v2:${identity}`;
 const initialKey=`qa-initial:v2:${JSON.stringify([api(),model.deck.id,scope.slides])}`;
 const raw=readStored<QaState>(key);
 const sources=Object.fromEntries([...new Set(scope.slides.map(s=>s.attempt_id))].map(sid=>{
  const c=readCorrections(API_URL,sid);return [sid,{revision:c?.server.revision??0,pending:c?.pending,conflict:!!c?.conflict,sourceChanged:c?.server.source_changed}];
 }));
 const outdated=!!raw&&(dirty||qaOutdated(raw,requirements.contextId?requirements.revision:null,sources));
 const state=raw&&outdated?{...raw,stale:true,state:'stale',result:raw.result?{...raw.result,stale:true}:null}:raw;
 const fence=JSON.stringify([identity,requirements.revision,dirty,visible]);
 const live=useRef(fence);useLayoutEffect(()=>{live.current=fence;},[fence]);
 const save=useCallback((next:QaState,generated=false)=>{
  const prior=readStored<QaState>(key);
  if(prior&&(prior.feedback_revision>next.feedback_revision||prior.feedback_revision===next.feedback_revision&&Date.parse(prior.updated_at??'')>Date.parse(next.updated_at??'')))return;
  if(next.result&&(qaActive(prior)||generated&&prior?.result?.job_id!==next.result.job_id)){
   markNewWording(api(),'questions',String(next.result.job_id));
  }
  writeStored(key,next);bump();
 },[key]);
 const request=useCallback(async(body?:object)=>{
  const response=await fetch(`${api()}/attempts/${id}/audience-qa/${body?'':`?scope=${encodeURIComponent(scopeJson)}`}`,{
   method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify({scope:JSON.parse(scopeJson),...body}):undefined,signal:AbortSignal.timeout(15000)});
  if(!response.ok){
   const error=await readCoachingJson(response).catch(()=>null);
   throw new QaRequestError(response.status,!!body,error?.error?.code);
  }
  let data:unknown;try{data=await readCoachingJson(response);}catch{throw new QaResponseError();}
  const next=parseQaState(data,id,JSON.parse(scopeJson));
  let hasAssessment=next.feedback_revision>0||!!next.saved_question_sets?.length;
  if(runId&&next.saved_question_sets?.length)saveHistoricalQuestions(api(),deckId,runId,next.saved_question_sets);
  else if(runId&&!next.result)hasAssessment=recoverLocalQuestions(api(),deckId,runId,id,next.scope)||hasAssessment;
  if(hasAssessment&&!readStored(initialKey))writeStored(initialKey,true);
  save(next,!!body);return next;
 },[deckId,id,initialKey,runId,save,scopeJson]);
 const notice=readStored<string>(`${key}:notice`)??'';
 const message=useCallback((text:string)=>{writeStored(`${key}:notice`,text);bump();},[key]);
 const refresh=useCallback(async()=>{
  if(!visible||!id||locks.has(key)||AppState.currentState!=='active')return;
  locks.set(key,'refresh');bump();
  let notice='';
  try{const s=await request();const pending=readStored<number>(`${key}:uncertain`);if(pending!==null&&s.feedback_revision>pending)writeStored(`${key}:uncertain`,null);return true;}
  catch(error){
   notice=error instanceof QaRequestError||error instanceof QaResponseError?error.message:'Offline or unavailable. Saved Q&A is retained.';
   if(runId)recoverLocalQuestions(api(),deckId,runId,id,JSON.parse(scopeJson));
  }
  finally{locks.delete(key);message(notice);}
  return false;
 },[visible,deckId,id,key,message,request,runId,scopeJson]);
 // Build 102 (John): finished, current questions saved on the phone open without asking the server again.
 const settled=!!raw&&qaUsable(raw)&&!raw.stale&&!outdated;
 const settledRef=useRef(settled);useLayoutEffect(()=>{settledRef.current=settled;},[settled]);
 useEffect(()=>{if(!settledRef.current)void refresh();const sub=AppState.addEventListener('change',s=>{if(s==='active'&&!settledRef.current)void refresh();});return()=>sub.remove();},[refresh]);
 const eligible=visible&&!dirty&&!noSpeech&&automatic&&!!id&&!!requirements.audience.trim()&&!!requirements.deckId&&model.transcribed&&!model.state.compare&&scope.slides.some(s=>initialQaEnabled(API_URL,s.attempt_id));
 const active=qaActive(raw)||eligible&&!readStored(initialKey)&&readStored<number>(`${key}:uncertain`)===null&&(!raw||raw.state==='absent');
 useEffect(()=>{if(!visible||!active)return;const timer=setInterval(()=>void refresh(),4000);return()=>clearInterval(timer);},[visible,active,refresh]);
 const generate=useCallback(async(confirmed=false,initial=false)=>{
  if(!visible||!id||locks.has(key))return;
  const confirmation=confirmed?readStored<{revision:number;token:string;dependency:number|null}>(`${key}:confirm`):null;
  if(confirmed&&!confirmation)return;
  locks.set(key,'generate');
  try{
   if(confirmation)writeStored(`${key}:confirm`,false);
   bump();
   if(requirementsDirty(model.deck.id,API_URL))throw new Error('Synchronize presentation choices before updating Q&A.');
   if(model.state.compare)throw new Error('Choose Keep or Overwrite before updating Q&A.');
   if(noSpeech)throw new Error('Record the whole presentation to get audience questions.');
   if(!model.transcribed)throw new Error('Wait for the selected recordings to finish transcription.');
   if(!requirements.audience.trim())throw new Error('Presentation audience is missing. Edit presentation time and audience to add it.');
   const revisions:Record<string,number>={};
   for(const sid of [...new Set(JSON.parse(scopeJson).slides.map((s:{attempt_id:string})=>s.attempt_id))] as string[]){
    const review=readReview(API_URL,sid);
    if(!review?.transcript||!review.transcript_id||review.deck_id!==requirements.deckId)throw new Error('Selected transcript and presentation context must be synchronized.');
    initializeCorrections(API_URL,sid,review.transcript_id,review.transcript);
    const correctionClient=createCorrectionClient(API_URL);
    await correctionClient.refresh(sid);
    const c=await correctionClient.synchronize(sid);
    if(c.pending||c.conflict||c.server.source_changed)throw new Error('Resolve correction synchronization before updating Q&A.');
    revisions[sid]=c.server.revision;
   }
   if(live.current!==fence)return;
   const fresh=await request();if(live.current!==fence)return;
   if(qaActive(fresh)||fresh.state==='completed'&&!fresh.stale)return;
   if(initial&&(readStored(initialKey)||fresh.feedback_revision||fresh.state!=='absent'||Object.values(revisions).some(r=>r>0)||readStored<number>(`${key}:uncertain`)!==null))return;
   if(!fresh.selection||fresh.availability.state!=='available')throw new Error('Q&A is unavailable on this server.');
   const uncertain=readStored<number>(`${key}:uncertain`)!==null||fresh.requires_confirmation||fresh.dependency?.requires_confirmation;
   if(confirmation&&(confirmation.revision!==fresh.feedback_revision||confirmation.token!==fresh.selection.token||
      confirmation.dependency!==(fresh.dependency?.processing_revision??null)))throw new Error('Q&A status changed. Review it before confirming another retry.');
   if(uncertain&&!confirmed){writeStored(`${key}:confirm`,{revision:fresh.feedback_revision,token:fresh.selection.token,dependency:fresh.dependency?.processing_revision??null});bump();return;}
   for(const [sid,rev]of Object.entries(revisions)){
    const c=readCorrections(API_URL,sid);if(c?.pending||c?.conflict||c?.server.revision!==rev)throw new Error('Corrections changed. Synchronize before updating Q&A.');
   }
   if(live.current!==fence||AppState.currentState!=='active'||requirementsDirty(model.deck.id,API_URL))return;
   const dependency=fresh.dependency?.retry_action?fresh.dependency:null;
   if(dependency&&!dependency.retry_available)throw new Error('Profile retry is not available yet.');
   if(!dependency&&fresh.feedback_revision&&!fresh.retry_available)throw new Error('Retry is not available yet.');
   const priorUncertain=readStored<number>(`${key}:uncertain`);
   writeStored(`${key}:uncertain`,fresh.feedback_revision);
   try{
    if(dependency){
     const response=await fetch(`${api()}/decks/${requirements.deckId}/descriptions/generate/`,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({description_set_id:dependency.description_set_id,processing_revision:dependency.processing_revision,
       ...(confirmed?{acknowledge_uncertain:true}:{})}),signal:AbortSignal.timeout(15000)});
     if(!response.ok){
      const error=await readCoachingJson(response).catch(()=>null);
      throw new QaRequestError(response.status,true,error?.error?.code);
     }
    }else{
     if(initial)writeStored(initialKey,true);
     // The server deduplicates first admissions and accepts retry controls only for an existing job.
     await request({expected_selection:fresh.selection.token,source_revisions:revisions,
      ...(fresh.feedback_revision?{feedback_revision:fresh.feedback_revision,...(confirmed?{acknowledge_uncertain:true}:{})}:{})});
    }
   }catch(error){
    if(error instanceof QaRequestError&&error.rejected)writeStored(`${key}:uncertain`,priorUncertain);
    throw error;
   }
   writeStored(`${key}:uncertain`,null);writeStored(`${key}:confirm`,false);message('');
  }catch(e){if(initial)writeStored(`${initialKey}:retry-at`,Date.now()+5000);message(e instanceof Error?e.message:'Q&A unavailable.');}
  finally{locks.delete(key);bump();}
 },[visible,model.deck.id,id,key,model.state.compare,model.transcribed,noSpeech,requirements.audience,requirements.deckId,scopeJson,fence,request,message,initialKey]);
 const autoRef=useRef(generate);useLayoutEffect(()=>{autoRef.current=generate;});
 useEffect(()=>{
  if(!visible||dirty||noSpeech||!automatic||!id||!raw||raw.state!=='absent'||raw.feedback_revision||outdated||!requirements.audience.trim()||!model.transcribed||model.state.compare||!requirements.deckId||readStored(initialKey)||readStored<number>(`${key}:uncertain`)!==null||(readStored<number>(`${initialKey}:retry-at`)??0)>Date.now())return;
  if(!scope.slides.some(s=>initialQaEnabled(API_URL,s.attempt_id))||Object.values(sources).some(s=>s.pending||s.conflict||s.sourceChanged||s.revision>0))return;
  if(locks.has(key))return;
  void autoRef.current(false,true);
 },[visible,dirty,noSpeech,automatic,id,raw,outdated,requirements.audience,requirements.deckId,model.transcribed,model.state.compare,initialKey,key,scope.slides,sources]);
 return {state,scope,identity,requirements,requirementsDirty:dirty,notice,busy:locks.has(key),operation:locks.get(key),refresh,generate:()=>generate(),ask:!!readStored(`${key}:confirm`),
 confirm:()=>generate(true),cancel:()=>{writeStored(`${key}:confirm`,false);bump();}};
}
