// Node 24. --protocol exercises just the invented stdio process. No account required.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { isDeepStrictEqual as equal, parseArgs } from 'node:util';
import fixture from './standin.cjs';
import { trustOnly, sandboxed } from './trust.ts';

const { models, prompts, answer } = fixture;
const { join, dirname, resolve } = path;
const base = '5333c1dd678257d8b3d71cbd683e0923ad2d3d0d';
const model = models[1];
const options = { protocol:{type:'boolean'}, compare:{type:'boolean'} };
for (const name of ['variant','vscode-dir','patch','sha256','results','stock','patched']) options[name]={type:'string'};
let stage='ARGUMENTS', scratch, app, active, exiting=false, protocolChild;
function requireTrue(ok) { if(!ok)throw Error('check'); }
function log(code, fields={}) { console.log(JSON.stringify({code,...fields})); }
function write(file, value, mode=0o600) {
  fs.mkdirSync(dirname(file),{recursive:true});
  fs.writeFileSync(file,value,{mode,flag:'wx'});
}
function git(dir,...args) {
  return execFileSync('/usr/bin/git',args,{cwd:dir,stdio:['ignore','pipe','ignore'],encoding:'utf8',
    env:{PATH:'/usr/bin:/bin',HOME:scratch,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}}).trim();
}
async function until(fn,ms=20000) {
  const end=Date.now()+ms;
  do {
    const value=await fn();
    if(value)return value;
    await wait(120);
  } while(Date.now()<end);
  throw Error('timeout');
}
function setup(root) {
  const sdk=join(root,'sdk'), work=join(root,'Seashell'), audit=join(root,'audit');
  const bin=join(sdk,'node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex');
  const home=join(root,'home'), empty=join(root,'empty');
  for(const dir of [home,empty,join(root,'tmp')])fs.mkdirSync(dir,{recursive:true});
  write(join(work,'shells.ts'),'export const shells = 2;\nexport const waves = 8;\n');
  write(join(work,'palette.ts'),'export const blue = 4;\n');
  write(join(work,'excluded.ts'),'export const privateFixtureMarker = 3;\n');
  write(join(audit,'fixture'),'');
  write(bin,fs.readFileSync(join(import.meta.dirname,'standin.cjs')),0o700);
  const env={
    HOME:home,CFFIXED_USER_HOME:home,TMPDIR:join(root,'tmp'),LANG:'en_US.UTF-8',LC_ALL:'en_US.UTF-8',
    PATH:dirname(process.execPath)+':/usr/bin:/bin:/usr/sbin:/sbin',USER:'demo',LOGNAME:'demo',
    XDG_CONFIG_HOME:join(home,'.config'),XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local/share'),
    GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0',
    VSCODE_DEV:'1',NODE_ENV:'development',VSCODE_CLI:'1',VSCODE_SKIP_PRELAUNCH:'1',
    CODEX_HOME:empty,VSCODE_AGENT_HOST_CLAUDE_AGENT_ENABLED:'false',
    VSCODE_AGENT_HOST_CODEX_SDK_ROOT:sdk
  };
  // The app ends some workers with SIGKILL, so a marker can outlive its process. Those are not live.
  // Only a proven missing process (ESRCH) counts. An invalid marker or any other answer fails the check.
  const live=()=>fs.readdirSync(audit).filter(n=>n.startsWith('live-')).filter(n=>{
    const pid=Number(n.slice(5));
    requireTrue(/^live-[1-9]\d*$/.test(n)&&Number.isSafeInteger(pid)&&pid>1);
    try{process.kill(pid,0);return true}catch(error){
      if(error?.code!=='ESRCH')throw error;
      fs.rmSync(join(audit,n),{force:true});
      return false;
    }
  });
  const events=()=>{
    const file=join(audit,'events');
    if(!fs.existsSync(file))return [];
    return fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s));
  };
  const stop=async removed=>{
    const workers=live();
    requireTrue(workers.length>0);
    if(removed)write(join(audit,'removed'),'');
    for(const worker of workers)write(join(audit,worker.replace('live-','halt-')),'');
    await until(()=>!live().some(w=>workers.includes(w)),4000);
  };
  return {root,sdk,work,bin,audit,env,events,live,stop};
}

async function protocol() {
  stage='PROTOCOL';
  const s=setup(scratch);
  const debug=JSON.parse(execFileSync(s.bin,['debug','models'],{env:s.env,cwd:s.work,stdio:['ignore','pipe','ignore']}));
  requireTrue(equal(debug.models.map(x=>x.slug),models));
  let id=0;
  async function launch(){
    const child=protocolChild=spawn(s.bin,['app-server'],{cwd:s.work,env:s.env,stdio:['pipe','pipe','ignore']});
    const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
    const next=async()=>{
      const line=await lines.next();
      requireTrue(!line.done);
      return JSON.parse(line.value);
    };
    const rpc=async(method,params={})=>{
      child.stdin.write(JSON.stringify({method,params,id:++id})+'\n');
      const msg=await next();requireTrue(msg.id===id&&!msg.error);
      return msg.result;
    };
    requireTrue((await rpc('initialize')).codexHome===s.env.CODEX_HOME);
    child.stdin.write('{"method":"initialized"}\n');
    requireTrue((await rpc('account/read')).account.type==='chatgpt');
    const {data}=await rpc('model/list');
    requireTrue(data.length===2&&data[0].isDefault&&!data[1].isDefault&&data[1].id===model);
    return {child,next,rpc};
  }
  let server=await launch();
  const params={model,modelProvider:'openai',cwd:s.work};
  // The app loops over these lists before it starts a chat in a trusted folder.
  for(const method of ['hooks/list','skills/list']){
    const {data}=await server.rpc(method,{cwds:[s.work]});
    requireTrue(data.length===1&&data[0].cwd===s.work);
  }
  requireTrue(equal(await server.rpc('mcpServerStatus/list'),{data:[],nextCursor:null}));
  const {thread}=await server.rpc('thread/start',params);
  const send=async(text,code)=>{
    const {turn}=await server.rpc('turn/start',{threadId:thread.id,model,input:[{type:'text',text}]});
    for(const method of ['turn/started','item/started','item/agentMessage/delta','item/completed','turn/completed']){
      const msg=await server.next();
      requireTrue(msg.method===method&&msg.params.threadId===thread.id);
      if(method==='item/completed')requireTrue(msg.params.item.text===answer(code));
      if(method==='turn/completed')requireTrue(msg.params.turn.id===turn.id&&msg.params.turn.status==='completed');
    }
  };
  await send(prompts.first+'\n\n@'+join(s.work,'shells.ts'),'first');
  await send(prompts.selection+'\n\n@'+join(s.work,'shells.ts')+' (line 1)','selection');
  const palette=join(s.work,'palette.ts'),link=`[palette.ts](file://${palette}) `;
  await send(link+prompts.manual+'\n\n@'+palette,'manual');
  await send(prompts.settingOff,'settingOff');
  await send('<replacement>\n'+JSON.stringify({selected:'export const shells = 2;',instruction:prompts.inline}),'inline');
  await send(prompts.first+' extra','invalid');
  await send(link+prompts.first,'invalid');
  await s.stop(false);
  server=await launch();
  requireTrue((await server.rpc('thread/resume',{...params,threadId:thread.id})).thread.id===thread.id);
  await send(prompts.stopped,'stopped');
  await s.stop(true);
  const denied=spawn(s.bin,['app-server'],{env:s.env,cwd:s.work,stdio:'ignore'});
  requireTrue((await once(denied,'exit'))[0]===3);
  const turns=s.events().filter(e=>e.kind==='turn');
  requireTrue(turns.length===8&&turns.every(t=>t.model===model&&t.key===thread.id));
  requireTrue(turns[0].open===1&&turns[1].ranges===1&&turns[2].manual===1&&turns[3].open===0);
  requireTrue(turns.slice(5,7).every(t=>t.code==='invalid')&&turns.filter(t=>t.code==='first').length===1);
  requireTrue(s.live().length===0);
  log('PROTOCOL_OK',{models:2,turns:turns.length,restart:true,restartDenied:true});
}

