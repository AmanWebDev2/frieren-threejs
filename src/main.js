import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadPaints } from './forest/brushwork.js';
import { makeCottage } from './forest/cottage.js';
import { makeGrove } from './forest/grove.js';
import { addPathLight } from './forest/path-light.js';
import { makeButterflies } from './forest/butterflies.js';
import { makeAtmosphere } from './forest/atmosphere.js';
import { makePost } from './post.js';
import { random } from './world.js';
import { groundHeight } from './forest/materials.js';

const host=document.querySelector('#viewport');
const experience=document.querySelector('#experience');
const state={time:0,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,view:0,sound:false,hidden:false,manual:false};
const names=['The woodland house','Among the flowers','A little closer'];
let renderer,post,controls,resizeObserver,audio,toastTimer,stopped=false;

init().catch(fail);

async function init(){
  renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.info.autoReset=false;renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor('#b4d6b9');host.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();fail(new Error('WebGL context lost'));});
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog('#a8c8c4',45,165);
  const camera=new THREE.PerspectiveCamera(40,1,.15,400);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.07;controls.enablePan=false;controls.rotateSpeed=.45;controls.zoomSpeed=.55;
  controls.minDistance=3;controls.maxDistance=65;controls.minPolarAngle=.65;controls.maxPolarAngle=1.64;
  controls.addEventListener('start',()=>{state.manual=true;document.querySelector('#playback-label').textContent='YOUR OWN POINT OF VIEW';});

  const hemisphere=new THREE.HemisphereLight('#dfedff','#b8b199',1.65);scene.add(hemisphere);
  const sun=new THREE.DirectionalLight('#ffedce',2.2);sun.position.set(-15,28,31);sun.target.position.set(0,4,0);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-29;sun.shadow.camera.right=29;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-25;
  sun.shadow.camera.near=1;sun.shadow.camera.far=95;sun.shadow.normalBias=.035;sun.shadow.bias=-.00012;
  scene.add(sun,sun.target);
  await loadPaints();
  const cottage = makeCottage(scene);
  const grove = await makeGrove(scene);
  addPathLight(scene,sun);
  const updateButterflies=makeButterflies(scene);
  const atmosphere = makeAtmosphere(scene, cottage.chimney);
  // Static, finely resolved dappled shadows stay stable while the leaves flutter.
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  post=makePost(renderer,scene,camera);
  let aspect=1,width=1,height=1;
  const target=new THREE.Vector3();

  function pose(cam,t){
    const phase=t*Math.PI*2/120;
    const glide=Math.sin(phase), depth=Math.cos(phase);
    if(state.view===0){
      cam.position.set(-19.5+glide*.78,3.7+glide*.07,31.4+depth*.55);
      target.set(1.2,6.55,-.6);cam.fov=39;
    } else if(state.view===1){
      cam.position.set(-10.5+glide*.31,0,18.65+depth*.23);
      cam.position.y=groundHeight(cam.position.x,cam.position.z)+1.85+glide*.045;
      target.set(-3.85,2.48,6.1);cam.fov=49;
    } else {
      cam.position.set(5.75+glide*.21,1.67,14.4+depth*.22);
      target.set(.72,2.06,7.35);cam.fov=52;
    }
    if(aspect<1){
      const retreat=state.view===0?1.45:1.22;
      cam.position.x=target.x+(cam.position.x-target.x)*retreat;
      cam.position.z=target.z+(cam.position.z-target.z)*retreat;
      cam.fov+=15;
    }
    cam.aspect=aspect;cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  function draw(){
    if(!state.manual){
      pose(camera,state.time);controls.target.copy(target);
    }else{
      controls.update();
      camera.position.y=Math.max(camera.position.y,groundHeight(camera.position.x,camera.position.z)+1.3);
      camera.lookAt(controls.target);camera.updateMatrixWorld();
    }
    grove.update(state.time);atmosphere.update(state.time);updateButterflies(state.time);
    renderer.info.reset();post.render();
  }
  function resize(){
    const rect=host.getBoundingClientRect();if(!rect.width||!rect.height)return;
    aspect=rect.width/rect.height;
    const budget=aspect<1?680000:1450000,scale=Math.min(devicePixelRatio,1.5,Math.sqrt(budget/(rect.width*rect.height)));
    width=Math.round(rect.width*scale);height=Math.round(rect.height*scale);
    renderer.setSize(width,height,false);post.resize(width,height);camera.aspect=aspect;camera.updateProjectionMatrix();draw();
  }
  resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);resize();
  let last=performance.now(),frameCount=0,lastUi=-1;
  renderer.setAnimationLoop(now=>{
    if(stopped)return;
    const dt=Math.min((now-last)/1000,.075);last=now;
    if(document.hidden)return;
    if(!document.hidden&&!state.paused)state.time+=dt;
    if(!state.paused||state.manual||frameCount<3){draw();frameCount++;}
    if(frameCount===2){experience.classList.add('loaded');window.__shotReady=true;}
    if(Math.floor(state.time)!==lastUi){updateClock();lastUi=Math.floor(state.time);}
  });
  function updateClock(){
    const t=Math.floor(state.time)%120;
    document.querySelector('#elapsed').textContent=`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;
    document.querySelector('#progress').style.transform=`scaleX(${(state.time%120)/120})`;
  }
  function updatePlay(){
    document.body.classList.toggle('paused',state.paused);
    document.querySelector('#play').setAttribute('aria-label',state.paused?'Resume the scene':'Pause the scene');
    document.querySelector('#playback-label').textContent=state.paused?'A MOMENT, HELD STILL':state.manual?'YOUR OWN POINT OF VIEW':'A SLOW AFTERNOON';
  }
  function pause(){state.paused=!state.paused;updatePlay();}
  function toggleInterface(){state.hidden=!state.hidden;experience.classList.toggle('ui-hidden',state.hidden);}
  async function fullscreen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else if(experience.requestFullscreen)await experience.requestFullscreen();else toast('Fullscreen is unavailable in this browser.');}
    catch{toast('Fullscreen is unavailable in this window.');}
  }
  document.querySelector('#play').addEventListener('click',pause);
  document.querySelector('#hide').addEventListener('click',toggleInterface);
  document.querySelector('#restore').addEventListener('click',toggleInterface);
  document.querySelector('#fullscreen').addEventListener('click',fullscreen);
  document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'));
  document.querySelectorAll('.view').forEach(button=>button.addEventListener('click',()=>{
    state.view=Number(button.dataset.view);state.manual=false;
    document.querySelectorAll('.view').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
    document.querySelector('#scene-name').textContent=names[state.view];updatePlay();draw();
  }));
  document.querySelector('#capture').addEventListener('click',()=>{
    draw();renderer.domElement.toBlob(blob=>{
      if(!blob){toast('The photograph could not be saved.');return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`woodland-house-${Math.floor(state.time)}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('A little piece of the forest, saved.');
    },'image/png');
  });
  document.querySelector('#sound').addEventListener('click',async()=>{
    try{
      if(!audio)audio=makeWind();await audio.context.resume();state.sound=!state.sound;
      audio.gain.gain.setTargetAtTime(state.sound?.14:0,audio.context.currentTime,.7);
      document.body.classList.toggle('sound-enabled',state.sound);
      document.querySelector('#sound').setAttribute('aria-pressed',String(state.sound));
      document.querySelector('#sound').setAttribute('aria-label',state.sound?'Mute forest breeze':'Enable forest breeze');
      toast(state.sound?'Listen to the leaves.':'Back to silence.');
    }catch{toast('Sound is unavailable in this browser.');}
  });
  document.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select'))return;
    if(e.code==='Space'){if(e.target instanceof HTMLElement&&e.target.closest('button'))return;e.preventDefault();pause();}
    if(e.code==='KeyH')toggleInterface();if(e.code==='KeyF')fullscreen();
  });
  document.addEventListener('visibilitychange',()=>{last=performance.now();if(audio)audio.gain.gain.setTargetAtTime(document.hidden?0:state.sound?.14:0,audio.context.currentTime,.3);});
  updatePlay();updateClock();
  window.__seek=t=>{state.time=Math.max(0,Number(t)||0);state.paused=true;state.manual=false;updatePlay();draw();updateClock();return {time:state.time,view:state.view,width,height};};
  window.__step=dt=>window.__seek(state.time+dt);
  window.__scene={scene,camera,renderer,controls,state,draw,stats:()=>renderer.info.render};
  window.addEventListener('pagehide',()=>{
    stopped=true;renderer.setAnimationLoop(null);controls.dispose();resizeObserver.disconnect();audio?.context.close();post.dispose();
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of(Array.isArray(o.material)?o.material:[o.material]))materials.add(m);});
    materials.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();});textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());renderer.dispose();
  },{once:true});
}
function makeWind(){
  const context=new AudioContext(),rng=random(25),buffer=context.createBuffer(1,context.sampleRate*8,context.sampleRate),data=buffer.getChannelData(0);let brown=0;
  for(let i=0;i<data.length;i++){brown=(brown+(rng()*2-1)*.025)/1.024;data[i]=brown*4.5;}
  const source=context.createBufferSource();source.buffer=buffer;source.loop=true;
  const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=720;
  const highpass=context.createBiquadFilter();highpass.type='highpass';highpass.frequency.value=160;
  const gain=context.createGain();gain.gain.value=0;
  const lfo=context.createOscillator();lfo.frequency.value=.065;const lfoGain=context.createGain();lfoGain.gain.value=220;lfo.connect(lfoGain);lfoGain.connect(filter.frequency);
  source.connect(highpass);highpass.connect(filter);filter.connect(gain);gain.connect(context.destination);source.start();lfo.start();return {context,gain};
}
function toast(message){clearTimeout(toastTimer);const el=document.querySelector('#toast');el.textContent=message;el.classList.add('visible');toastTimer=setTimeout(()=>el.classList.remove('visible'),2600);}
function fail(error){console.error(error);document.querySelector('#loader').style.display='none';document.querySelector('#error').hidden=false;}
