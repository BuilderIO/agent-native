#!/usr/bin/env node
// Offline stdio fixture. No SDK, provider, credential storage, network or tool execution.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { createInterface } = require('node:readline');

const models = ['gpt-reef', 'gpt-tide'];
const prompts = {
  first: 'Count two blue shells, please.',
  settingOff: 'Count four red shells.',
  selection: 'Use the highlighted sample.',
  manual: 'Use the attached sample.',
  privateFile: 'Count five white shells.',
  inline: 'Change the number to seven.',
  beforeStop: 'Name a quiet bay.',
  stopped: 'Name another quiet bay.',
  missing: 'Find one silver shell.'
};
const answer = code => code === 'inline' ? '<replacement>\nexport const seashellTotal = 7;\n</replacement>' : 'Harbor reply ' + code + '.';
// Requests the app can send that this fixture has no reply for. Only these fixed names are ever recorded.
const unanswered = [
  'account/login/start','account/logout','config/batchWrite','config/mcpServer/reload','mcpServer/resource/read',
  'mcpServer/tool/call','thread/approveGuardianDeniedAction','thread/archive','thread/compact/start','thread/fork',
  'thread/revert','thread/settings/update','thread/turns/list','thread/unarchive',
  'turn/interrupt','turn/settings/update','turn/steer'
];
module.exports = { models, prompts, answer };
if (require.main !== module) return;

