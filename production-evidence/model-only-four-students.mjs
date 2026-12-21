import { chromium } from '/root/codeplay/node_modules/@playwright/test/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
const env={};for(const line of fs.readFileSync('/root/codeplay/.env','utf8').split('\n')){if(!line||line.trim().startsWith('#')||!line.includes('='))continue;const i=line.indexOf('=');env[line.slice(0,i).trim()]=line.slice(i+1).trim();}
const base='https://vmi3256829.tail12d9a5.ts.net';
const outDir='/root/codeplay/test-results/model-only-students';
fs.mkdirSync(outDir,{recursive:true});
const include=(body)=>`#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const students=[
 {id:'alham', passKey:'CODEPLAY_ALHAM_PASSWORD', name:'نور', password:env.CODEPLAY_ALHAM_PASSWORD,
  question:'لماذا نكتب include <iostream> في بداية البرنامج؟',
  question2:'ما وظيفة الفاصلة المنقوطة في نهاية السطر؟',
  bad:include('    Cout << "مر"حبا"'),
  fixed:include('    cout << "مرحبا";'),
 },
 {id:'azzam', passKey:'CODEPLAY_AZZAM_PASSWORD', name:'يوسف', password:env.CODEPLAY_AZZAM_PASSWORD,
  question:'ما معنى cout في هذا الكود؟',
  question2:'ما وظيفة endl بعد كلمة مرحبا؟',
  bad:include('    cout >> "مرحبا"\n    int x = "5";'),
  fixed:include('    cout << "مرحبا" << endl;\n    int x = 5;'),
 },
 {id:'amr', passKey:'CODEPLAY_AMR_PASSWORD', name:'سارة', password:env.CODEPLAY_AMR_PASSWORD,
  question:'لماذا تظهر الفاصلة المنقوطة العربية خطأ؟',
  question2:'هل يمكنني تغيير الكلمة التي يطبعها البرنامج؟',
  bad:include('    cout << “مرحبا”؛'),
  fixed:include('    cout << "سارة";'),
 },
 {id:'student4', passKey:'CODEPLAY_ALHAM_PASSWORD', name:'عمر', password:env.CODEPLAY_ALHAM_PASSWORD,
  question:'ما وظيفة main() في البرنامج؟',
  question2:'لماذا توقف البرنامج بعد أن أصلحت أخطاء الكتابة؟',
  bad:include('    int total = 10\n    cout >> "total" << endl;'),
  fixed:include('    int total = 10;\n    cout << total / 0;'),
 },
];
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP vmi3256829.tail12d9a5.ts.net 185.40.234.172']});
const results=[];
for(const student of students){
 const context=await browser.newContext({viewport:{width:1366,height:768}});
 const page=await context.newPage();
 const driveResponses=[]; const apiUrls=[];
 page.on('response', async r=>{
   if(r.url().includes('/api/')) apiUrls.push(r.url().replace(base,''));
   if(r.url().endsWith('/api/teacher/drive')) { try{ driveResponses.push(await r.json()); }catch{} }
 });
 const rec={student:student.id,name:student.name,turns:[]};
 try{
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   const login=await page.evaluate(async(password)=>{
     const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({password})});
     return r.json();
   }, student.password);
   if(!login?.user?.id) throw new Error('login_failed_for_'+student.id+'_'+JSON.stringify(login));
   rec.reviewerId=login.user.id;
   await page.evaluate(({id,name})=>{
     localStorage.clear();
     localStorage.setItem(`codeplay-progress-v1::${id}`,JSON.stringify({state:{studentName:name,studentCard:{level:'steady'}},version:3}));
     localStorage.setItem(`codeplay-welcome-seen::${id}`,'true');
     localStorage.setItem('codeplay-active-reviewer',id);
   },{id:login.user.id,name:student.name});
   const waitTurn=async(trigger,fn)=>{
     const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/teacher/drive')&&r.request().method()==='POST',{timeout:50000});
     await fn();
     const resp=await responsePromise; const data=await resp.json();
     await page.waitForFunction((expected)=>{const el=document.querySelector('.teacher-message');return el?.getAttribute('aria-busy')==='false'&&(el.getAttribute('data-decision-message')??'')===expected;},data.message,{timeout:20000});
     await page.waitForTimeout(500);
     const dom=await page.evaluate(()=>({
       cards:document.querySelectorAll('.learning-card').length,
       overflow:document.documentElement.scrollWidth>window.innerWidth+1,
       messageLen:(document.querySelector('.teacher-message')?.getAttribute('data-decision-message')??'').length,
       highlights:document.querySelectorAll('.cm-teacher-highlight,[data-teacher-anchor="true"]').length,
       completed:Boolean(document.querySelector('.completion-backdrop')),
       editor:Array.from(document.querySelectorAll('.cm-line')).map(el=>el.textContent??'').join('\n'),
       output:document.querySelector('.output-panel:not(.reference-output-panel)')?.textContent?.slice(0,240)??'',
       stage:document.querySelector('.lesson-stage')?.textContent??'',
       title:document.querySelector('.lesson-scene-title')?.textContent??'',
     }));
     const turn={trigger,message:data.message,emotion:data.emotion,actions:data.actions??[],usage:data.usage,fallback:Boolean(data.fallback),dom};
     rec.turns.push(turn);
     return turn;
   };
   const setCode=async(code)=>{
     await page.waitForFunction(()=>document.querySelector('.teacher-message')?.getAttribute('aria-busy')==='false',null,{timeout:20000});
     await page.locator('.cm-content').click();
     await page.keyboard.press('Control+A');
     await page.keyboard.insertText(code);
     await page.waitForTimeout(250);
   };
   const startPromise=page.waitForResponse(r=>r.url().endsWith('/api/teacher/drive')&&r.request().method()==='POST',{timeout:50000});
   await page.goto(`${base}/?session=${student.id}-${Date.now()}#lesson`,{waitUntil:'domcontentloaded'});
   const startResp=await startPromise; const startData=await startResp.json();
   await page.waitForFunction((expected)=>{const el=document.querySelector('.teacher-message');return el?.getAttribute('aria-busy')==='false'&&(el.getAttribute('data-decision-message')??'')===expected;},startData.message,{timeout:20000});
   await page.waitForTimeout(500);
   rec.turns.push({trigger:'start',message:startData.message,emotion:startData.emotion,actions:startData.actions??[],usage:startData.usage,dom:await page.evaluate(()=>({cards:document.querySelectorAll('.learning-card').length,overflow:document.documentElement.scrollWidth>window.innerWidth+1,highlights:document.querySelectorAll('.cm-teacher-highlight,[data-teacher-anchor="true"]').length,completed:Boolean(document.querySelector('.completion-backdrop')),editor:Array.from(document.querySelectorAll('.cm-line')).map(el=>el.textContent??'').join('\n'),stage:document.querySelector('.lesson-stage')?.textContent??''}))});
   await page.screenshot({path:path.join(outDir,`${student.id}-01-start.png`),fullPage:true});

   await waitTurn('question', async()=>{
     const input=page.locator('#ramez-question'); await input.fill(student.question); await input.press('Enter');
   });
   await page.screenshot({path:path.join(outDir,`${student.id}-02-question.png`),fullPage:true});

   await setCode(student.bad);
   await waitTurn('run-bad', async()=>{ await page.locator('.run-button').click(); });
   await page.screenshot({path:path.join(outDir,`${student.id}-03-bad.png`),fullPage:true});

   const completedAfterBad=rec.turns.at(-1).dom.completed;
   if(!completedAfterBad){
     await setCode(student.fixed);
     await waitTurn('run-fixed', async()=>{ await page.locator('.run-button').click(); });
     await page.screenshot({path:path.join(outDir,`${student.id}-04-fixed.png`),fullPage:true});
     if(!rec.turns.at(-1).dom.completed){
       await waitTurn('question-after-fixed', async()=>{
         const input=page.locator('#ramez-question'); await input.fill(student.question2 ?? student.question); await input.press('Enter');
       });
       await page.screenshot({path:path.join(outDir,`${student.id}-05-question2.png`),fullPage:true});
     }
   }
   rec.api={drive:apiUrls.filter(u=>u.includes('/api/teacher/drive')).length,director:apiUrls.filter(u=>u.includes('/api/director')).length,hiddenFix:apiUrls.filter(u=>u.includes('/api/teacher/hidden-fix')).length,execute:apiUrls.filter(u=>u.includes('/api/execute')).length};
 }catch(error){ rec.error=String(error).slice(0,500); }
 results.push(rec);
 console.log(JSON.stringify({student:rec.student,name:rec.name,error:rec.error,turns:rec.turns.map(t=>({trigger:t.trigger,msg:t.message?.slice(0,80),actions:t.actions?.length,usage:t.usage?.durationMs,completed:t.dom?.completed,fallback:t.fallback})),api:rec.api}));
 await context.close();
 fs.writeFileSync(path.join(outDir,'summary.json'),JSON.stringify(results,null,2));
}
await browser.close();
const summary={students:results.length,errors:results.filter(r=>r.error).length,driveCalls:results.reduce((n,r)=>n+(r.api?.drive??0),0),directorCalls:results.reduce((n,r)=>n+(r.api?.director??0),0),hiddenFixCalls:results.reduce((n,r)=>n+(r.api?.hiddenFix??0),0)};
fs.writeFileSync(path.join(outDir,'overview.json'),JSON.stringify(summary,null,2));
console.log('OVERVIEW',JSON.stringify(summary));
