// Run twice on a disposable, loopback-only launcher fixture, restarting the lesson between phases.
// Keep QA_STUDENT_EMAIL, QA_RESET_PASSWORD and QA_NEXT_TEACHER in memory across both runs.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {mkdirSync}=require('node:fs');
const {QA_BASE:base,QA_STUDENT_EMAIL:student,QA_RESET_PASSWORD:reset,QA_NEXT_TEACHER:next,
  DRONELAB_ADMIN_EMAIL:teacher,DRONELAB_ADMIN_PASSWORD:initial,QA_SCREENSHOTS:out}=process.env;
const phase=process.argv[2];
if(process.env.QA_DISPOSABLE!=='yes'||!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)||!teacher||!student||!reset||!next||
   !['change','verify'].includes(phase)||(phase==='change'&&!initial)) throw Error('Use a disposable local password fixture');
const errors=[];
let step='launch';
async function page(browser,mobile){
  const p=await browser.newPage({baseURL:base,locale:'ru-RU',isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
  p.setDefaultTimeout(60000);
  const report=message=>{
    const safe=[initial,next,reset].filter(Boolean).reduce((s,pw)=>s.replaceAll(pw,'[redacted]'),message)
      .replace(/[0-9a-f-]{32,}/gi,'[redacted]').slice(0,160);
    errors.push(step+' '+safe);
  };
  p.on('pageerror',e=>report(e.message));
  p.on('console',m=>{if(m.type()==='error') report(m.text());});
  p.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+new URL(r.url()).pathname);});
  await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  return p;
}
async function capture(p,name){
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  if(out) {
    mkdirSync(out,{recursive:true});
    await p.screenshot({path:out+'/'+name+'.png'});
  }
}
async function credentials(p,email,password,register=false){
  await p.goto(register?'/register':'/login');
  if(register) await p.locator('main input[type=text]').fill('Password Student');
  await p.locator('main input[type=email]').fill(email);
  await p.locator('main input[type=password]').fill(password);
  await p.locator('main button[type=submit]').click();
  await p.waitForURL('**/catalog');
  // Let the lazy route finish loading before navigating away.
  await p.locator('main a[href^="/drones/"]').first().waitFor();
}
async function fill(p,password){
  await p.locator('[name=newPassword]').fill(password);
  await p.locator('[name=confirmPassword]').fill(password);
}
async function change(p,current,password){
  await p.locator('[name=currentPassword]').fill(current);
  await fill(p,password);
  await p.locator('#password button').click();
  await p.waitForURL('**/login');
  await p.getByText(/Пароль изменён/).waitFor();
}
(async()=>{
  const chrome=await chromium.launch({executablePath:process.env.QA_CHROME,args:['--no-proxy-server']});
  let safari;
  try {
    safari=await webkit.launch({executablePath:process.env.QA_WEBKIT});
    console.log('Browsers started',chrome.version(),safari.version());
    const a=await page(chrome,false),b=await page(safari,true);
    if(phase==='change'){
      const first=randomUUID(),second=randomUUID();
      step='register student';
      await credentials(b,student,first,true);
      step='student self change';
      await b.goto('/profile');
      await b.locator('#password').scrollIntoViewIfNeeded();
      await capture(b,'password-mobile');
      await change(b,first,second);
      await credentials(b,student,second);
      console.log('PASS student self change and login');
      step='teacher self change from admin';
      await credentials(a,teacher,initial);
      await a.goto('/admin');
      await a.getByRole('link',{name:'Изменить мой пароль'}).click();
      await a.waitForURL('**/profile#password');
      await a.waitForFunction(()=>{
        const form=document.querySelector('#password');
        return form && form.getBoundingClientRect().top<innerHeight-100;
      });
      await capture(a,'password-desktop');
      await change(a,initial,next);
      await credentials(a,teacher,next);
      console.log('PASS teacher self change and login');
      step='reset student password';
      await a.goto('/admin?section=students');
      await a.locator('input[type=search]').fill(student);
      await a.getByRole('button',{name:'Найти',exact:true}).click();
      await a.locator('.teach-row').filter({hasText:student}).click();
      await a.locator('summary').filter({hasText:'Сбросить пароль студента'}).click();
      await a.locator('[name=newPassword]').scrollIntoViewIfNeeded();
      await capture(a,'password-reset');
      await fill(a,reset);
      await a.getByRole('button',{name:'Сбросить пароль студента'}).click();
      await a.getByText(/Все сеансы студента завершены/).waitFor();
      await credentials(b,student,reset);
    } else {
      step='teacher login after restart';
      await credentials(a,teacher,next);
      await a.goto('/admin');
      await a.getByRole('link',{name:'Изменить мой пароль'}).waitFor();
      step='student login after restart';
      await credentials(b,student,reset);
      await b.goto('/profile');
      await b.locator('#password').waitFor();
    }
    if(errors.length) throw Error('browser errors');
    console.log('PASS password browser '+phase+' Chrome 1366x768, WebKit 390x844');
  } finally {
    await safari?.close();
    await chrome.close();
  }
})().catch(e=>{
  // Playwright call traces can contain field values. Never print them.
  console.error('FAIL',step,e.name,String(e.message).split(':')[0].slice(0,60),errors);
  process.exitCode=1;
});
