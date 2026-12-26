import { Color, Vector3 } from "three";

/** Uniform objects shared by reference across every material in the world. */
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(0, 0.3, -1) },
  uSunCol: { value: new Color() },
  uSunPow: { value: 1 },
  uSunSize: { value: 0.04 },
  uZenith: { value: new Color() },
  uMid: { value: new Color() },
  uHorizon: { value: new Color() },
  uFogD: { value: 0.01 },
  uAmb: { value: 0.8 },
  uKey: { value: 1 },
};

export const COMMON = /* glsl */ `
uniform float uTime, uSunPow, uSunSize, uFogD, uAmb, uKey;
uniform vec3 uSunDir, uSunCol, uZenith, uMid, uHorizon;

float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }

/* The sky without clouds: used for reflections, glass and fog, so everything agrees. */
vec3 skyLite(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(uHorizon,uMid,smoothstep(0.,.3,y));
  c=mix(c,uZenith,smoothstep(.18,.85,y));
  float s=max(dot(d,uSunDir),0.);
  float g=uSunPow*(pow(s,5.)*.2+pow(s,40.)*.42);
  return mix(c,uSunCol*(.82+.2*uSunPow),clamp(g,0.,.88));
}
vec3 applyFog(vec3 col, vec3 wp){
  vec3 v=wp-cameraPosition; float dist=length(v); v/=dist;
  float f=1.-exp(-dist*uFogD*(1.+.9*exp(-max(wp.y,0.)*.3)));
  return mix(col, skyLite(normalize(vec3(v.x,.035,v.z))), clamp(f,0.,1.));
}
vec3 lit(vec3 alb, vec3 N, vec3 V, float gloss, float spec){
  vec3 amb=mix(uHorizon*.55, mix(uMid,uZenith,.35), N.y*.5+.5)*uAmb;
  float nl=max((dot(N,uSunDir)+.25)/1.25,0.);
  vec3 H=normalize(V+uSunDir);
  float sp=pow(max(dot(N,H),0.),gloss)*spec;
  float rim=pow(1.-max(dot(N,V),0.),3.)*max(dot(-V,uSunDir)*.5+.5,0.);
  return alb*(amb+uSunCol*uKey*nl*uSunPow)+uSunCol*(sp+rim*.35)*uSunPow*uKey;
}
`;
