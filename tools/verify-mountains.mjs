import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const url = process.env.SCENE_URL || 'http://localhost:4173/mountains.html';
const directory = process.argv[2] || 'artifacts/mountains/final';
await mkdir(directory, {recursive:true});
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
const errors = [];

async function openScene(options) {
  const page = await browser.newPage({...options, reducedMotion:'reduce'});
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', event => { if (event.type() === 'error') errors.push(event.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__shotReady, null, {timeout:120000});
  return page;
}
function pose(page) {
  return page.evaluate(() => {
    const {camera,heightAt,state} = window.__scene;
    const {x,y,z} = camera.position;
    return {x,y,z,eyeHeight:y-heightAt(x,z),...state};
  });
}
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

try {
  const page = await openScene({viewport:{width:1200,height:800}});
  const start = await pose(page);
  assert.ok(start.paused);
  await page.locator('#play').click();
  await page.waitForFunction(() => window.__scene.state.time > .3);
  await page.locator('#play').click();
  const still = await pose(page);
  assert.ok(distance(start,still) > .02);
  await page.waitForTimeout(150);
  assert.deepEqual(await pose(page),still);

  const views = [];
  for (const index of [0,1,2]) {
    await page.locator('[data-view="'+index+'"]').click();
    await page.evaluate(() => window.__seek(12));
    views.push(await pose(page));
  }
  assert.ok(distance(views[0],views[1])>20 && distance(views[1],views[2])>20);
  await page.mouse.move(600,330);
  await page.mouse.down(); await page.mouse.move(730,345,{steps:8}); await page.mouse.up();
  assert.equal((await pose(page)).mode,'orbit');
  assert.ok(distance(views[2],await pose(page))>1);
  await page.mouse.wheel(0,-160);
  await page.locator('[data-view="0"]').click();
  assert.ok(distance(views[0],await pose(page))<.0001);
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__scene.state.mode === 'walk');
  await page.waitForTimeout(400);
  await page.keyboard.up('w');
  const walk = await pose(page);
  assert.ok(distance(walk,views[0])>.4 && Math.abs(walk.eyeHeight-1.72)<1e-6);
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.evaluate(() => { for (let i=0; i<65; i++) window.__scene.draw(.1); });
  await page.keyboard.up('w'); await page.keyboard.up('Shift');
  const streamed = await pose(page);
  assert.ok(distance(walk,streamed)>60 && Math.abs(streamed.eyeHeight-1.72)<1e-6);
  await page.keyboard.press('Escape');
  assert.equal((await pose(page)).mode,'orbit');
  await page.locator('[data-view="0"]').click();
  assert.ok(distance(views[0],await pose(page))<.0001);
  await page.locator('a.return').click();
  await page.locator('a[href*="mountains"]').click();
  await page.waitForFunction(() => window.__shotReady, null, {timeout:120000});
  await page.close();

  const mobile = await openScene({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await mobile.locator('#walk').tap();
  assert.ok(await mobile.locator('#pad').isVisible());
  const before = await pose(mobile);
  const box = await mobile.getByRole('button',{name:'Walk forward'}).boundingBox();
  assert.ok(box && box.x>=0 && box.x+box.width<=390);
  const cdp = await mobile.context().newCDPSession(mobile);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  await mobile.waitForTimeout(350);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(distance(before,await pose(mobile))>.35);
  await mobile.locator('[data-view="0"]').tap();
  assert.equal((await pose(mobile)).mode,'cinematic');
  const title = await mobile.locator('.title').boundingBox();
  const transport = await mobile.locator('.transport').boundingBox();
  assert.ok(title.y + title.height <= transport.y);
  await mobile.screenshot({path:directory+'/portrait.png'});
  assert.deepEqual(errors,[]);
  const checks=['WebGL initialization','reduced motion','cinematic advance and pause','three camera presets','orbit and camera reset','terrain-following walking across streamed cells','chapter navigation','touch walking and portrait layout'];
  await writeFile(directory+'/controls.json',JSON.stringify({checks,errors},null,2));
  console.log(checks.join('\n'));
} finally {
  await browser.close();
}