// Derive storage from the installed fixture itself, never from an account location.
const root = path.resolve(__dirname, '../../../../../../..');
const audit = path.join(root, 'audit');
if (!fs.existsSync(path.join(audit, 'fixture')) || process.env.GITHUB_TOKEN || process.env.GH_TOKEN) process.exit(2);
const append = record => fs.appendFileSync(path.join(audit, 'events'), JSON.stringify(record)+'\n', { mode: 0o600 });
const send = msg => process.stdout.write(JSON.stringify(msg)+'\n');
const notify = (method,params) => send({method,params});
const safeModel = value => models.includes(value) ? value : value == null ? 'unset' : 'other';
const now = () => Math.floor(Date.now()/1000);
const home = process.env.CODEX_HOME || path.join(root,'empty');
if (process.argv[2] === 'debug' && process.argv[3] === 'models') {
  send({models:models.map(slug=>({slug, context_window:8192,max_context_window:8192}))});
  return;
}
if (!process.argv.includes('app-server')) process.exit(2);
if (fs.existsSync(path.join(audit,'removed'))) {
  append({kind:'restartDenied'});
  process.exit(3);
}
const marker = path.join(audit,'live-'+process.pid);
fs.writeFileSync(marker,'',{flag:'wx'});
process.on('exit',()=>{try{fs.unlinkSync(marker)}catch{}try{append({kind:'end',pid:process.pid,at:Date.now()})}catch{}});
process.once('SIGTERM',()=>process.exit(0));
setInterval(()=>{
  if(fs.existsSync(path.join(audit,'halt-'+process.pid)))process.exit(0);
},50).unref();
append({kind:'start',pid:process.pid,at:Date.now()});
const threads = new Map();
const validId = id => typeof id==='string' && /^[0-9a-f-]{36}$/.test(id);
const fileFor = id => path.join(audit,'thread-'+id);
function load(id) {
  if(!validId(id))return;
  if(!threads.has(id)&&fs.existsSync(fileFor(id)))threads.set(id,JSON.parse(fs.readFileSync(fileFor(id),'utf8')));
  return threads.get(id);
}
function save(thread) {
  threads.set(thread.id,thread);
  fs.writeFileSync(fileFor(thread.id),JSON.stringify(thread),{mode:0o600});
}
function describe(p) {
  const text = p.input?.[0]?.text;
  if (p.input?.length!==1 || p.input[0].type!=='text' || typeof text!=='string') return {code:'invalid'};
  const [body,...context] = text.split('\n\n');
  // Only the attached file is also named in the message itself, as a link where its pill was.
  const link = body.match(/^\[palette\.ts\]\(file:\/\/\/[^\s()]+\/palette\.ts\) /)?.[0] ?? '';
  const code0 = Object.keys(prompts).find(k=>k!=='inline'&&prompts[k]===body.slice(link.length));
  let code = code0 && (code0==='manual')===(link!=='') ? code0 : 'invalid';
  if(text.includes('<replacement>')) {
    try {
      const data = JSON.parse(text.split('\n').at(-1));
      if(data.instruction===prompts.inline && data.selected.includes('shells = 2'))code='inline';
    } catch {}
  }
  // Normal file references are appended to the prompt as a separate paragraph.
  const files=context.join('\n');
  const open=(files.match(/\bshells\.ts\b/g)||[]).length;
  const manual=(files.match(/\bpalette\.ts\b/g)||[]).length;
  const ranges=(files.match(/shells\.ts \(lines? \d+(?:-\d+)?\)/g)||[]).length;
  const excluded=(text.match(/\bexcluded\.ts\b|\bprivateFixtureMarker\b/g)||[]).length;
  const expected = context.every(s=>/^@[^\n]+\/(?:shells|palette|excluded)\.ts(?: \(lines? \d+(?:-\d+)?\))?$/.test(s));
  return {code,open,manual,excluded,ranges,clean:code==='inline'||expected};
}
createInterface({input:process.stdin}).on('line',line=>{
  let msg;
  try {msg=JSON.parse(line)} catch {process.exit(4)}
  const {id,method,params:p={}}=msg;
  if(id===undefined)return;
  const reply = result=>send({id,result});
  const missing = ()=>send({id,error:{code:-32602,message:'No fixture thread'}});
  switch(method){
    case 'initialize': return reply({codexHome:home,userAgent:'fixture/1',platformFamily:'unix',platformOs:'macos'});
    case 'account/read': return reply({account:{type:'chatgpt',email:'shell@example.invalid',planType:'plus'},requiresOpenaiAuth:true});
    case 'account/rateLimits/read':return reply({rateLimits:{primary:null,secondary:null,credits:null,planType:'plus'}});
    case 'getAuthStatus':return reply({authMethod:'chatgpt',authToken:null,requiresOpenaiAuth:true});
    case 'config/read':return reply({config:{model:models[0],model_provider:'openai',approval_policy:'never',web_search:'disabled'},origins:{},layers:[]});
    case 'configRequirements/read':return reply({requirements:null});
    case 'thread/list':return reply({data:[],nextCursor:null});
    case 'hooks/list':return reply({data:(p.cwds||[]).map(cwd=>({cwd,hooks:[],warnings:[],errors:[]}))});
    case 'skills/list':return reply({data:(p.cwds||[]).map(cwd=>({cwd,skills:[],errors:[]}))});
    case 'mcpServerStatus/list':return reply({data:[],nextCursor:null});
    case 'thread/loaded/list':return reply({data:[...threads.keys()],nextCursor:null});
    case 'model/list':
      append({kind:'catalog'});
      return reply({nextCursor:null,data:models.map((model,i)=>({model,id:model,displayName:i?'Tide':'Reef',
        description:'Offline example',hidden:false,upgrade:null,isDefault:i===0,
        supportedReasoningEfforts:[{reasoningEffort:'medium',description:'Standard'}],defaultReasoningEffort:'medium',
        inputModalities:['text'],supportsPersonality:false,additionalSpeedTiers:[],serviceTiers:[]}))});
    case 'thread/start':
    case 'thread/resume':{
      const resume=method==='thread/resume';
      const key=resume?p.threadId:randomUUID();
      const thread=resume?load(key):{id:key,sessionId:key,cwd:p.cwd||path.join(root,'Seashell'),ephemeral:!!p.ephemeral,
        model:p.model||models[0],modelProvider:p.modelProvider||'openai',preview:'',status:{type:'idle'},turns:[],
        createdAt:now(),updatedAt:now(),source:'appServer',path:null,cliVersion:'0.170.0',name:null,gitInfo:null,historyMode:'full',environments:[]};
      if(!thread)return missing();
      save(thread);
      append({kind:resume?'resume':'thread',key,model:safeModel(p.model),provider:p.modelProvider==='openai'});
      return reply({thread,model:thread.model,modelProvider:thread.modelProvider,cwd:thread.cwd,runtimeWorkspaceRoots:[thread.cwd],
        approvalPolicy:'never',approvalsReviewer:'user',reasoningEffort:'medium',sandbox:{type:'readOnly',networkAccess:false},
        disabledPluginIds:[],instructionSources:[]});
    }
    case 'thread/unsubscribe':return reply({status:'unsubscribed'});
    case 'thread/read':{
      const thread=load(p.threadId);return thread?reply({thread}):missing();
    }
    case 'turn/start':{
      const thread=load(p.threadId);
      const data=describe(p);
      append({kind:'turn',key:thread?.id,model:safeModel(p.model),...data});
      if(!thread)return missing();
      const tid=randomUUID(),itemId=randomUUID(),base={threadId:thread.id,turnId:tid};
      const turn={id:tid,status:'inProgress',items:[],itemsView:'full',error:null,startedAt:now(),completedAt:null,durationMs:null};
      reply({turn});
      setTimeout(()=>{
        notify('turn/started',{threadId:thread.id,turn});
        const item={id:itemId,type:'agentMessage',text:'',phase:'final_answer',memoryCitation:null};
        notify('item/started',{...base,item});
        item.text=answer(data.code);
        notify('item/agentMessage/delta',{...base,itemId,delta:item.text});
        notify('item/completed',{...base,item});
        Object.assign(turn,{status:'completed',items:[item],completedAt:now(),durationMs:300});
        thread.turns.push(turn);save(thread);
        notify('turn/completed',{threadId:thread.id,turn});
      },300);
      return;
    }
    default:
      append({kind:'unhandled',method:unanswered.find(name=>name===method)||'other'});
      return reply({});
  }
});
