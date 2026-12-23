'use strict';
const {Plugin,Modal,Notice,TFile,normalizePath,moment}=require('obsidian');
const http=require('http');
const crypto=require('crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const issue=(status,message)=>Object.assign(new Error(message),{status});
const taskPattern=/^(\s*(?:[-+*]|\d+[.)])\s+\[)([ xX])\](\s+)(.*)$/;

// Markdown checkbox lines outside code blocks and YAML frontmatter only.
function scanned(text){
  const lines=text.split(/\r?\n/),tasks=[],headings=[];let fence=null,yaml=lines[0]?.trim()==='---';
  for(let n=0;n<lines.length;n++){
    const line=lines[n]; if(yaml){if(n>0&&/^(---|\.\.\.)\s*$/.test(line))yaml=false;continue;}
    const fm=line.match(/^\s*(`{3,}|~{3,})/);if(fm){if(!fence)fence=fm[1];else if(fm[1][0]===fence[0]&&fm[1].length>=fence.length&&new RegExp('^\\s*'+fm[1]+'\\s*$').test(line))fence=null;continue;}
    if(fence)continue;
    const heading=line.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/);if(heading)headings.push({line:n,text:heading[1]});
    const m=line.match(taskPattern);if(m&&m[4].trim())tasks.push({id:hash(n+'\0'+m[4]).slice(0,24),line:n,text:m[4],done:m[2].toLowerCase()==='x'});
  }
  return {lines,tasks,headings,fence};
}
function state(text,day){return {day,revision:hash(text),tasks:scanned(text).tasks.map(({id,text,done})=>({id,text,done}))};}
function change(text,body){
  if(body.revision!==hash(text))throw issue(409,'The note changed. Refresh and try again.');
  const parsed=scanned(text),nl=text.includes('\r\n')?'\r\n':'\n';
  if(body.action==='toggle'){
    if(typeof body.id!=='string'||typeof body.done!=='boolean')throw issue(400,'Invalid task.');
    const task=parsed.tasks.find(t=>t.id===body.id);if(!task)throw issue(409,'Task no longer exists.');
    parsed.lines[task.line]=parsed.lines[task.line].replace(taskPattern,(_,prefix,old,space,label)=>prefix+(body.done?'x':' ')+']'+space+label);
  }else if(body.action==='add'){
    const label=typeof body.text==='string'?body.text.trim():'';
    if(!label||label.length>160||/[\r\n\u0000-\u001f]/.test(label))throw issue(400,'Enter a single task of 1-160 characters.');
    const other=parsed.headings.find(h=>['other','wallpaper tasks'].includes(h.text.trim().toLowerCase()));
    if(other)parsed.lines.splice(other.line+1,0,'- [ ] '+label);
    else {if(parsed.fence)throw issue(409,'The daily note has an unclosed code block. Close it before adding tasks.');while(parsed.lines.length&&parsed.lines.at(-1)==='')parsed.lines.pop();parsed.lines.push('','## Wallpaper tasks','- [ ] '+label,'');}
  }else throw issue(400,'Unsupported task action.');
  return parsed.lines.join(nl);
}

class TaskModal extends Modal {
  constructor(plugin){super(plugin.app);this.plugin=plugin;this.current=null;}
  onOpen(){this.titleEl.setText('Wallpaper tasks');const body=this.contentEl;body.empty();body.createEl('p',{text:'Add a task using your physical keyboard. It goes into today\'s daily note.'});this.input=body.createEl('input',{type:'text',placeholder:'New task:',attr:{maxlength:'160','aria-label':'New daily task'}});this.input.style.width='100%';const add=body.createEl('button',{text:'Add task',cls:'mod-cta'});add.style.marginTop='10px';const refresh=body.createEl('button',{text:'Refresh'});refresh.style.margin='10px';this.status=body.createEl('p',{attr:{role:'status'}});this.list=body.createDiv();const submit=async()=>{const label=this.input.value.trim();if(!label||!this.current)return;add.disabled=true;try{this.current=await this.plugin.mutate({action:'add',text:label,revision:this.current.revision});this.input.value='';this.render();this.status.setText('Added to today\'s note.');}catch(e){this.status.setText(e.message);await this.refresh();}finally{add.disabled=false;this.input.focus();}};add.addEventListener('click',submit);this.input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit();}});refresh.addEventListener('click',()=>this.refresh());this.refresh();this.input.focus();}
  async refresh(){try{this.current=await this.plugin.readState();this.render();this.status.setText(this.current.day);}catch(e){this.status.setText(e.message);this.current=null;this.list.empty();}}
  render(){this.list.empty();if(!this.current.tasks.length)this.list.createEl('p',{text:'No tasks today.'});for(const t of this.current.tasks){const row=this.list.createEl('label');row.style.display='flex';row.style.alignItems='center';row.style.gap='8px';row.style.padding='6px 0';const cb=row.createEl('input',{type:'checkbox'});cb.checked=t.done;row.createSpan({text:t.text});cb.addEventListener('change',async()=>{cb.disabled=true;try{this.current=await this.plugin.mutate({action:'toggle',id:t.id,done:cb.checked,revision:this.current.revision});this.render();}catch(e){this.status.setText(e.message);await this.refresh();}});}}
  onClose(){this.contentEl.empty();}
}

class WildsenSync extends Plugin {
  async onload(){
    // The vault is cloud-backed. Keep the pairing credential in this device's
    // Obsidian browser profile, not in a vault file or plugin data.json.
    this.storageKey='wildsen-wallpaper-sync-token-'+hash(this.app.vault.getName()).slice(0,12);
    let saved;try{saved=localStorage.getItem(this.storageKey);}catch{}
    this.config={token:/^[a-f0-9]{64}$/.test(saved||'')?saved:crypto.randomBytes(32).toString('hex'),port:17841};
    try{localStorage.setItem(this.storageKey,this.config.token);}catch{}
    this.addCommand({id:'pair-wallpaper',name:'Pair wallpaper with local code',callback:()=>this.pairingModal()});
    this.addCommand({id:'edit-tasks',name:'Open synchronized task editor',callback:()=>new TaskModal(this).open()});
    this.addRibbonIcon('list-checks','Wallpaper tasks',()=>new TaskModal(this).open());
    this.indicator=this.addStatusBarItem();this.indicator.setText('Wallpaper sync: starting');this.indicator.style.cursor='pointer';this.registerDomEvent(this.indicator,'click',()=>new TaskModal(this).open());
    this.server=http.createServer((req,res)=>this.handle(req,res));this.server.requestTimeout=5000;this.server.headersTimeout=5000;this.server.keepAliveTimeout=1000;this.server.on('error',e=>{this.indicator.setText('Wallpaper sync: unavailable');new Notice('Wallpaper sync could not start: '+e.code);});
    this.server.listen(this.config.port,'127.0.0.1',()=>{this.indicator.setText('Wallpaper sync: online');new Notice('Wildsen Wallpaper Sync is online.');});
  }
  pairingModal(){
    const modal=new Modal(this.app);modal.titleEl.setText('Pair local wallpaper');
    modal.contentEl.createEl('p',{text:'Enter the 64-character local pairing code. It is stored only in this device\'s Obsidian profile.'});
    const input=modal.contentEl.createEl('input',{type:'password',placeholder:'Pairing code',attr:{maxlength:'64','aria-label':'Local pairing code'}});
    input.style.width='100%';const submit=modal.contentEl.createEl('button',{text:'Pair wallpaper',cls:'mod-cta'});submit.style.marginTop='12px';
    const receiveStatus=modal.contentEl.createEl('p',{text:'Ready to receive a code from the wallpaper for two minutes. Confirm that the last 8 characters below match the wallpaper before pairing.',attr:{role:'status'}});
    let received=false;
    const receiver={expires:Date.now()+120000,accept:code=>{
      if(received)return false;
      received=true;input.value=code;receiveStatus.setText('Code received. Check the last 8 characters on the wallpaper: '+code.slice(-8)+'. Click Pair wallpaper only if they match.');
      return true;
    }};
    this.pairingReceiver=receiver;
    modal.onClose=()=>{if(this.pairingReceiver===receiver)this.pairingReceiver=null;input.value='';};

    const save=()=>{const code=input.value.trim();if(!/^[a-f0-9]{64}$/.test(code)){new Notice('Enter a valid 64-character pairing code.');return;}
      try{localStorage.setItem(this.storageKey,code);}catch{new Notice('Unable to store the pairing code locally.');return;}
      this.config.token=code;input.value='';modal.close();new Notice('Wallpaper paired on this PC.');};
    submit.addEventListener('click',save);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();save();}});modal.open();input.focus();
  }
  onunload(){this.pairingReceiver=null;if(this.server){this.server.close();this.server.closeAllConnections?.();this.server=null;}}
  async resolveToday(){
    let cfg={};try{cfg=JSON.parse(await this.app.vault.adapter.read(normalizePath(this.app.vault.configDir+'/daily-notes.json')));}catch{}
    const day=moment().format('YYYY-MM-DD'),filename=moment().format(typeof cfg.format==='string'&&cfg.format?cfg.format:'YYYY-MM-DD');
    const path=normalizePath((cfg.folder?cfg.folder+'/':'')+filename+'.md');let file=this.app.vault.getAbstractFileByPath(path);
    if(!(file instanceof TFile)){const matches=this.app.vault.getMarkdownFiles().filter(f=>f.basename===day);if(matches.length===1)file=matches[0];else throw issue(404,'Open today\'s daily note in Obsidian first.');}
    if(!(file instanceof TFile)||file.extension!=='md')throw issue(404,'Today\'s daily note is unavailable.');return {file,day};
  }
  async readState(){const {file,day}=await this.resolveToday();return state(await this.app.vault.read(file),day);}
  async mutate(body){const {file,day}=await this.resolveToday();if(body.day&&body.day!==day)throw issue(409,'The daily note changed. Refresh and try again.');const updated=await this.app.vault.process(file,text=>change(text,body));return state(updated,day);}
  async handle(req,res){
    const origin=req.headers.origin;const allowed=!origin||origin==='null';
    const send=(status,payload)=>{if(res.writableEnded)return;res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(payload));};
    if(!allowed||req.headers.host!==`127.0.0.1:${this.config.port}`)return send(403,{error:'Local requests only.'});
    if(origin==='null')res.setHeader('Access-Control-Allow-Origin','null');res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Private-Network','true');res.statusCode=204;return res.end();}
    // This unauthenticated endpoint accepts only a candidate code, never reads anything
    // and never changes credentials. It exists only while the user opens the pairing modal.
    if(req.method==='POST'&&req.url==='/pair-request'){
      const receiver=this.pairingReceiver;
      if(!receiver||Date.now()>receiver.expires)return send(409,{error:'Open the Obsidian pairing command first.'});
      if(!String(req.headers['content-type']||'').startsWith('application/json'))return send(415,{error:'JSON required.'});
      try{let raw='';for await(const chunk of req){raw+=chunk.toString('utf8');if(Buffer.byteLength(raw)>256){send(413,{error:'Request too large.'});req.destroy();return;}}
      const body=JSON.parse(raw);if(!body||typeof body.code!=='string'||!/^[a-f0-9]{64}$/.test(body.code))return send(400,{error:'Invalid pairing code.'});
      if(this.pairingReceiver!==receiver||Date.now()>receiver.expires||!receiver.accept(body.code))return send(409,{error:'Reopen the Obsidian pairing command to receive another code.'});
      return send(200,{received:true});
      }catch{return send(400,{error:'Invalid pairing request.'});}
    }
    const supplied=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+this.config.token);if(supplied.length!==expected.length||!crypto.timingSafeEqual(supplied,expected))return send(401,{error:'Not paired.'});
    try{
      if(req.method==='GET'&&req.url==='/tasks')return send(200,await this.readState());
      if(req.method==='POST'&&req.url==='/tasks'){
        if(!String(req.headers['content-type']||'').startsWith('application/json'))return send(415,{error:'JSON required.'});
        let raw='';for await(const chunk of req){raw+=chunk.toString('utf8');if(Buffer.byteLength(raw)>4096){send(413,{error:'Request too large.'});req.destroy();return;}}
        let body;try{body=JSON.parse(raw);}catch{return send(400,{error:'Invalid JSON.'});}if(!body||typeof body!=='object')return send(400,{error:'Invalid task action.'});
        return send(200,await this.mutate(body));
      }
      return send(404,{error:'Not found.'});
    }catch(e){return send(e.status||500,{error:e.status?e.message:'Could not access today\'s daily note.'});}
  }
}
module.exports=WildsenSync;
