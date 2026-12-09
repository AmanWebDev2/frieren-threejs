import * as THREE from 'three';

// One resolve for the painted image, contact creases and the display transform.
export function makePost(renderer,scene,camera) {
  const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});
  target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  const uniforms={colorMap:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new THREE.Vector2()},nearFar:{value:new THREE.Vector2(camera.near,camera.far)}};
  const mat=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 q;uniform sampler2D colorMap,depthMap;uniform vec2 pixel,nearFar;
    float depthAt(vec2 uv){float d=texture2D(depthMap,uv).x;return nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x));}
    void main(){
      vec3 c=texture2D(colorMap,q).rgb;float z=depthAt(q);float ao=0.;
      for(int i=0;i<4;i++){float a=float(i)*1.5708+.45;float dz=z-depthAt(q+vec2(cos(a),sin(a))*pixel*3.);ao+=smoothstep(.025,.35,dz)*(1.-smoothstep(.35,1.8,dz));}
      c*=1.-ao*.024;c*=.87;
      c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
      c=mix(c,vec3(.063,.092,.094),.035);
      gl_FragColor=vec4(mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);
    }`});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);
  const pass=new THREE.Scene();pass.add(quad);
  const lens=new THREE.Camera();
  return {
    render(){renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(pass,lens);},
    resize(w,h){target.setSize(w,h);uniforms.pixel.value.set(1/w,1/h);},
    dispose(){target.dispose();target.depthTexture.dispose();mat.dispose();quad.geometry.dispose();}
  };
}
