import * as THREE from 'three';
import {clock} from './terrain.js';

export function makeSky(scene,texture){
 const mat=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,uniforms:{panorama:{value:texture},time:clock},
  vertexShader:`varying vec3 dir;void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 dir;uniform sampler2D panorama;uniform float time;
   void main(){
    vec3 d=normalize(dir);float e=asin(clamp(d.y,-1.,1.));
    float az=atan(d.x,-d.z)/6.2831853;
    float u=.46+az*2.+.16*sin(az*6.2831853)+time*.00015;
    float v=clamp((e+.03)/.83,.004,.997);
    vec3 c=texture2D(panorama,vec2(u,v)).rgb;
    c=mix(vec3(.64,.79,.86),c,smoothstep(-.04,.12,e)*.91);
    c=mix(c,vec3(.09,.34,.66),smoothstep(.68,1.43,e)*.8);
    vec3 clear=mix(vec3(.73,.89,.94),vec3(.16,.57,.81),smoothstep(-.09,.40,e));
    clear=mix(clear,vec3(.055,.31,.68),smoothstep(.38,1.38,e));
    float east=smoothstep(.25,.94,d.x);
    vec3 summer=mix(vec3(.87,.95,.91),vec3(.070,.51,.93),smoothstep(-.09,.33,e));
    summer=mix(summer,vec3(.018,.16,.72),smoothstep(.21,.62,e));
    clear=mix(clear,summer,east);
    float cloudBank=smoothstep(.03,.88,d.z+.12*d.x);
    gl_FragColor=vec4(mix(clear,c,.50*cloudBank),1.);
    #include <colorspace_fragment>
   }`
 });
 const sky=new THREE.Mesh(new THREE.SphereGeometry(1,44,24),mat);sky.frustumCulled=false;sky.renderOrder=-20;scene.add(sky);
}
