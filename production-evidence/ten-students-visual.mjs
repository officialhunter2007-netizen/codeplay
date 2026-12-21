import { chromium } from '/root/codeplay/node_modules/@playwright/test/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
const env={};for(const line of fs.readFileSync('/root/codeplay/.env','utf8').split('\n')){if(!line||line.trim().startsWith('#')||!line.includes('='))continue;const i=line.indexOf('=');env[line.slice(0,i).trim()]=line.slice(i+1).trim();}
const base='https://vmi3256829.tail12d9a5.ts.net';
const outDir='/root/codeplay/test-results/ten-students';
fs.mkdirSync(outDir,{recursive:true});
const include=(body)=>`#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const P={alham:env.CODEPLAY_ALHAM_PASSWORD,azzam:env.CODEPLAY_AZZAM_PASSWORD,amr:env.CODEPLAY_AMR_PASSWORD};
const students=[
 {key:'s01',acct:'alham',name:'نور',width:1366,height:768,question:'لماذا نكتب include <iostream>؟',question2:'ما وظيفة الفاصلة المنقوطة؟',
  bad:include('    Cout << "مر"حبا"'), fixed:include('    cout << "مرحبا";')},
 {key:'s02',acct:'azzam',name:'يوسف',width:1366,height:768,question:'ما معنى cout؟',question2:'ما وظيفة endl؟',
  bad:include('    cout >> "مرحبا"\n    int x = "5";'), fixed:include('    cout << "مرحبا" << endl;\n    int x = 5;')},
 {key:'s03',acct:'amr',name:'سارة',width:1366,height:768,question:'لماذا الفاصلة العربية خطأ؟',question2:'هل غيرت الكلمة بشكل صحيح؟',
  bad:include('    cout << “مرحبا”؛'), fixed:include('    cout << "سارة";')},
 {key:'s04',acct:'alham',name:'عمر',width:1366,height:768,question:'ما وظيفة main؟',question2:'هل انتهى البرنامج بنجاح؟',
  bad:include('    cout << "سلام";\n    if (true) {\n        cout << "داخل";'), fixed:include('    cout << "عمر";')},
 {key:'s05',acct:'azzam',name:'ليلى',width:1366,height:768,question:'ما معنى القسمة على صفر؟',question2:'كيف أتجنب توقف البرنامج؟',
  bad:include('    int x = 10;\n    cout << x / 0;'), fixed:include('    cout << "ليلى";')},
 {key:'s06',acct:'amr',name:'محمد',width:390,height:844,question:'ما معنى cout؟',question2:'لماذا ظهر خطأ في السطر 5؟',
  bad:include('    Cout << "عم"مرو"'), fixed:include('    cout << "محمد";')},
 {key:'s07',acct:'alham',name:'هدى',width:390,height:844,question:'لماذا الفاصلة العربية لا تعمل؟',question2:'ما معنى endl؟',
  bad:include('    cout << “مرحبا”؛'), fixed:include('    cout << "هدى";')},
 {key:'s08',acct:'azzam',name:'كريم',width:390,height:844,question:'ما وظيفة علامات التنصيص؟',question2:'هل الكود صحيح الآن؟',
  bad:include('    cout << "مرحبا;\n    cout << "كريم"؛'), fixed:include('    cout << "كريم";')},
 {key:'s09',acct:'amr',name:'ريم',width:360,height:640,question:'ما معنى main()؟',question2:'لماذا التصقت الرسالة؟',
  bad:include('    Cout << "مر"حبا"'), fixed:include('    cout << "ريم";')},
 {key:'s10',acct:'alham',name:'علي',width:360,height:640,question:'ما الفرق بين << و >>؟',question2:'كم مرة يجب أن نشغل البرنامج؟',
  bad:include('    cout >> "علي"\n    int n = "3";'), fixed:include('    cout << "علي";')},
];
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP vmi3256829.tail12d9a5.ts.net 185.40.234.172']});
const results=[];
for(const st of students){
 const mobile=st.width<1024;
 const context=await browser.newContext({viewport:{width:st.width,height:st.height},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
 const lp=await context.newPage(); await lp.goto(base+'/',{waitUntil:'domcontentloaded'});
 const login=await lp.evaluate(async(password)=>{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({password})});return r.json();},P[st.acct]);
 await lp.close();
 const page=await context.newPage();
 const api=[]; const errors=[];
 page.on('pageerror',e=>errors.push('pageerror:'+e.message.slice(0,200)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('401'))errors.push('console:'+m.text().slice(0,200));});
 page.on('response',async r=>{if(r.url().includes('/api/'))api.push(r.url().replace(base,''));});
 const id=login.user.id;
 await page.addInitScript(({id,name})=>{localStorage.clear();localStorage.setItem(`codeplay-progress-v1::${id}`,JSON.stringify({state:{studentName:name,studentCard:{level:'steady'}},version:3}));localStorage.setItem(`codeplay-welcome-seen::${id}`,'true');localStorage.setItem('codeplay-active-reviewer',id);},{id,name:st.name});
 const rec={student:st.key,name:st.name,device:`${st.width}x${st.height}`,turns:[],errors};
 const measure=()=>page.evaluate(()=>{
  const R=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const r=el.getBoundingClientRect();const cs=getComputedStyle(el);return{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom),r:Math.round(r.right),sh:el.scrollHeight,ch:el.clientHeight,sw:el.scrollWidth,cw:el.clientWidth,disp:cs.display};};
  const onScreen=el=>{const r=el.getBoundingClientRect();if(r.width<=0||r.height<=0||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false;for(let n=el;n;n=n.parentElement){const cs=getComputedStyle(n);if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)<=0.05)return false;}const cx=r.left+r.width/2,cy=r.top+r.height/2;const top=document.elementFromPoint(cx,cy);return !!top&&(top===el||el.contains(top)||top.contains(el));};
  const small=Array.from(document.querySelectorAll('button')).filter(el=>onScreen(el)&&!el.closest('.reviewer-session-bar')).map(el=>{const r=el.getBoundingClientRect();return{cls:String(el.className).slice(0,40),w:Math.round(r.width),h:Math.round(r.height),text:(el.getAttribute('aria-label')||el.textContent||'').trim().slice(0,24)};}).filter(x=>x.w<40||x.h<40);
  const cards=document.querySelectorAll('.learning-card').length;
  const sheet=document.querySelector('.teacher-layer.coach-shell');
  return {vw:innerWidth,vh:innerHeight,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,overflowX:document.documentElement.scrollWidth>innerWidth+1,sheetClass:sheet?.className,
   rects:{editor:R('.editor-panel'),output:R('.output-panel'),coach:R('.teacher-layer.coach-shell'),conversation:R('.coach-conversation'),message:R('.teacher-message'),actions:R('.coach-actions'),ask:R('.coach-ask'),input:R('#ramez-question'),run:R('.run-button'),reset:R('.reset-code-button'),back:R('.lesson-back'),next:R('.teacher-next'),toggle:R('.coach-sheet-toggle')},
   cards,small,completed:Boolean(document.querySelector('.completion-backdrop')),
   inputVisible:!!(document.querySelector('#ramez-question')&&onScreen(document.querySelector('#ramez-question'))),
   msg:document.querySelector('.teacher-message')?.getAttribute('data-decision-message')??'',
   editor:Array.from(document.querySelectorAll('.cm-line')).map(e=>e.textContent??'').join('\n'),
   output:document.querySelector('.output-panel:not(.reference-output-panel)')?.textContent?.slice(0,220)??'',
  };});
 const ensureExpanded=async()=>{
  if(!mobile)return;
  const cls=await page.locator('.teacher-layer.coach-shell').getAttribute('class');
  if(cls?.includes('is-sheet-expanded'))return;
  const conv=await page.locator('.coach-conversation').boundingBox();
  if(!conv||conv.height===0||!(await page.locator('.coach-conversation').isVisible())){
    await page.locator('.coach-collapsed-copy').click();
  }else{
    await page.locator('.coach-sheet-toggle').click();
  }
  await page.waitForTimeout(350);
 };
 const ensurePeek=async()=>{
  if(!mobile)return;
  const cls=await page.locator('.teacher-layer.coach-shell').getAttribute('class');
  if(cls?.includes('is-sheet-expanded')){ await page.locator('.coach-sheet-toggle').click(); await page.waitForTimeout(350); }
 };
 const waitTurn=async(trigger,fn,{expandAfter=false}={})=>{
  const rp=page.waitForResponse(r=>r.url().endsWith('/api/teacher/drive')&&r.request().method()==='POST',{timeout:50000});
  await fn();
  const data=await (await rp).json();
  await page.waitForFunction((m)=>{const el=document.querySelector('.teacher-message');return el?.getAttribute('aria-busy')==='false'&&(el.getAttribute('data-decision-message')??'')===m;},data.message,{timeout:20000});
  await page.waitForTimeout(450);
  const pre=await measure();
  if(expandAfter&&mobile&&!pre.completed) await ensureExpanded();
  const dom=pre.completed?pre:await measure();
  const turn={trigger,message:data.message,emotion:data.emotion,actions:data.actions??[],usage:data.usage,fallback:Boolean(data.fallback),dom};
  rec.turns.push(turn);
  await page.screenshot({path:path.join(outDir,`${st.key}-${String(rec.turns.length).padStart(2,'0')}-${trigger}.png`),fullPage:true});
  return turn;
 };
 const setCode=async(code)=>{
  await ensurePeek();
  await page.waitForFunction(()=>document.querySelector('.teacher-message')?.getAttribute('aria-busy')==='false',null,{timeout:20000});
  await page.locator('.cm-content').click(); await page.keyboard.press('Control+A'); await page.keyboard.insertText(code); await page.waitForTimeout(200);
 };
 const ask=async(trigger,question)=>waitTurn(trigger,async()=>{
  if(mobile) await ensureExpanded();
  const input=page.locator('#ramez-question'); await input.fill(question); await input.press('Enter');
 });
 try{
  const startP=page.waitForResponse(r=>r.url().endsWith('/api/teacher/drive')&&r.request().method()==='POST',{timeout:50000});
  await page.goto(`${base}/?s=${st.key}-${Date.now()}#lesson`,{waitUntil:'domcontentloaded'});
  const startData=await (await startP).json();
  await page.waitForFunction((m)=>{const el=document.querySelector('.teacher-message');return el?.getAttribute('aria-busy')==='false'&&(el.getAttribute('data-decision-message')??'')===m;},startData.message,{timeout:20000});
  await page.waitForTimeout(450);
  const startDom=await measure();
  rec.turns.push({trigger:'start',message:startData.message,emotion:startData.emotion,actions:startData.actions??[],usage:startData.usage,dom:startDom});
  await page.screenshot({path:path.join(outDir,`${st.key}-01-start.png`),fullPage:true});
  await ask('question',st.question);
  await setCode(st.bad);
  await waitTurn('run-bad',async()=>{ await page.locator('.run-button').click(); },{expandAfter:true});
  if(rec.turns.at(-1).fallback) throw new Error('fallback_on_bad');
  await setCode(st.fixed);
  await waitTurn('run-fixed',async()=>{ await page.locator('.run-button').click(); },{expandAfter:true});
  if(rec.turns.at(-1).fallback) throw new Error('fallback_on_fixed');
  if(!rec.turns.at(-1).dom.completed){
    await ask('question2',st.question2);
    if(rec.turns.at(-1).fallback) throw new Error('fallback_on_question2');
  }
  rec.api={drive:api.filter(u=>u.includes('/api/teacher/drive')).length,director:api.filter(u=>u.includes('/api/director')).length,hiddenFix:api.filter(u=>u.includes('/api/teacher/hidden-fix')).length,execute:api.filter(u=>u.includes('/api/execute')).length};
 }catch(error){rec.error=String(error).slice(0,500); try{rec.snapshot=await measure();}catch{}}
 // layout evaluation
 const turnDoms=rec.turns.map(t=>t.dom).filter(Boolean);
 rec.checks={
  horizontalOverflow:turnDoms.some(d=>d.overflowX),
  cards:turnDoms.reduce((n,d)=>n+(d.cards||0),0),
  smallTouchTargets:Array.from(new Set(turnDoms.flatMap(d=>d.small||[]).map(x=>`${x.cls}:${x.w}x${x.h}(${x.text})`))).slice(0,8),
  mobileActionsVisible:mobile?turnDoms.every(d=>!d.rects?.coach||!d.rects?.actions||d.rects.actions.b<=d.rects.coach.b+1):true,
  coachContentClipped:turnDoms.some(d=>d.rects?.coach&&d.rects.coach.sh>d.rects.coach.ch+2 && /is-sheet-peek|is-sheet-expanded/.test(d.sheetClass||'')),
  fallbackTurns:rec.turns.filter(t=>t.fallback).length,
  completionShown:turnDoms.some(d=>d.completed),
  consoleErrors:errors.length,
 };
 results.push(rec);
 console.log(JSON.stringify({student:rec.student,device:rec.device,error:rec.error,api:rec.api,turns:rec.turns.map(t=>({trigger:t.trigger,msg:t.message?.slice(0,55),actions:t.actions?.length,completed:t.dom?.completed,fallback:t.fallback})),checks:rec.checks}));
 fs.writeFileSync(path.join(outDir,'summary.json'),JSON.stringify(results,null,2));
 await context.close();
}
await browser.close();