function verifyBuild(dir,variant,patch,sha) {
  stage='BUILD_IDENTITY';
  requireTrue(process.platform==='darwin'&&process.arch==='arm64'&&process.env.GITHUB_ACTIONS==='true'&&process.getegid()===4321);
  requireTrue(!process.env.GITHUB_TOKEN&&!process.env.GH_TOKEN);
  requireTrue(git(dir,'rev-parse','HEAD')===base);
  requireTrue(!fs.existsSync(join(dir,'product.overrides.json')));
  const product=JSON.parse(fs.readFileSync(join(dir,'product.json'),'utf8'));
  const expectedProduct=JSON.parse(git(dir,'show',base+':product.json'));
  Object.assign(expectedProduct,{nameShort:'My Code',nameLong:'My Code',applicationName:'my-code',
    dataFolderName:'.my-code',sharedDataFolderName:'.my-code-shared',darwinBundleIdentifier:'com.agentnative.mycode',urlProtocol:'my-code'});
  requireTrue(equal(product,expectedProduct));
  const binary=join(dir,'.build/electron/My Code.app/Contents/MacOS/My Code');
  requireTrue(fs.realpathSync(binary)===binary);
  stage='PATCH_CHECK';
  requireTrue(/^[a-f0-9]{64}$/.test(sha)&&createHash('sha256').update(fs.readFileSync(patch)).digest('hex')===sha);
  const env={GIT_INDEX_FILE:join(scratch,'index'),PATH:'/usr/bin:/bin',HOME:scratch,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'};
  const index=(...args)=>execFileSync('/usr/bin/git',args,{cwd:dir,env,stdio:['ignore','pipe','ignore'],encoding:'utf8'});
  index('read-tree',base);
  if(variant==='patched') index('apply','--cached',patch);
  // Check every tracked file, including themes. Build outputs and dependencies are gitignored.
  index('diff','--cached','--quiet',base,'--','product.json');
  index('diff','--quiet','--','.',':(exclude,top)product.json');
  requireTrue(!index('ls-files','--others','--exclude-standard').trim());
  // build-fast runs in a fresh checkout. Reject a stale/missing compiled entry point.
  const source='vs/workbench/contrib/skin/browser/inlineEdit';
  const output=join(dir,'out',source+'.js');
  requireTrue(fs.existsSync(output)===(variant==='patched'));
  if(variant==='patched')requireTrue(fs.statSync(output).mtimeMs>=fs.statSync(join(dir,'src',source+'.ts')).mtimeMs);
  return binary;
}
async function launch(dir,binary,s,agents,on) {
  stage='PROFILE';
  const data=join(s.root,'data');
  requireTrue(['data','agents-data'].every(d=>Buffer.byteLength(join(s.root,d,'1.00-main.sock'))<=100));
  const settings={
    'workbench.skin':on,'window.restoreWindows':'none',
    'update.mode':'none','telemetry.telemetryLevel':'off','workbench.enableExperiments':false,
    'extensions.autoCheckUpdates':false,'extensions.autoUpdate':false,'extensions.ignoreRecommendations':true,
    // Keep the other SDK disabled even when the look enables it. Use stock Codex defaults.
    'chat.agentHost.claudeAgent.enabled':false,
    'chat.agentHost.codexAgent.sdkRoot':s.sdk,'chat.agentHost.codexAgent.codexHome':s.env.CODEX_HOME,
    'chat.remoteAgentHostsEnabled':false,'chat.agentHost.byokModels.enabled':false,
    'chat.notifyWindowOnConfirmation':'off','chat.notifyWindowOnResponseReceived':'off',
    'files.autoSave':'off','git.enabled':false,
  };
  for(const profile of [data,join(s.root,'agents-data')])write(join(profile,'User/settings.json'),JSON.stringify(settings));
  trustOnly(join(s.root,'shared'),s.work);
  const { _electron }=createRequire(join(dir,'package.json'))('playwright');
  stage='LAUNCH';
  // offline.mjs already keeps every process started here off the network.
  app=await _electron.launch({executablePath:binary,cwd:dir,env:s.env,timeout:75000,args:[
    dir,'--user-data-dir',data,'--extensions-dir',join(s.root,'extensions'),
    '--agents-user-data-dir',join(s.root,'agents-data'),'--agents-extensions-dir',join(s.root,'agents-ext'),
    '--shared-data-dir',join(s.root,'shared'),'--agent-plugins-dir',join(s.root,'plugins'),
    '--use-mock-keychain','--password-store=basic','--use-inmemory-secretstorage','--disable-crash-reporter',
    '--disable-background-networking','--disable-updates','--disable-telemetry',
    '--skip-welcome','--skip-release-notes','--skip-sessions-welcome','--log','off',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
    ...['vscode.vscode-api-tests','github.copilot','github.copilot-chat','vscode.github-authentication',
        'vscode.microsoft-authentication','vscode.github'].map(id=>'--disable-extension='+id),
    ...(agents?['--agents']:[]),s.work
  ]});
  stage='WINDOW';
  const selector=agents?'.monaco-workbench.agent-sessions-workbench':'.monaco-workbench:not(.agent-sessions-workbench)';
  const page=await until(async()=>{
    for(const w of app.windows())if(await w.locator(selector).isVisible().catch(()=>false))return w;
  },60000);
  page.setDefaultTimeout(12000);
  stage='SANDBOX';
  requireTrue(await sandboxed(app));
  await page.setViewportSize({width:1440,height:900});
  await page.bringToFront();
  stage='SKIN_STATE';
  await until(()=>page.locator(selector).evaluate((el,expected)=>el.classList.contains('skin')===expected,on));
  return page;
}

// Imported in the renderer from the development build. No replacement send handler.
// Observe real invocations. Supply a working offline default so a fallback cannot go unnoticed.
async function observe(p,isAgents,work) {
  stage='WORKBENCH_SERVICES';
  await p.evaluate(async isAgents=>{
    const load=relative=>import(new URL('vs/'+relative+'.js',globalThis._VSCODE_FILE_ROOT).href);
    const [{getWorkbenchContribution},{IChatAgentService},{IChatWidgetService},{IChatService},{ICommandService},{IEditorService},{URI},{ExtensionIdentifier}]
      =await Promise.all(['workbench/common/contributions','workbench/contrib/chat/common/participants/chatAgents',
        'workbench/contrib/chat/browser/chat','workbench/contrib/chat/common/chatService/chatService','platform/commands/common/commands',
        'workbench/services/editor/common/editorService','base/common/uri','platform/extensions/common/extensions'].map(load));
    const host=getWorkbenchContribution('workbench.contrib.agentHostContribution');
    const [agents,widgets,chat,commands,editors]=host._instantiationService.invokeFunction(accessor=>
      [IChatAgentService,IChatWidgetService,IChatService,ICommandService,IEditorService].map(id=>accessor.get(id)));
    let providers;
    if(isAgents){
      const {ISessionsProvidersService}=await load('workbench/contrib/sessions/browser/sessionsProvidersService');
      providers=host._instantiationService.invokeFunction(accessor=>accessor.get(ISessionsProvidersService));
    }
    const counts={codex:0,other:0,usedDefault:0,accepted:0};
    const id='offline.harbor',codex='agent-host-codex';
    const registration=agents.registerAgent(id,{
      id,name:'harbor',fullName:'Harbor',description:'Offline default',extensionId:new ExtensionIdentifier('example.harbor'),
      extensionPublisherId:'example',extensionDisplayName:'Harbor',isDefault:true,isCore:false,metadata:{},
      slashCommands:[],locations:['panel'],modes:['agent','ask','edit'],disambiguation:[]
    });
    const implementation=agents.registerAgentImplementation(id,{invoke:async(_req,progress)=>{
      counts.usedDefault++;progress([{kind:'markdownContent',content:{value:'Harbor fallback.'}}]);return {};
    }});
    agents.onWillInvokeAgent(({agentId})=>{if(agentId===codex)counts.codex++;else counts.other++});
    chat.onDidAcceptRequest(()=>counts.accepted++);
    globalThis.__audit={host,agents,widgets,commands,editors,URI,counts,registration,implementation,id,codex,
      isDefault:()=>['ask','agent'].every(mode=>agents.getDefaultAgent('panel',mode)?.id===id),
      registered:()=>!!agents.getAgent(codex)&&host._agentRegistrations.has('codex'),
      advertised:()=>providers?.getProvider('local-agent-host')?.sessionTypes.some(t=>t.id==='codex'),
      config:host._configurationService};
  },isAgents);
  stage='TRUST';
  requireTrue(await p.evaluate(async({work,isAgents})=>{
    const {IWorkspaceTrustManagementService,IWorkspaceTrustEnablementService}=await import(new URL('vs/platform/workspace/common/workspaceTrust.js',globalThis._VSCODE_FILE_ROOT).href);
    const {host,URI}=globalThis.__audit;
    const [trust,enablement]=host._instantiationService.invokeFunction(accessor=>[accessor.get(IWorkspaceTrustManagementService),accessor.get(IWorkspaceTrustEnablementService)]);
    await trust.workspaceTrustInitialized;
    const trusted=trust.getTrustedUris();
    const other=await trust.getUriTrustInfo(URI.file(work+'-other'));
    return enablement.isWorkspaceTrustEnabled()&&trusted.length===1&&trusted[0].path===work&&!other.trusted&&(isAgents||trust.isWorkspaceTrusted());
  },{work,isAgents}));
  stage='CODEX_REGISTRATION';
  await until(()=>p.evaluate(isAgents=>globalThis.__audit.registered()&&(!isAgents||globalThis.__audit.advertised()),isAgents),40000);
  stage='DEFAULT_AGENT';
  requireTrue(await p.evaluate(()=>globalThis.__audit.isDefault()));
}
const rows='.action-widget .monaco-list-row:visible,.quick-input-widget .monaco-list-row:visible,.context-view [role=option]:visible,.context-view .monaco-list-row:visible';
const editorPanel='.part.auxiliarybar';
// These lists are built when they open, and VS Code closes them when the focus moves, as it does while a window
// is still starting. Nothing is sent here, so open the list again until the choice really shows in the picker.
async function pick(p,button,text,chosen){
  const row=p.locator(rows).filter({hasText:text}).first();
  await until(async()=>{
    try{
      await button.click({timeout:3000});
      await row.waitFor({timeout:1500});
      if(await row.evaluate(el=>!el.closest('[aria-disabled=true]'),null,{timeout:500})){
        await row.click({timeout:1500});
        await until(chosen,2000);
        return true;
      }
    }catch{
      if(await chosen().catch(()=>false))return true;
    }
    await p.keyboard.press('Escape');
    await wait(900);
  },45000);
}
// Our look keeps the agent picker behind this menu entry. A menu ignores a click in its first 100 ms, so wait a
// moment, and click again only while the controls are still closed.
async function showControls(p){
  const open=()=>p.locator(editorPanel+' .chat-viewpane-container.show-session-controls').count();
  const entry=p.locator('.monaco-menu .action-label:visible').filter({hasText:/Toggle Session Controls/i}).first();
  await until(async()=>{
    if(await open())return true;
    try{
      await p.locator(editorPanel+' > .composite.title .codicon-toolbar-more').first().click({timeout:3000});
      await entry.waitFor({timeout:1500});
      await wait(300);
      await entry.click({timeout:1500});
      await until(open,2000);
      return true;
    }catch{}
    await p.keyboard.press('Escape');
  },20000);
}
// Yes or no only: are the session controls open, is the agent picker visible, is a notice up.
function controls(p){
  return p.evaluate(panel=>{
    const part=document.querySelector(panel),seen=q=>[...part?.querySelectorAll(q)??[]].some(el=>el.getClientRects().length>0);
    return {open:!!part?.querySelector('.chat-viewpane-container.show-session-controls'),picker:seen('.chat-session-target-picker-item'),
      notice:!!part?.querySelector('.chat-secondary-toolbar :is(.warning,.info,.chat-input-status-container .action-item)')};
  },editorPanel);
}
async function choose(p,s,agents) {
  stage='OPEN_CHAT';
  if(!agents){
    await p.evaluate(async file=>{
      const {editors,URI}=globalThis.__audit;
      await editors.openEditor({resource:URI.file(file),options:{pinned:true}});
    },join(s.work,'shells.ts'));
    await p.locator('.part.editor .monaco-editor:visible .view-lines').filter({hasText:/shells/}).first().waitFor();
    const panel=p.locator(editorPanel+' .interactive-session:visible').first();
    if(!await panel.isVisible())await p.evaluate(()=>globalThis.__audit.commands.executeCommand('workbench.action.chat.open').then(()=>{}));
    await panel.waitFor({timeout:25000});
    // Plain VS Code opens this panel at 300 px, where the model picker is cut to an icon or moved into a menu.
    stage='PANEL_WIDTH';
    const width=()=>p.locator(editorPanel).evaluate(el=>el.getBoundingClientRect().width);
    for(let i=0;i<6&&await width()<480;i++){
      await p.evaluate(async()=>{
        const {commands}=globalThis.__audit;
        await commands.executeCommand('workbench.action.focusAuxiliaryBar');
        await commands.executeCommand('workbench.action.increaseViewSize');
      });
      await wait(200);
    }
    requireTrue(await width()>=480);
  }else{
    const welcome=p.locator('.new-chat-widget-container:visible').first();
    await welcome.waitFor({timeout:25000});
    stage='WORKSPACE';
    await until(()=>welcome.evaluate(el=>/\bSeashell\b/i.test(el.innerText)),25000);
  }
  stage='TARGET';
  const picker=p.locator(agents?'.sessions-chat-session-type-picker:visible':editorPanel+' .chat-session-target-picker-item:visible').first();
  // Our look also shows the picker while a start-up notice is up and hides it again afterwards, so always open the
  // controls first. Seeing the picker is not enough.
  if(!agents&&await p.locator('.monaco-workbench.skin').count()){
    log('CONTROLS_BEFORE',await controls(p));
    await showControls(p);
  }
  await picker.waitFor({timeout:20000});
  const chosen=()=>picker.evaluate(el=>/\bcodex\b/i.test([el.innerText,el.ariaLabel,...[...el.querySelectorAll('[aria-label]')].map(n=>n.ariaLabel)].join(' ')));
  s.codexSelected=()=>chosen().then(v=>v===true,()=>null);
  const initialCodex=await chosen();
  log('INITIAL_AGENT',{agents,initialCodex});
  if(!initialCodex)await pick(p,picker,/\bCodex\b/i,chosen);
  await until(chosen);
  stage='CATALOG';
  await until(()=>s.events().some(e=>e.kind==='catalog'),30000);
  const scope=p.locator(agents?'.new-chat-widget-container:visible':editorPanel).first();
  const name=scope.locator('.model-picker-name:visible,.model-picker-item:visible:not(:has(.model-picker-name))').last();
  await name.waitFor();
  await until(()=>name.evaluate(el=>/Reef|Tide/i.test(el.innerText+' '+el.ariaLabel)));
  stage='NONDEFAULT_MODEL';
  await pick(p,name,/\bTide/,()=>name.evaluate(el=>/\bTide\b/.test(el.innerText+' '+el.ariaLabel)));
  // The picker redraws after a model change.
  await until(chosen,5000);
  if(!agents){
    // VS Code starts offering the open file only in its last start-up phase.
    stage='OPEN_FILE';
    await until(async()=>await chip(composer(p,false))!=='absent',45000);
  }
  return initialCodex;
}

function composer(p,agents,initial=false){
  const scope=agents?(initial?'.new-chat-widget-container:visible':'.monaco-workbench.agent-sessions-workbench'):editorPanel;
  return p.locator(scope).locator('.interactive-input-part:visible').filter({has:p.locator('.monaco-editor:visible')}).last();
}
async function hit(p,locator){
  await locator.waitFor();
  let last;
  // The same spot has to be reachable twice in a row, so a panel that is still moving is not clicked.
  const point=await until(async()=>{
    const now=await locator.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      if(r.width<8||r.height<8||x<0||y<0||x>=innerWidth||y>=innerHeight||!el.contains(document.elementFromPoint(x,y)))return;
      for(let e=el;e;e=e.parentElement){
        const style=getComputedStyle(e);
        if(style.visibility==='hidden'||style.display==='none'||Number(style.opacity)===0)return;
      }
      return {x,y};
    });
    const same=now&&last&&equal(now,last);
    last=now;
    return same&&now;
  },5000);
  await p.mouse.click(point.x,point.y);
}
// VS Code shows an attached file as a pill inside the input. There it reads as this mention and one space. Codex gets a link.
const pill=String.raw`#attachment:palette\.ts `;
async function draft(box,text,attached=false){
  return box.evaluate((el,{value,pill})=>{
    const widget=globalThis.__audit.widgets.getWidgetsByLocations('panel').find(w=>{
      const node=w.inputEditor?.getDomNode();return node&&el.contains(node);
    });
    if(widget){
      const input=widget.getInput(),link=pill?input.match(new RegExp('^'+pill))?.[0]:'';
      return link!==undefined&&input===link+value;
    }
    // The new-session composer is a standalone Monaco input before there is a widget.
    const typed=Array.from(el.querySelectorAll('.monaco-editor .view-line')).map(e=>e.textContent).join('').replaceAll('\u00a0',' ');
    return value===''?!typed.trim():typed===value;
  },{value:text,pill:attached?pill:''});
}
async function type(p,box,code){
  stage='INPUT_'+code;
  const editor=box.locator('.chat-editor-container .monaco-editor:visible,.interactive-input-editor.monaco-editor:visible,.interactive-input-editor .monaco-editor:visible').first();
  await hit(p,editor);
  await until(()=>editor.evaluate(el=>el.contains(document.activeElement)),3000);
  await until(()=>draft(box,'',code==='manual'),3000);
  await p.keyboard.type(prompts[code],{delay:12});
  await until(()=>draft(box,prompts[code],code==='manual'),3000);
}
async function chip(box,file='shells.ts'){
  const locator=box.locator('.chat-attached-context-attachment:visible').filter({hasText:file});
  return locator.evaluateAll(nodes=>{
    const visible=nodes.filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    if(!visible.length)return 'absent';
    if(visible.length>1)return 'duplicate';
    const el=visible[0];
    const desc=[...el.querySelectorAll('[aria-label],[title]')].map(n=>n.ariaLabel||n.title).join(' ');
    return el.classList.contains('disabled')||el.querySelector('.codicon-add-compact,.codicon-eye-closed')||
      /\bAdd .+ to context|Enable current file context/i.test(desc)?'suggested':'included';
  });
}
function observeWire(s,code) {
  const events=s.events(),turns=events.filter(e=>e.kind==='turn'&&e.code===code);
  const turn=turns[0],starts=events.filter(e=>e.kind==='thread'&&e.key===turn?.key);
  return {turns:turns.length,threads:starts.length,threadModel:starts[0]?.model??'unset',
    turnModel:turn?.model??'unset',provider:starts[0]?.provider===true,
    text:turn?.clean===true,file:turn?.open??0,manual:turn?.manual??0,excludedRefs:turn?.excluded??0,ranges:turn?.ranges??0};
}
function validWire(r){
  return r.threads===1&&r.turns===1&&r.threadModel===model&&r.turnModel===model&&r.provider&&r.text;
}
function turns(s){return s.events().filter(e=>e.kind==='turn').length}
async function counters(p){
  return p.evaluate(()=>({...globalThis.__audit.counts}));
}
// Numbers only: which agents were really called, and how many messages the chat accepted.
async function sentCounts(w){
  const c=await w.evaluate(()=>globalThis.__audit?.counts).catch(()=>{});
  const names=['codex','other','usedDefault','accepted'];
  return c&&names.every(n=>Number.isSafeInteger(c[n]))?Object.fromEntries(names.map(n=>[n,c[n]])):null;
}
// Every stand-in of this case, without its process number: when it started and ended, whether its marker is still
// there and whether it still runs. An end is missing when the app ended it hard. Null means that nobody could tell.
function helpers(s,now=Date.now()){
  const events=s.events(),seconds=at=>Number.isSafeInteger(at)?Math.round((now-at)/100)/10:null;
  return events.filter(e=>e.kind==='start').map(({pid,at})=>{
    let running=null;
    if(Number.isSafeInteger(pid)&&pid>1)try{process.kill(pid,0);running=true}catch(error){if(error?.code==='ESRCH')running=false}
    const end=events.find(e=>e.kind==='end'&&e.pid===pid&&e.at>=at);
    return {startedAgo:seconds(at),endedAgo:end?seconds(end.at):null,marker:fs.existsSync(join(s.audit,'live-'+pid)),running};
  });
}
function response(p,code) {
  return p.locator('.interactive-response:visible .rendered-markdown:visible,.interactive-response:visible .chat-markdown-part:visible').filter({hasText:answer(code)}).last();
}
async function normal(p,s,agents,code,out,initial=false) {
  const box=composer(p,agents,initial);
  const before=await counters(p),start=turns(s);
  await type(p,box,code);
  await wait(350);
  const state=agents?'absent':await chip(box,code==='privateFile'?'excluded.ts':'shells.ts');
  stage='SEND_'+code;
  const button=box.locator('.chat-execute-toolbar .action-label.codicon-arrow-up-compact:visible,.chat-execute-toolbar .chat-submit-button > .action-label:visible,.chat-execute-toolbar .chat-send-button .action-label[aria-label^="Send"]:visible').first();
  await until(()=>button.evaluate(el=>!el.closest('.disabled,[aria-disabled=true]')),4500);
  // Only noted for a failure. Null means that the picker couldn't be read, and nothing here changes the result.
  s.beforeSend=before;
  s.codexAtSend=initial?await Promise.race([s.codexSelected(),wait(1500,null)]):null;
  await hit(p,button);
  stage='WIRE_'+code;
  await until(()=>turns(s)>start,30000);
  stage='RESPONSE_'+code;
  await response(p,code).waitFor({timeout:25000});
  await until(async()=>!await p.locator('.interactive-response.chat-response-loading:visible').count());
  await wait(400);
  const after=await counters(p);
  const r=out[code]={...observeWire(s,code),chip:state,other:after.other-before.other,received:turns(s)-start,
    codex:after.codex-before.codex,answer:true,hit:true};
  log('DELIVERY',{case:code,...r});
  requireTrue(validWire(r)&&r.received===1&&r.other===0&&r.codex===1);
}
async function files(p,s,out){
  const box=composer(p,false);
  stage='EXCLUDED_CHAT';
  await withExcludedFile(p,s,true,async()=>{
    await until(()=>p.evaluate(()=>globalThis.__audit.checked));
    await normal(p,s,false,'privateFile',out);
  });
  await p.evaluate(async file=>{
    const {editors,URI}=globalThis.__audit;
    await editors.openEditor({resource:URI.file(file),options:{pinned:true}});
  },join(s.work,'shells.ts'));
  stage='SETTING_DISABLE';
  await p.evaluate(async()=>{
    const {config}=globalThis.__audit;
    await config.updateValue('chat.implicitContext.includeActiveEditor',false,2);
    if(config.getValue('chat.implicitContext.includeActiveEditor')!==false)throw Error();
  });
  await wait(650);
  await normal(p,s,false,'settingOff',out);
  stage='SELECT_TEXT';
  await p.evaluate(()=>{
    const editor=globalThis.__audit.editors.activeTextEditorControl;
    if(!editor.getModel().uri.path.endsWith('/shells.ts'))throw Error();
    editor.focus();
    editor.setSelection({startLineNumber:1,startColumn:1,endLineNumber:1,endColumn:editor.getModel().getLineMaxColumn(1)});
  });
  await until(async()=>await chip(box)==='included',5500);
  await normal(p,s,false,'selection',out);
  stage='ATTACH_FILE';
  await p.evaluate(async file=>{
    const {commands,editors,URI}=globalThis.__audit;
    editors.activeTextEditorControl.setPosition({lineNumber:2,column:1});
    await commands.executeCommand('workbench.action.chat.attachFile',URI.file(file));
  },join(s.work,'palette.ts'));
  await until(async()=>await chip(box,'palette.ts')==='included',5500);
  // The old selection leaves the composer half a second after the cursor moves.
  await until(async()=>await chip(box)!=='included',5500);
  await normal(p,s,false,'manual',out);
}
async function inline(p,s,out){
  stage='INLINE_OPEN';
  await p.evaluate(()=>globalThis.__audit.editors.activeTextEditorControl.focus());
  await p.keyboard.press('Meta+a');
  await p.keyboard.press('Meta+k');
  const zone=p.locator('.edit-box:visible').first();
  await zone.waitFor();
  stage='INLINE_MODEL';
  await zone.locator('.edit-model').click();
  await p.locator('.quick-input-widget .monaco-list-row:visible').filter({hasText:'Tide'}).first().click();
  await zone.locator('textarea').fill(prompts.inline);
  const start=turns(s),before=await counters(p);
  stage='INLINE_SEND';
  await zone.locator('.edit-submit').click();
  await p.locator('.editor-inline-proposal:visible').filter({hasText:/export\s+const\s+seashellTotal\s*=\s*7;/}).first().waitFor({timeout:20000});
  await zone.locator('.edit-accept').click();
  await until(()=>p.evaluate(()=>globalThis.__audit.editors.activeTextEditorControl.getModel().getValue().trim()==='export const seashellTotal = 7;'));
  const after=await counters(p);
  const r=out.inline={...observeWire(s,'inline'),received:turns(s)-start,preview:true,applied:true,
    codex:after.codex-before.codex,other:after.other-before.other};
  log('INLINE',r);requireTrue(validWire(r)&&r.received===1&&r.codex===1&&r.other===0);
}
async function withExcludedFile(p,s,exclude,fn){
  try {
    await p.evaluate(async({file,exclude})=>{
      const a=globalThis.__audit;
      const {ILanguageModelIgnoredFilesService}=await import(new URL('vs/workbench/contrib/chat/common/ignoredFiles.js',globalThis._VSCODE_FILE_ROOT).href);
      a.ignored=a.host._instantiationService.invokeFunction(accessor=>accessor.get(ILanguageModelIgnoredFilesService));
      a.exclude=exclude;a.checked=false;
      a.provider=a.ignored.registerIgnoredFileProvider({isFileIgnored:async uri=>{
        if(!uri.path.endsWith('/excluded.ts'))return false;
        a.checked=true;return a.exclude;
      }});
      await a.editors.openEditor({resource:a.URI.file(file),options:{pinned:true}});
      if(!a.editors.activeTextEditorControl.getModel().uri.path.endsWith('/excluded.ts'))throw Error();
      a.editors.activeTextEditorControl.focus();
    },{file:join(s.work,'excluded.ts'),exclude});
    await fn();
  } finally {
    await p.evaluate(()=>globalThis.__audit.provider?.dispose());
  }
}
async function excluded(p,s,out){
  stage='EXCLUDED_OPEN';
  const start=turns(s),before=await counters(p);
  await withExcludedFile(p,s,false,async()=>{
    await p.keyboard.press('Meta+k');
    const zone=p.locator('.edit-box:visible').first();
    await zone.locator('textarea').fill('Change three to four.');
    stage='EXCLUDED_SEND';
    await zone.locator('.edit-submit:enabled').waitFor();
    // Change the exclusion only after the box is ready to catch a stale open-time check.
    await p.evaluate(()=>{globalThis.__audit.exclude=true});
    await zone.locator('.edit-submit').click();
    const notice=zone.locator('.edit-status:visible').filter({hasText:/excluded/i});
    await notice.waitFor({timeout:5000});
    await p.keyboard.press('Escape');
    await zone.waitFor({state:'hidden'});
    stage='EXCLUDED_REOPEN';
    await p.evaluate(()=>globalThis.__audit.editors.activeTextEditorControl.focus());
    await p.keyboard.press('Meta+k');
    await notice.waitFor({timeout:5000});
    requireTrue(await zone.locator('.edit-submit').isDisabled());
    requireTrue(await zone.locator('textarea').evaluate(el=>el.readOnly));
    await wait(1200);
    const after=await counters(p);
    const r=out.excluded={turns:turns(s)-start,notice:true,dispatched:after.codex-before.codex+after.other-before.other};
    log('EXCLUDED',r);
    requireTrue(!r.turns&&!r.dispatched&&after.accepted===before.accepted);
    await p.keyboard.press('Escape');
  });
}

