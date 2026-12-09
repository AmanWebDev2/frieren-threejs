import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.env.SCENE_URL||'http://localhost:5173/';
await mkdir('artifacts',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const errors=[];
const recordErrors=page=>{
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
};
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  recordErrors(page);
  await page.goto(url);
  await page.waitForFunction(()=>window.__shotReady,{timeout:120000});
  await page.evaluate(()=>window.__seek(12));
  await page.waitForTimeout(1700);
  await page.screenshot({path:'artifacts/desktop.png',timeout:120000});

  for(const [view,name] of [[1,'dome'],[2,'far-away']]){
    await page.locator(`[data-view="${view}"]`).click();
    assert.equal(await page.locator(`[data-view="${view}"]`).getAttribute('aria-pressed'),'true');
    await page.screenshot({path:`artifacts/${name}.png`,timeout:120000});
  }
  await page.locator('[data-view="0"]').click();
  // Keyboard controls must also work after a view button has focus.
  await page.keyboard.press('h');assert.equal(await page.locator('#experience').evaluate(el=>el.classList.contains('ui-hidden')),true);
  await page.locator('#restore').click();
  assert.equal(await page.locator('#experience').evaluate(el=>el.classList.contains('ui-hidden')),false);

  await page.locator('#play').click();
  const before=await page.evaluate(()=>window.__scene.state.time);
  await page.waitForTimeout(500);
  assert.ok(await page.evaluate(()=>window.__scene.state.time)>before,'Playback should advance scene time');
  await page.locator('#play').click();
  const held=await page.evaluate(()=>window.__scene.state.time);
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>window.__scene.state.time),held,'Pause should freeze the scene');

  await page.locator('#sound').click();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');
  await page.locator('#sound').click();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
  const downloadPromise=page.waitForEvent('download');await page.locator('#capture').click();
  const download=await downloadPromise;assert.match(download.suggestedFilename(),/woodland-house-.*\.png/);
  await download.saveAs('artifacts/photograph.png');

  const autoPosition=await page.evaluate(()=>window.__scene.camera.position.toArray());
  await page.mouse.move(900,450);await page.mouse.down();await page.mouse.move(1020,480,{steps:12});await page.mouse.up();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>window.__scene.state.manual),true,'Dragging should enable manual orbit');
  const manualPosition=await page.evaluate(()=>window.__scene.camera.position.toArray());
  assert.ok(Math.hypot(...manualPosition.map((v,i)=>v-autoPosition[i]))>1,'Dragging should move the camera');
  await page.locator('[data-view="0"]').click();
  assert.equal(await page.evaluate(()=>window.__scene.state.manual),false,'A preset should restore cinematic movement');

  await page.locator('#hide').click();
  // Real 24 fps time steps expose motion-blur edge errors and flicker.
  const cameraPath=[];
  for(let i=0;i<6;i++){
    await page.evaluate(t=>window.__seek(t),30+i/24);
    cameraPath.push(await page.evaluate(()=>window.__scene.camera.position.toArray()));
    await page.screenshot({path:`artifacts/motion-${i}.png`,timeout:120000});
  }
  for(let i=1;i<cameraPath.length;i++){
    const delta=Math.hypot(...cameraPath[i].map((v,j)=>v-cameraPath[i-1][j]));
    assert.ok(delta>0&&delta<.1,'Camera should move smoothly between adjacent frames');
  }
  const deterministicA=await page.evaluate(()=>window.__scene.renderer.domElement.toDataURL());
  await page.evaluate(()=>window.__seek(30+5/24));
  const deterministicB=await page.evaluate(()=>window.__scene.renderer.domElement.toDataURL());
  assert.equal(deterministicA,deterministicB,'Seeking the same time should reproduce the exact frame');

  const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  recordErrors(mobile);await mobile.goto(url);await mobile.waitForFunction(()=>window.__shotReady,{timeout:120000});
  assert.equal(await mobile.evaluate(()=>window.__scene.state.paused),true,'Respect reduced motion on load');
  await mobile.evaluate(()=>window.__seek(12));await mobile.waitForTimeout(1700);
  await mobile.screenshot({path:'artifacts/mobile.png',timeout:120000});
  const overflow=await mobile.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
  assert.equal(overflow,false,'Mobile layout should not overflow');
  await mobile.locator('[data-view="1"]').tap();
  await mobile.screenshot({path:'artifacts/mobile-dome.png',timeout:120000});
  await mobile.setViewportSize({width:844,height:390});
  await mobile.waitForTimeout(250);
  const footerBounds=await mobile.locator('footer').boundingBox();
  assert.ok(footerBounds.y+footerBounds.height<=390,'Landscape playback controls should remain visible');
  await mobile.screenshot({path:'artifacts/mobile-landscape.png',timeout:120000});

  assert.deepEqual(errors,[],'No page errors or shader compilation errors');
  const result={passed:true,url,checks:['three camera views','pause/resume','keyboard after button focus','hide/restore','wind on/off','PNG download','drag to orbit and reset','six adjacent motion frames','deterministic seek','reduced motion','portrait and landscape layout','no browser or shader errors']};
  await writeFile('artifacts/verification.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
