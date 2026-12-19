import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
const env={};for(const line of fs.readFileSync('.env','utf8').split('\n')){if(!line||line.trim().startsWith('#')||!line.includes('='))continue;const i=line.indexOf('=');env[line.slice(0,i).trim()]=line.slice(i+1).trim();}
const base='https://vmi3256829.tail12d9a5.ts.net';
const outDir=path.resolve('test-results/production-smoke');
fs.mkdirSync(outDir,{recursive:true});
const wrap=(body)=>`#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const baseline=[
 {name:'reference',code:wrap('    cout << "عم"رو";;'),mode:'compile',expected:'الكود فيه'},
 {name:'valid',code:wrap('    cout << "عمرو";'),mode:'valid',expected:'عمرو'},
 {name:'stream-direction',code:wrap('    cout >> "مرحبا";'),mode:'compile',expected:'الكود فيه'},
 {name:'capital-cout',code:wrap('    Cout << "مرحبا";'),mode:'compile',expected:'الكود فيه'},
 {name:'division-zero',code:wrap('    int a = 10, b = 0; cout << a / b;'),mode:'runtime',expected:'توقف'},
 {name:'cin',code:`#include <iostream>\nusing namespace std;\n\nint main() {\n    int x;\n    cout << "أدخل رقماً: ";\n    cin >> x;\n    cout << x * 2 << endl;\n    return 0;\n}\n`,mode:'cin',expected:'14'},
 {name:'mobile-390-reference',code:wrap('    cout << "عم"رو";;'),mode:'compile',expected:'الكود فيه'},
];
const five=`#include <iostream>
using namespace std;

int main() {
    Cout << "مرحبا";
    cot << "أهلا";
    cout >> "عمرو";
    cout << "سلام"
    cout << "عم"رو";
    return 0;
}
`;
const browser=await chromium.launch({headless:true,args:['--host-resolver-rules=MAP vmi3256829.tail12d9a5.ts.net 185.40.234.172']});
const loginContext=await browser.newContext();
const loginPage=await loginContext.newPage();
await loginPage.goto(base+'/',{waitUntil:'domcontentloaded'});
const login=await loginPage.evaluate(async(password)=>{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({password})});return r.json();},env.CODEPLAY_ALHAM_PASSWORD);
const reviewerId=login.user.id;
await loginPage.close();
const summary=[];
async function openCase(code,{level='steady',width=1366,height=768}={}){
 const page=await loginContext.newPage();
 await page.setViewportSize({width,height});
 await page.addInitScript(({code,reviewerId,level})=>{const s={challengeId:'first-word',sceneId:'task-name',stepIndex:4,code,updatedAt:new Date().toISOString()};localStorage.setItem(`codeplay-progress-v1::${reviewerId}`,JSON.stringify({state:{session:s,sessions:{'first-word':s},studentCard:{level}},version:3}));localStorage.setItem(`codeplay-welcome-seen::${reviewerId}`,'true');localStorage.setItem('codeplay-active-reviewer',reviewerId);},{code,reviewerId,level});
 const flagsWait=page.waitForResponse(r=>r.url().endsWith('/api/flags'),{timeout:15000}).catch(()=>null);
 await page.goto(base+'/#lesson',{waitUntil:'domcontentloaded'});await flagsWait;await page.locator('.cm-content').waitFor({state:'visible',timeout:20000});
 await page.locator('.teacher-message').waitFor({state:'visible',timeout:20000});
 await page.waitForFunction(()=>Boolean(document.querySelector('.teacher-message')?.getAttribute('data-decision-message')),null,{timeout:20000});
 await page.waitForTimeout(600);
 return page;
}
async function runThenRead(page,{waitText=''}={}){
 const exec=page.waitForResponse(r=>r.url().endsWith('/api/execute')&&r.request().method()==='POST',{timeout:25000});
 await page.locator('.run-button').click();await exec;
 if(waitText){
  await page.waitForFunction((text)=>{const el=document.querySelector('.teacher-message');const raw=el?.getAttribute('data-decision-message')??'';return el?.getAttribute('aria-busy')==='false'&&raw.includes(text);},waitText,{timeout:30000});
 }else{
  await page.waitForTimeout(2500);
 }
 await page.waitForTimeout(500);
 return await page.evaluate(()=>{
  const raw=document.querySelector('.teacher-message')?.getAttribute('data-decision-message')??'';
  const messageText=document.querySelector('.teacher-message')?.innerText??'';
  const panel=document.querySelector('.output-panel:not(.reference-output-panel)')??document.querySelector('.output-panel');
  const rectOf=(selector)=>{const el=panel?.querySelector(selector);if(!el)return null;const r=el.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom};};
  const overlap=(a,b)=>Boolean(a&&b&&a.l<b.r-0.5&&a.r>b.l+0.5&&a.t<b.b-0.5&&a.b>b.t+0.5);
  const title=rectOf('.output-title');const status=rectOf('.output-status');const time=rectOf('.output-time');const clear=rectOf('.output-clear');
  return {
  message:messageText.trim(),
  raw,
  structuredSteps:(raw.match(/^-\s*السطر\s+\d+\s+—/gm)??[]).length,
  manualSteps:(raw.match(/يحتاج إلى مراجعة يدوية/g)??[]).length,
  fromToSteps:(raw.match(/اجعل(?:ها|ه) من `[^`]+` إلى `[^`]+`/g)??[]).length,
  hasBeforeAfter:/(?:^|\n)\s*(?:قبل|بعد):/.test(raw)||messageText.includes('قبل:')||messageText.includes('بعد:'),
  headerOverlap:overlap(title,status)||overlap(title,time)||overlap(title,clear)||overlap(time,clear),
  headerControlsVisible:Boolean(time&&clear&&time.r>time.l&&clear.r>clear.l),
  panel:document.querySelector('.compile-error-content')?.getAttribute('data-diagnostic-message')??'',
  panelSource:document.querySelector('.compile-error-content')?.getAttribute('data-diagnostic-source')??'',
  highlights:Array.from(document.querySelectorAll('.cm-teacher-highlight')).map(el=>el.textContent??''),
  glow:document.querySelectorAll('.cm-teacher-glow').length,
  soft:document.querySelectorAll('.cm-teacher-soft').length,
  oldText:messageText.includes('المواضع التي تحتاج إصلاحاً'),
  detailsOpen:document.querySelector('[data-technical-details]')?.hasAttribute('open')??null,
  intervention:Boolean(document.querySelector('[data-teacher-intervention="consent"]')),
  scene:window.__CODEPLAY_CONTEXT__?.scene??null,
 };
 });
}
for(const item of baseline){
 const page=await openCase(item.code,{width:item.name==='mobile-390-reference'?390:1366,height:item.name==='mobile-390-reference'?844:768});
 let reading;
 if(item.mode==='cin'){
  await page.locator('.run-button').click();
  const terminal=page.locator('[data-testid="interactive-terminal"]');await terminal.waitFor({state:'visible',timeout:25000});
  const input=page.locator('[data-testid="program-stdin"]');await input.waitFor({state:'visible',timeout:15000});
  await input.fill('7');await input.press('Enter');
  await page.locator('.output-panel').getByText('14',{exact:false}).waitFor({timeout:20000});
  reading=await page.evaluate(()=>{const raw=document.querySelector('.teacher-message')?.getAttribute('data-decision-message')??'';return{message:document.querySelector('.teacher-message')?.innerText?.trim()??'',raw,fromToSteps:(raw.match(/اجعل(?:ها|ه) من `[^`]+` إلى `[^`]+`/g)??[]).length,hasBeforeAfter:/(?:^|\n)\s*(?:قبل|بعد):/.test(raw)||(document.querySelector('.teacher-message')?.innerText??'').includes('قبل:')||(document.querySelector('.teacher-message')?.innerText??'').includes('بعد:'),headerOverlap:false,headerControlsVisible:true,structuredSteps:(raw.match(/^-\s*السطر\s+\d+\s+—/gm)??[]).length,manualSteps:(raw.match(/يحتاج إلى مراجعة يدوية/g)??[]).length,panel:'',panelSource:'',highlights:[],glow:0,soft:0,oldText:false,detailsOpen:null,intervention:false,scene:window.__CODEPLAY_CONTEXT__?.scene??null,output:document.querySelector('.output-panel')?.innerText??''};});
 }else{
  const waitText=item.mode==='compile'?'الكود فيه':item.mode==='runtime'?'توقف':'';
  reading=await runThenRead(page,{waitText});
  if(item.mode==='valid'){
   await page.waitForFunction(()=>window.__CODEPLAY_CONTEXT__?.scene==='name-success',null,{timeout:20000}).catch(()=>{});
   await page.waitForTimeout(500);
  }
 }
 if(item.name==='mobile-390-reference'){
  const dock=page.locator('[data-coach-dock]');if(await dock.evaluate(el=>el.classList.contains('is-sheet-collapsed')))await page.locator('.coach-collapsed-copy').click();
  const toggle=page.locator('.coach-sheet-toggle');if(await toggle.isVisible())await toggle.click();
 }
 const screenshot=path.join('test-results/production-smoke',`baseline-${item.name}.png`);await page.screenshot({path:screenshot,fullPage:true});
 const containsExpected=item.mode==='valid'?reading.scene==='name-success':(reading.raw||reading.message).includes(item.expected)||(reading.output?.includes(item.expected)??false);
 if(reading.hasBeforeAfter) throw new Error(`${item.name}: legacy before/after wording leaked`);
 if(reading.headerOverlap) throw new Error(`${item.name}: output header overlap detected`);
 if(item.mode!=='cin'&&reading.headerControlsVisible===false) throw new Error(`${item.name}: output header time/clear hidden`);
 if(item.name==='reference'&&reading.fromToSteps<1) throw new Error('reference: expected من/إلى step');
 summary.push({name:item.name,screenshot,reading,containsExpected});
 await page.close();
}
for(const level of ['steady','struggling','flying']){
 const page=await openCase(five,{level});
 const first=await runThenRead(page,{waitText:'الكود فيه'});
 if(first.structuredSteps!==5) throw new Error(`five-error-${level}: expected 5 structured errors, got ${first.structuredSteps}`);
 if(first.hasBeforeAfter) throw new Error(`five-error-${level}: legacy before/after wording leaked`);
 if(first.headerOverlap) throw new Error(`five-error-${level}: output header overlap detected`);
 if(first.fromToSteps<4) throw new Error(`five-error-${level}: expected من/إلى steps, got ${first.fromToSteps}`);
 await page.screenshot({path:path.join('test-results/production-smoke',`five-error-${level}-first.png`),fullPage:true});
 if(level==='steady'){
  await page.waitForTimeout(1500);
  const execAgain=page.waitForResponse(r=>r.url().endsWith('/api/execute')&&r.request().method()==='POST',{timeout:30000});
  await page.locator('.run-button').click();
  await execAgain;
  await page.locator('[data-teacher-intervention="consent"]').waitFor({state:'visible',timeout:30000});
  await page.waitForTimeout(700);
  await page.locator('.teacher-game-accept').click();
  await page.waitForFunction(()=>{const el=document.querySelector('.teacher-message');return (el?.getAttribute('data-decision-message')??'').includes('اكتمل الإصلاح');},null,{timeout:20000});
  await page.waitForTimeout(400);
  const expectedFixed=five.trim().split('\n');
  expectedFixed[4]='    cout << "مرحبا";';
  expectedFixed[5]='    cout << "أهلا";';
  expectedFixed[6]='    cout << "عمرو";';
  expectedFixed[7]='    cout << "سلام";';
  expectedFixed[8]='    cout << "عمرو";';
  const second=await page.evaluate(()=>({raw:document.querySelector('.teacher-message')?.getAttribute('data-decision-message')??'',intervention:Boolean(document.querySelector('[data-teacher-intervention="consent"]')),heading:document.querySelector('[data-teacher-intervention="consent"] h2')?.textContent??'',editorCode:Array.from(document.querySelectorAll('.cm-line')).map(el=>el.textContent??'').join('\n')}));
  second.scopeOnly=second.editorCode.trim()===expectedFixed.join('\n').trim();
  if(!second.scopeOnly) throw new Error('five-error-steady: intervention did not apply the scoped edits only');
  await page.screenshot({path:path.join('test-results/production-smoke','five-error-steady-second-intervention.png'),fullPage:true});
  summary.push({name:'five-error-steady',first,second});
 }else{
  summary.push({name:`five-error-${level}`,first});
 }
 await page.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir,'summary.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