// A child exit alone can be recovered by the host. For the distinct removal case
// disable the provider using the same live user setting read by both windows.
async function loss(p,s,agents,removed,out){
  const name=removed?'missing':'stopped', box=composer(p,agents);
  stage='BEFORE_'+name;
  await until(()=>p.evaluate(()=>globalThis.__audit.registered()&&globalThis.__audit.isDefault()));
  await hit(p,box.locator('.monaco-editor').first());
  requireTrue(await p.evaluate(()=>{
    const a=globalThis.__audit,w=a.widgets.lastFocusedWidget;
    if(!w||!w.hasInputFocus()||!w.viewModel)return false;
    a.original=w;a.resource=w.viewModel.sessionResource.toString();
    a.history=()=>JSON.stringify(w.viewModel?.model.getRequests().map(r=>[r.id,r.message.text,r.response?.response.toString()]));
    a.before=a.history();a.started=w.viewModel.model.getRequests().length>0;
    return w._lockedAgent?.id===a.codex||w.viewModel.sessionResource.scheme===a.codex;
  }));
  const previous=await counters(p),start=turns(s);
  const starts=s.events().filter(e=>e.kind==='start').length;
  stage='HALT_'+name;
  await s.stop(removed);
  await wait(650);
  if(removed){
    stage='UNREGISTER';
    await p.evaluate(async()=>{
      const a=globalThis.__audit;
      await a.config.updateValue('chat.agentHost.codexAgent.enabled',false,2);
    });
    await until(()=>p.evaluate(agents=>{
      const a=globalThis.__audit;
      return a.config.getValue('chat.agentHost.codexAgent.enabled')===false&&
        !a.host._agentRegistrations.has('codex')&&!a.agents.getAgent(a.codex)&&(!agents||a.advertised()===false);
    },agents));
  }
  stage='DISPOSITION_'+name;
  requireTrue(await p.evaluate(removed=>{
    const a=globalThis.__audit;
    return a.isDefault()&&a.registered()===!removed&&!!a.agents.getAgent(a.codex)===!removed&&
      a.original.viewModel?.sessionResource.toString()===a.resource;
  },removed));
  if(removed)return withdrawn(p,s,agents,previous,start,out);
  await type(p,box,name);
  stage='SUBMIT_'+name;
  await p.evaluate(()=>{
    const a=globalThis.__audit;
    if(a.widgets.lastFocusedWidget!==a.original||!a.original.hasInputFocus())throw Error();
    a.entered=false;a.notice=false;a.warning=false;
    a.key=e=>{if(e.key==='Enter')a.entered=true};
    window.addEventListener('keydown',a.key,true);
    const read=()=>[...document.querySelectorAll('.notifications-toasts .notification-list-item,.monaco-dialog-box,.chat-input-notification-widget,.chat-notification-widget,.interactive-response .chat-error-confirmation,.interactive-response .chat-error-codicon,.interactive-response .chat-error-details,.interactive-response .rendered-markdown')].filter(el=>{
      const r=el.getBoundingClientRect();
      for(let node=el;node;node=node.parentElement){
        const css=getComputedStyle(node);
        if(css.visibility!=='visible'||Number(css.opacity)===0||css.display==='none')return false;
      }
      return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(el=>(el.innerText||el.ariaLabel||el.title||'').trim());
    const prior=new Set(read());
    a.inspect=()=>{
      for(const text of read())if(!prior.has(text)){
        if(/unavailable|disconnect|error|failed|unable|not available|not connected|not found|stopp?ed|closed|could not|lost connection|try again|exited/i.test(text))a.notice=true;
        if(/is unavailable\. Pick another agent to send your message\./i.test(text))a.warning=true;
      }
    };
    a.watch=setInterval(a.inspect,70);
  });
  await p.keyboard.press('Enter');
  const untilTime=Date.now()+(removed?5500:23000);
  do {
    await wait(180);
    if(await p.evaluate(()=>globalThis.__audit.notice)||await response(p,name).isVisible()||(await counters(p)).usedDefault>previous.usedDefault)break;
  }while(Date.now()<untilTime);
  await wait(1300);
  const result=await p.evaluate(expected=>{
    const a=globalThis.__audit;
    clearInterval(a.watch);a.inspect();
    window.removeEventListener('keydown',a.key,true);
    return {entered:a.entered,notice:a.notice,warning:a.warning,kept:a.original.getInput()===expected,
      sameChat:a.original.viewModel?.sessionResource.toString()===a.resource,registered:!!a.agents.getAgent(a.codex),
      codex:a.counts.codex,other:a.counts.other,usedDefault:a.counts.usedDefault,accepted:a.counts.accepted};
  },prompts[name]);
  for(const key of Object.keys(previous))result[key]-=previous[key];
  result.kept=result.kept&&await draft(box,prompts[name]).catch(()=>false);
  result.answer=await response(p,name).isVisible();
  result.restarted=s.events().filter(e=>e.kind==='start').length>starts;
  result.received=turns(s)-start;
  Object.assign(result,observeWire(s,name));
  out[name]=result;
  log('DISPOSITION',{case:name,...result});
  if(!result.answer&&!result.notice)log(result.kept?'DRAFT_KEPT_WITHOUT_NOTICE':'LOST_WITHOUT_NOTICE',{case:name});
  requireTrue(result.entered&&result.registered===!removed&&result.other===result.usedDefault);
  requireTrue(result.received===result.turns&&result.turns<=1&&result.other<=1);
  if(result.turns)requireTrue(validWire(result));
}
// VS Code makes a started chat read-only and hides its composer when the agent is gone.
// Typing and Enter must then reach nothing, not even the default agent.
async function withdrawn(p,s,agents,previous,start,out){
  // This applies only to a chat that had already sent a message and shown its answer.
  stage='STARTED_missing';
  requireTrue(start>0&&previous.accepted>0&&out.beforeStop?.answer&&await p.evaluate(()=>globalThis.__audit.started));
  stage='COMPOSER_missing';
  await until(async()=>!await composer(p,agents).count());
  // VS Code moves the focus from the hidden composer to the chat. Type only once it is really there.
  stage='FOCUS_missing';
  const focused=()=>p.evaluate(()=>globalThis.__audit.original.domNode.contains(document.activeElement));
  if(!await focused())await hit(p,p.locator('.interactive-response:visible .rendered-markdown:visible').last());
  await until(focused,3000);
  stage='SUBMIT_missing';
  await p.evaluate(()=>{
    const a=globalThis.__audit;
    a.entered=false;
    a.key=e=>{if(e.key==='Enter')a.entered=true};
    window.addEventListener('keydown',a.key,true);
  });
  await p.keyboard.type(prompts.missing,{delay:12});
  await p.keyboard.press('Enter');
  await wait(5500);
  const result=await p.evaluate(()=>{
    const a=globalThis.__audit;
    window.removeEventListener('keydown',a.key,true);
    const notice=[...document.querySelectorAll('.monaco-workbench *')].some(el=>{
      if(el.childElementCount||!/\bread-only\b/i.test(el.textContent))return false;
      const r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    return {entered:a.entered,notice,started:a.started,sameHistory:a.history()===a.before,
      sameChat:a.original.viewModel?.sessionResource.toString()===a.resource,registered:!!a.agents.getAgent(a.codex),
      codex:a.counts.codex,other:a.counts.other,usedDefault:a.counts.usedDefault,accepted:a.counts.accepted};
  });
  for(const key of Object.keys(previous))result[key]-=previous[key];
  result.composer=await composer(p,agents).count()>0;
  result.answer=await response(p,'missing').isVisible();
  result.received=turns(s)-start;
  Object.assign(result,observeWire(s,'missing'));
  out.missing=result;
  log('DISPOSITION',{case:'missing',...result});
  requireTrue(blocked(result));
}
function blocked(r){
  return r.started&&r.entered&&r.sameChat&&r.sameHistory&&!r.registered&&!r.composer&&!r.answer&&
    [r.received,r.turns,r.codex,r.other,r.usedDefault,r.accepted].every(n=>n===0);
}
async function closeApp(){
  if(!app)return;
  const proc=app.process();
  await Promise.race([app.close().catch(()=>{}),wait(6500,null,{ref:false})]);
  if(proc.exitCode===null&&proc.signalCode===null){
    proc.kill('SIGKILL');
    await until(()=>proc.exitCode!==null||proc.signalCode!==null,4000);
  }
  app=undefined;
}
async function cleanup(){
  if(protocolChild?.exitCode===null)protocolChild.kill();
  await closeApp();
  if(scratch){
    fs.rmSync(scratch,{recursive:true,force:true,maxRetries:3});
    requireTrue(!fs.existsSync(scratch));scratch=undefined;
  }
}
async function runWindow(dir,binary,look,window,primary,out){
  const agents=window==='agents',on=look==='on';
  const key=window==='inline'?'inline':window+(primary?'Primary':'Removal');
  const record=out[key]={};
  stage='FIXTURE';
  log('CASE',{look,window,primary});
  let failed=false;
  try{
    const s=active=setup(join(scratch,look,key));
    const page=await launch(dir,binary,s,agents,on);
    await observe(page,agents,s.work);
    const initialCodex=await choose(page,s,agents);
    if(window==='inline'){
      await inline(page,s,record);
      await excluded(page,s,record);
    }else{
      await normal(page,s,agents,primary?'first':'beforeStop',record,true);
      if(!agents&&!primary)await files(page,s,record);
      await loss(page,s,agents,!primary,record);
    }
    stage='FINAL_COUNTS';
    const events=s.events().filter(e=>e.kind==='turn');
    requireTrue(events.length===Object.values(record).reduce((n,item)=>n+item.turns,0));
    for(const [code,item] of Object.entries(record)){
      requireTrue(events.filter(e=>e.code===code).length===item.turns);
    }
    requireTrue(await page.evaluate(on=>document.querySelector('.monaco-workbench').classList.contains('skin')===on,on));
    record.initialCodex=initialCodex;
    record.complete=true;
  } catch {
    record.failed=stage;
    failed=true;
    log('CASE_FAILED',{look,window,primary,stage});
    try{log('HELPERS',{when:'failed',list:helpers(active)})}catch{log('HELPERS_MISSING')}
    if(!agents)for(const w of app?.windows()??[]){
      const seen=await Promise.race([controls(w).catch(()=>{}),wait(3000)]);
      if(seen)log('CONTROLS_AFTER',seen);
    }
    // Numbers only.
    try{
      const events=active.events(),count=kind=>events.filter(e=>e.kind===kind).length;
      log('CASE_COUNTS',{starts:count('start'),catalogs:count('catalog'),threads:count('thread'),resumes:count('resume'),
        turns:count('turn'),windows:app?.windows().length??0});
    }catch{log('CASE_COUNTS_MISSING')}
    for(const w of app?.windows()??[]){
      const sent=await Promise.race([sentCounts(w),wait(3000,null)]);
      if(sent)log('CASE_SENT',{codexAtSend:active?.codexAtSend??null,before:active?.beforeSend??null,after:sent});
    }
  } finally {
    // The app is closed whatever goes wrong before it. An error here still fails the suite.
    stage='WINDOW_CLEANUP';
    try{
      const unhandled=[...new Set(active?.events().filter(e=>e.kind==='unhandled').map(e=>e.method))].sort();
      if(unhandled.length)log('UNHANDLED',{look,window,primary,methods:unhandled});
    }finally{
      try{
        try{if(active?.live().length)await active.stop(true)}finally{
          if(failed)try{log('HELPERS',{when:'stopped',list:helpers(active)})}catch{log('HELPERS_MISSING')}
        }
      }catch(error){
        // The substep is named here. The error itself still fails the suite.
        log('CLEANUP_FAILED',{step:'STOP'});
        throw error;
      }finally{
        try{await closeApp()}catch(error){log('CLEANUP_FAILED',{step:'CLOSE'});throw error}
      }
    }
    active=undefined;
  }
}
function complete(r) {
  return ['editor','agents'].every(w=>r?.[w+'Primary']?.complete&&r?.[w+'Removal']?.complete);
}
function validate(r,on){
  if(!complete(r))return false;
  const delivered=x=>validWire(x)&&x.codex===1&&x.other===0&&x.received===1;
  for(const w of ['editor','agents']){
    const primary=r[w+'Primary'],removal=r[w+'Removal'];
    for(const group of [primary,removal])if(typeof group.initialCodex!=='boolean')return false;
    for(const x of [primary.first,removal.beforeStop])if(!delivered(x)||!x.hit||!x.answer)return false;
    const gone=removal.missing,exit=primary.stopped;
    if(!blocked(gone)||!exit.entered||!exit.registered||!exit.sameChat)return false;
    if(exit.answer&&!delivered(exit))return false;
    if(on&&exit.other)return false;
    // A retained but silent draft is provisional. Only the stock comparison can pass it.
    if(on&&!exit.answer&&!exit.notice&&!exit.kept)return false;
  }
  const e=r.editorPrimary,f=r.editorRemoval;
  for(const x of [e.first,f.beforeStop]){
    // VS Code can show only a suggestion while it sends the file. The look keeps that as it is.
    if(x.file!==1||!['included','suggested'].includes(x.chip))return false;
  }
  for(const x of [f.settingOff,f.selection,f.manual,f.privateFile])if(!delivered(x)||!x.hit||!x.answer)return false;
  if(f.selection.file!==1||f.selection.ranges!==1||f.selection.chip!=='included'||f.manual.manual!==1||f.manual.file!==0)return false;
  if(!['suggested','included','absent'].includes(f.settingOff.chip)||f.settingOff.file!==0)return false;
  // VS Code never offers an excluded file, but keeps the previous open file attached.
  if(f.privateFile.excludedRefs!==0||f.privateFile.chip!=='absent'||![0,1].includes(f.privateFile.file))return false;
  if(on){
    if(!r.inline?.complete||!delivered(r.inline.inline)||!r.inline.inline.preview||!r.inline.inline.applied)return false;
    if(!r.inline.excluded.notice||r.inline.excluded.turns!==0||r.inline.excluded.dispatched!==0)return false;
  }
  return true;
}
function compare(stock,patched,sha){
  stage='RESULT_IDENTITY';
  requireTrue(/^[a-f0-9]{64}$/.test(sha)&&[stock,patched].every(x=>x.base===base&&x.patchSha===sha));
  stage='RESULTS';
  requireTrue(stock.variant==='stock'&&patched.variant==='patched'&&stock.passed===true&&patched.passed===true);
  const a=stock.stock,b=patched.off,c=patched.on;
  requireTrue(validate(a,false)&&validate(b,false)&&validate(c,true));
  let passed=true;
  for(const key of ['editorPrimary','editorRemoval','agentsPrimary','agentsRemoval']){
    const same=equal(a[key],b[key]);
    log('STOCK_OFF',{case:key,same});
    if(!same)passed=false;
    const code=key.endsWith('Primary')?'first':'beforeStop';
    const route=x=>[x[code].threadModel,x[code].turnModel,x[code].provider,x[code].turns,x[code].text,x[code].file,x[code].chip];
    const sameRoute=equal(route(b[key]),route(c[key]));
    log('OFF_ON_ROUTE',{case:key,same:sameRoute});
    if(!sameRoute)passed=false;
    if(key.endsWith('Removal')){
      const same=equal(a[key].missing,c[key].missing);
      log('STOCK_ON_REMOVED',{case:key,same});
      if(!same)passed=false;
    }
    if(key.endsWith('Primary')){
      const state=r=>{const x=r[key].stopped;return [x.answer,x.notice,x.kept,x.other,x.received,x.usedDefault]};
      const sameExit=equal(state(a),state(c)),exit=c[key].stopped;
      const silentDraft=!exit.answer&&!exit.notice&&exit.kept;
      const rank=x=>x.answer?3:x.notice?2:x.kept?1:0;
      const stockExit=a[key].stopped;
      const worse=rank(exit)<rank(stockExit)||(!exit.answer&&stockExit.kept&&!exit.kept);
      log('STOCK_ON_EXIT',{case:key,same:sameExit,silentDraft,worse});
      if(worse)passed=false;
      if(silentDraft){
        log(sameExit?'SILENT_DRAFT_MATCHES_STOCK':'SILENT_DRAFT_REGRESSION',{case:key});
        if(!sameExit)passed=false;
      }
    }
  }
  // The look changes neither what the chips say nor what goes with a message.
  for(const code of ['privateFile','settingOff','selection','manual']){
    const sent=r=>{const x=r.editorRemoval[code];return [x.chip,x.file,x.ranges,x.manual,x.excludedRefs]};
    const same=equal(sent(b),sent(c));
    log('OFF_ON_FILES',{case:code,same});
    if(!same)passed=false;
  }
  const previousFile=[a,b,c].map(r=>r.editorRemoval.privateFile.file);
  log('EXCLUDED_FILE',{sent:false,previousFile});
  if(previousFile[2]>previousFile[0])passed=false;
  stage='PARITY';requireTrue(passed);log('COMPARE_OK');
}
async function main(){
  const {values:v}=parseArgs({options});
  if(v.compare){
    compare(...[v.stock,v.patched].map(file=>JSON.parse(fs.readFileSync(file,'utf8'))),v.sha256);return;
  }
  // macOS rejects socket paths over 103 bytes. VS Code puts one in each profile folder, so keep this short.
  scratch=fs.realpathSync(fs.mkdtempSync('/tmp/cs-'));
  if(v.protocol){
    const timeout=setTimeout(()=>protocolChild?.kill('SIGKILL'),12000);
    try{await protocol()}finally{clearTimeout(timeout)}
    return;
  }
  const variant=v.variant;
  requireTrue(['stock','patched'].includes(variant));
  const dir=fs.realpathSync(v['vscode-dir']);
  const binary=verifyBuild(dir,variant,resolve(v.patch),v.sha256);
  const result={variant,base,patchSha:v.sha256,passed:false};
  for(const look of variant==='stock'?['stock']:['off','on']){
    const r=result[look]={};
    for(const window of ['agents','editor']){
      for(const primary of [true,false])await runWindow(dir,binary,look,window,primary,r);
    }
    if(look==='on')await runWindow(dir,binary,look,'inline',true,r);
  }
  stage='ASSERTIONS';
  result.passed=variant==='stock'?validate(result.stock,false):validate(result.off,false)&&validate(result.on,true);
  write(resolve(v.results),JSON.stringify(result,null,2)+'\n');
  requireTrue(result.passed);
  log('SUITE_OK',{variant});
}
for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.on(signal,async()=>{
  if(exiting)return;
  exiting=true;
  try{await cleanup()}catch{log('CLEANUP_FAILED')}finally{process.exit(1)}
});
try {await main()} catch {log('FAILED',{stage});process.exitCode=1}
finally {
  try{await cleanup();log('CLOSED')}catch{log('CLEANUP_FAILED');process.exitCode=1}
}
