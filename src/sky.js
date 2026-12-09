import * as THREE from 'three';
import {SUN,random} from './world.js';

export function makeSky(scene){
  const rng=random(97),bytes=new Uint8Array(256*256*4);
  for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(rng()*256);
  const noise=new THREE.DataTexture(bytes,256,256,THREE.RGBAFormat);noise.wrapS=noise.wrapT=THREE.RepeatWrapping;noise.magFilter=noise.minFilter=THREE.LinearFilter;noise.needsUpdate=true;
  const uniforms={uTime:{value:0},uSun:{value:SUN},tNoise:{value:noise}};
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 vPos;void main(){vec4 wp=modelMatrix*vec4(position,1.);vPos=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader:`precision highp float;
    varying vec3 vPos; uniform float uTime;uniform vec3 uSun;uniform sampler2D tNoise;
    float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;vec2 rg=texture2D(tNoise,(uv+.5)/256.).yx;return mix(rg.x,rg.y,f.z);}
    float fb(vec3 p){return .57*n3(p)+.29*n3(p*2.03+11.7)+.14*n3(p*4.17-8.2);}
    float density(vec3 p){
      float h=(p.y-410.)/220.;float profile=smoothstep(0.,.16,h)*(1.-smoothstep(.57,1.,h));
      vec3 q=p*vec3(.0048,.009,.0048)+vec3(uTime*.0018,0.,uTime*.0006);
      float broad=fb(q*.43+13.);float billow=fb(q+fb(q*.6)*.7);
      return max(0.,mix(billow,broad,.22)-.51)*profile;
    }
    void main(){
      vec3 rd=normalize(vPos-cameraPosition);float mu=max(dot(rd,uSun),0.);
      float horizon=exp(-max(rd.y,0.)*4.2);
      vec3 zenith=vec3(.08,.22,.36),haze=mix(vec3(.46,.59,.70),vec3(1.15,.68,.28),pow(mu,24.)*.90);
      vec3 sky=mix(zenith,haze,horizon*.86);
      sky+=vec3(1.,.69,.31)*pow(mu,38.)*.37;
      float sun=smoothstep(.99976,.99992,mu);
      sky+=vec3(9.,6.5,3.3)*sun;
      sky+=vec3(1.4,.85,.35)*pow(mu,550.);
      // Sparse high cirrus, stretched along the prevailing wind.
      vec2 cp=rd.xz/max(rd.y+.12,.06)*vec2(1.3,5.);
      float cir=fb(vec3(cp*.9+uTime*.0009,45.));
      float fibres=smoothstep(.58,.77,cir)*smoothstep(.025,.3,rd.y);
      sky=mix(sky,vec3(.74,.77,.73),fibres*.18);
      if(rd.y>.018){
        float start=max(0.,(410.-cameraPosition.y)/rd.y),end=min(6200.,(630.-cameraPosition.y)/rd.y);
        float stepLen=max(0.,end-start)/28.;vec3 acc=vec3(0.);float trans=1.;
        for(int i=0;i<28;i++){
          float t=start+(float(i)+.5)*stepLen;vec3 p=cameraPosition+rd*t;float d=density(p);
          if(d>.001){
            float shade=density(p+uSun*65.)*2.4+density(p+uSun*145.)*1.2;
            float light=exp(-shade*4.);
            float silver=pow(mu,8.)*.42;
            vec3 col=vec3(.30,.39,.50)*.57+vec3(1.18,.90,.59)*(light*.68+silver);
            col=mix(col,haze,1.-exp(-t*.00009));
            float alpha=1.-exp(-d*stepLen*.045);
            acc+=trans*col*alpha;trans*=1.-alpha;
          }
          if(trans<.025)break;
        }
        sky=sky*trans+acc;
      }
      gl_FragColor=vec4(sky,1.);
    }`
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(4400,32,16),material);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);

  const fogUniforms={uTime:uniforms.uTime,tNoise:{value:noise}};
  const fogMat=new THREE.ShaderMaterial({
    uniforms:fogUniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D tNoise;uniform float uTime;varying vec2 vUv;varying vec3 vWorld;
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=texture2D(tNoise,(i+.5)/256.).r,b=texture2D(tNoise,(i+vec2(1.5,.5))/256.).r,c=texture2D(tNoise,(i+vec2(.5,1.5))/256.).r,d=texture2D(tNoise,(i+1.5)/256.).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
      void main(){vec2 q=vWorld.xz*.006+vec2(uTime*.008,0.);float n=ns(q)*.65+ns(q*2.07)*.35;float edge=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x)*smoothstep(0.,.22,vUv.y)*smoothstep(1.,.78,vUv.y);float a=smoothstep(.38,.75,n)*edge*.14;gl_FragColor=vec4(.44,.55,.62,a);}`
  });
  for(let i=0;i<4;i++){const sheet=new THREE.Mesh(new THREE.PlaneGeometry(3100,2000),fogMat);sheet.rotation.x=-Math.PI/2;sheet.position.set(0,-18-i*18,-800);scene.add(sheet);}
  return {update(t){uniforms.uTime.value=t;}};
}
