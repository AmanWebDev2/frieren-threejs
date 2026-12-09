import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const directory = process.argv[2] || 'artifacts/frieren/final';
const url = process.env.SCENE_URL || 'http://localhost:4173/';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {if(msg.type()==='error') errors.push(msg.text().slice(0,2000));});
  await page.goto(url);
  await page.waitForFunction(()=>window.__shotReady,null,{timeout:120000});
  const results=[];
  const mountainChapter = new URL(page.url()).pathname.endsWith('/mountains.html');
  const views = mountainChapter ? ['ridge-trail','valley-overlook','high-pass'] : ['picture','garden','door'];
  for(const [index,name] of views.entries()){
    await page.locator('[data-view="'+index+'"]').dispatchEvent('click');
    await page.evaluate(()=>window.__seek(12));
    const frame=await page.evaluate(()=>window.__scene.renderer.domElement.toDataURL());
    await writeFile(directory+'/'+name+'.png',Buffer.from(frame.split(',')[1],'base64'));
    const stats=await page.evaluate(async()=>{
      const {renderer}=window.__scene, gl=renderer.getContext();
      const debug=gl.getExtension('WEBGL_debug_renderer_info');
      const prev=renderer.info.autoReset;
      renderer.info.autoReset=false;renderer.info.reset();window.__scene.draw();
      const {calls,triangles}=renderer.info.render;renderer.info.autoReset=prev;
      const frameCount=60;
      let start;
      await new Promise(resolve=>{
        let i=0;
        function sample(now){
          if(i===10) start=now;
          if(i===10+frameCount){resolve();return;}
          window.__seek(12+i/60);i++;requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      const fps=1000*frameCount/(performance.now()-start);
      return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),fps:+fps.toFixed(1),calls,triangles};
    });
    results.push({name,...stats});
    console.log(name,stats.fps,stats.calls,stats.triangles);
  }
  await writeFile(directory+'/metrics.json',JSON.stringify({results,errors},null,2));
  if(errors.length) throw Error(errors.join('\n'));
} finally { await browser.close(); }
