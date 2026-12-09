// Seeded, continuous heightfield in metres. The survey holds the major landforms;
// the finer surface and the ridge footway are evaluated at mesh or walking resolution.
export const EXTENT = 3072;
const SAMPLES = 769, STEP = 2*EXTENT/(SAMPLES-1);
const survey = new Float32Array(SAMPLES*SAMPLES);
const lerp = (a,b,t) => a+(b-a)*t;
export function smooth(a,b,v) {
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);
}
function hash(x,z){
  let h=Math.imul(x,1597334677)^Math.imul(z,3812015801);
  h=Math.imul(h^(h>>>16),2246822519);
  return ((h^(h>>>13))>>>0)/4294967295;
}
export function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
  return lerp(lerp(hash(i,j),hash(i+1,j),u*u*(3-2*u)),
              lerp(hash(i,j+1),hash(i+1,j+1),u*u*(3-2*u)),v*v*(3-2*v));
}
function fractal(x,z){
  return noise(x,z)*.54+noise(1.71*x+.98*z+27,1.71*z-.98*x+11)*.27+
         noise(x*4.13-11,z*4.13+33)*.13+noise(x*8.4+2,z*8.4)*.06;
}
function spine(x,z,depth,width,phase,amplitude){
  const crest=-depth+width*(.5*Math.sin(x/(width*1.8)+phase)+.6*(noise(x/width,phase)-.5));
  const offset=z-crest;
  const flank=offset/(width*(offset>0?.84:1.45));
  const apron=Math.exp(-(Math.abs(flank)**1.32));
  const peaks=.46+.68*fractal(x/(width*.95),phase+2)+.20*Math.cos(x/(width*.86)+phase);
  return amplitude*peaks*apron;
}
function regionalHeight(x,z){
  const warp=fractal(x*.0023+6,z*.0023)*125;
  const a=x+warp,b=z+warp*.43;
  const rightShoulder=smooth(10,540,a);
  const forward=Math.max(
    spine(a,b,470,218,4,375)*(1-.45*rightShoulder),
    spine(a,b,1170,370,13,633),
    spine(a,b,2140,475,18,887)
  );
  // Oblique transverse ranges continue around the valley for free exploration.
  const transverse=Math.max(spine(b,-a,920,290,7,620),spine(b,a,1020,345,16,685),
                             spine(a,-b,1140,385,8,730));
  const mass=Math.max(forward,transverse);
  const ridge=1-Math.abs(2*fractal(a*.0055,b*.0038)-1);
  const incision=(1-ridge)**1.35;
  const folded=fractal(a*.011+2.4*noise(b*.011,a*.009),b*.0084);
  const couloir=Math.abs(2*noise(a*.0085+noise(b*.004,a*.002)*2.2,b*.0026+a*.0014)-1);
  const ribs=(Math.sqrt(couloir)-.54)*mass*.22;
  const highland=-160+mass+(folded-.5)*mass*.18-incision*mass*.25+ribs+
         116*(fractal(x*.0035+16,z*.0035)-.43);
  const valleyEnd=1-smooth(590,820,Math.abs(x));
  const rolling=(fractal(x*.007+3,z*.007)-.45)*25;
  const shoulder=-106+(258+48*Math.sin(x*.012+.5))*Math.exp(-((z+282-.24*x+62*Math.sin(x*.008))**2)/21500);
  const moor=-111+(278+48*Math.sin(x*.014))*Math.exp(-((z+493+.30*x+71*Math.sin(x*.012))**2)/30500);
  const foothills = Math.max(highland,-147+valleyEnd*(147+Math.max(shoulder,moor)+rolling));
  // A long, open saddle falls away to the right of the limestone shoulder.
  const saddle = smooth(-390,5,x-.09*z)*smooth(65,420,-z);
  let land = lerp(foothills,foothills*.47-54,saddle);
  const shoulderAxis=x+380+.43*(z+515)+21*(folded-.5);
  const summit = Math.hypot(shoulderAxis/(shoulderAxis<0?500:354),(z+515)/460);
  const limestone = 347-287*summit + 79*(folded-.45) + 57*(ridge-.75);
  land=lerp(land,land*.62-12,smooth(550,1050,-z)*(1-smooth(-150,90,x)));
  land = Math.max(land,limestone);
  // Glacial valley opening eastward, with shallow alluvial banks around the river.
  if(x>90){
    const bank=Math.abs(z-riverZ(x));
    const reach=smooth(90,280,x)*(1-smooth(1650,2140,x));
    const floor=-100+Math.min(140,bank*.18)+(fractal(x*.009,z*.009)-.5)*13;
    land=lerp(land, floor+(land-floor)*smooth(80,560,bank),reach);
    land=lerp(land,-108+.002*x,smooth(105,290,x)*(1-smooth(1600,1900,x))*(1-smooth(13,52,bank)));
  }
  // A broken arête and its long sunny spur frame the glacial outlet.
  if(x>160){
    const crestZ=-560-.32*(x-850)+19*Math.sin(x*.006);
    const flank=z-crestZ;
    const shoulder=475-(flank>0?.98:1.1)*Math.abs(flank)-.47*Math.abs(x-850+.67*flank);
    const farHorn=590-.85*Math.abs(z+28+.22*(x-2150))-.63*Math.abs(x-2150);
    const crags=70*(folded-.48)+32*(couloir-.55);
    const bank=Math.abs(z-riverZ(x));
    const relief=Math.max(0,shoulder+crags-land)*smooth(35,235,-z-100);
    const headwall=Math.max(0,farHorn+crags-land)*smooth(1550,1980,x);
    land+=Math.max(relief,headwall)*smooth(160,465,x);
    const plain=(1-smooth(137,365,Math.abs(z+85)))*smooth(135,320,x)*(1-smooth(1470,1860,x));
    const terrace=-100+.002*x+.063*Math.min(260,bank)+7*(folded-.5);
    land=lerp(land,terrace,plain);
    // Long grass-covered fans rise gradually from the floodplain to the scree.
    const northBank=Math.max(0,-z-184-18*Math.sin(x*.007));
    const fanLimit=terrace+northBank*(.66+.0015*northBank)+19*(folded-.45);
    const fanMask=smooth(220,530,x)*(1-smooth(1160,1660,x))*smooth(65,160,-z);
    land=lerp(land,Math.min(land,fanLimit),fanMask);
    const bed=smooth(205,305,x)*(1-smooth(1580,1840,x))*(1-smooth(18,52,bank));
    land=lerp(land,-108+.002*x,bed);
  }
  return land;
}
export const riverZ=x=>-105+125*Math.sin(x*.0065+.9)+35*Math.sin(x*.016-.7);
export const ridgeX=z=>11*Math.sin(z*.018)+.095*z;
export const trailX=z=>ridgeX(z)+4.6*Math.sin(z*.055+.4)+2.2*Math.sin(z*.092-.8);
function surveyedHeight(x,z){
  const u=Math.max(0,Math.min(SAMPLES-1.001,(x+EXTENT)/STEP));
  const v=Math.max(0,Math.min(SAMPLES-1.001,(z+EXTENT)/STEP));
  const i=Math.floor(u),j=Math.floor(v),p=j*SAMPLES+i;
  return lerp(lerp(survey[p],survey[p+1],u-i),lerp(survey[p+SAMPLES],survey[p+SAMPLES+1],u-i),v-j);
}
export function heightAt(x,z){
  let h=surveyedHeight(x,z);
  if(Math.abs(x)<610 && z>-610 && z<500){
    const dx=x-ridgeX(z);
    const width=(dx<0?103-62*Math.exp(-((z-17)**2)/3600):132)+13*Math.sin(z*.017)+.13*Math.max(0,z);
    const knoll=5.7*Math.exp(-((z-4)**2)/529)-2.8*Math.exp(-((z-36)**2)/361);
    const crest=133+.105*z+2.1*Math.sin(z*.048)+4.5*Math.sin(z*.023)+knoll;
    const ridge=Math.exp(-Math.pow(Math.abs(dx)/width,2.7))*
      smooth(-530,-170,z)*(1-smooth(270,470,z));
    const bank=smooth(12,70,Math.abs(dx));
    h=lerp(h,crest+(noise(x*.060,z*.045)-.5)*(.50+7*bank),ridge);
  }
  if(x>37 && x<106 && z>-29 && z<40){
    const brow=Math.exp(-(((x-68)/22)**4+((z-5)/23)**4));
    h=lerp(h,105.2-.04*(x-67)+.47*noise(x*.34,z*.26),brow);
  }
  // A trail bench cut into a tilted sequence of sedimentary beds.
  if(z < -75 && z > -176 && Math.abs(x)<62){
    const t=x-trailX(z), along=smooth(-176,-150,z)*(1-smooth(-100,-75,z));
    const spur=Math.exp(-((z+111)**2)/19)+1.1*Math.exp(-((z+126)**2)/32)+.85*Math.exp(-((z+149)**2)/38);
    const toe=3.85+.9*Math.sin(z*.35)+.45*Math.sin(z*.92)-2.7*spur;
    const fault=(noise(z*.24,7)-.5)*1.2;
    const face=smooth(toe,toe+1.15,t)*2.8+smooth(toe+1.55+fault,toe+2.55+fault,t)*1.7+
      smooth(toe+3.3,toe+4.6,t)*3.1+smooth(toe+5.6-fault,toe+7.6-fault,t)*2.8;
    h+=along*(face*(.82+.25*Math.sin(z*.18)+.34*spur)*(1-smooth(14,37,t))-6.2*(1-smooth(-7,-2.8,t))*(1-smooth(12,29,-t)));
  }
  return h;
}
export function gradeAt(x,z,step=1){
  const dx=(heightAt(x+step,z)-heightAt(x-step,z))/(2*step);
  const dz=(heightAt(x,z+step)-heightAt(x,z-step))/(2*step);
  return {dx,dz,slope:Math.hypot(dx,dz)};
}
export function buildSurvey(){
  for(let j=0;j<SAMPLES;j++)for(let i=0;i<SAMPLES;i++){
    survey[j*SAMPLES+i]=regionalHeight(-EXTENT+i*STEP,-EXTENT+j*STEP);
  }
}
