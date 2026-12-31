import {bed,reliefMap} from './cosmos.js';
import {action} from './score.js';
import {vertex,fragment} from './shaders.js';
import {places,skies,companions} from './depth.js';
import {counts} from './film.js';
import {camera,limbs,yawOf} from './rig.js';

function program(gl) {
  const p=gl.createProgram();
  const source=vertex;
  for (const [type,src] of [[gl.VERTEX_SHADER,source],[gl.FRAGMENT_SHADER,fragment]]) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);
    gl.compileShader(sh);
    gl.attachShader(p,sh);
    gl.deleteShader(sh);
  }
  gl.transformFeedbackVaryings(p,['site'],gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) {
    const log=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join('\n');
    throw Error(log+'\n'+gl.getProgramInfoLog(p));
  }
  gl.useProgram(p);
  return p;
}

export function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:false,powerPreference:'high-performance'});
  if (!gl) throw Error('This viewer needs WebGL2.');
  const p=program(gl);
  const locations={};
  for(let k=0;k<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);k++) {
    const {name}=gl.getActiveUniform(p,k);
    locations[name]=gl.getUniformLocation(p,name);
  }
  const int=(k,v)=>gl.uniform1i(locations[k]??null,v);
  const float=(k,v)=>gl.uniform1f(locations[k]??null,v);
  ['shadow','field','tracks','rock','fromHull','toHull','impact'].forEach(int);
  const bindTexture=(i,tex)=>{
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,tex);
  };
  function texture(i,w,h,internal,format,type,data,filter,wrap=gl.CLAMP_TO_EDGE) {
    const tex=gl.createTexture();
    bindTexture(i,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,data);
    const param=(k,v)=>gl.texParameteri(gl.TEXTURE_2D,k,v);
    param(gl.TEXTURE_MIN_FILTER,filter); param(gl.TEXTURE_MAG_FILTER,filter);
    param(gl.TEXTURE_WRAP_S,wrap); param(gl.TEXTURE_WRAP_T,wrap);
    return tex;
  }
  const shadowSize=2048;
  const depth=texture(0,shadowSize,shadowSize,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Shadow framebuffer incomplete');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  // A second comparison texture prevents feedback during the light pass.
  const unused=texture(0,1,1,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  // A moving pearl is tested at the surface it leaves and again at the
  // surface it reaches, never against a partly released mesh.
  const travelFB=gl.createFramebuffer();
  const endpoints=[4,5].map(unit=>{
    const t=texture(unit,2048,1280,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    return t;
  });
  const blank=texture(1,1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,null,gl.NEAREST);
  const footprint=texture(6,128,80,gl.R8,gl.RED,gl.UNSIGNED_BYTE,null,gl.LINEAR);
  const sampleBuffer=gl.createBuffer();
  function impressions(map) {
    bindTexture(6,footprint);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,128,80,gl.RED,gl.UNSIGNED_BYTE,map);
  }
  // Visible points of a scene. The answer arrives some frames later, so the
  // film does not wait for the graphics card.
  function surface(asset,ground) {
    const n=Math.min(98304,asset.main);
    const samples=new Float32Array(n*4);
    if(ground) gl.bindVertexArray(null);
    else asset.bind('contact',asset.cloud,asset.stride,null,0);
    int('hulls',0);int('pass',6);int('layer',ground?2:0);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,sampleBuffer);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,samples.byteLength,gl.STREAM_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,sampleBuffer);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS,0,n);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    return new Promise((resolve,reject)=>{
      const look=()=>{
        const state=gl.clientWaitSync(fence,0,0);
        if(state===gl.TIMEOUT_EXPIRED) {setTimeout(look,4);return;}
        gl.deleteSync(fence);
        if(state===gl.WAIT_FAILED) {reject(Error('Lost the graphics card'));return;}
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,sampleBuffer);
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,samples);
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,null);
        resolve(samples);
      };
      setTimeout(look,4);
    });
  }
  let ground,crust;
  const ready=Promise.all([bed(),reliefMap()]).then(([sand,rock])=>{
    ground=texture(1,512,512,gl.RGBA16F,gl.RGBA,gl.FLOAT,sand.field,gl.LINEAR,gl.REPEAT);
    crust=texture(3,1152,576,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,rock,gl.LINEAR,gl.REPEAT);
  });
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  // Keep the clear alpha of one. No emulated opaque surface or alpha fix-up.
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);

  // Large buffers go to the card in slices, a few megabytes per frame.
  const waiting=[];
  function stream(data,target=gl.ARRAY_BUFFER) {
    const b=gl.createBuffer(),bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
    gl.bindVertexArray(null);
    gl.bindBuffer(target,b);
    if(bytes.length<2e6) gl.bufferData(target,data,gl.STATIC_DRAW);
    else {
      gl.bufferData(target,bytes.length,gl.STATIC_DRAW);
      waiting.push({b,bytes,target,done:0});
    }
    return b;
  }
  function pump(budget) {
    while(waiting.length && budget>0) {
      const job=waiting[0],n=Math.min(budget,job.bytes.length-job.done);
      if(!job.dropped) {
        gl.bindVertexArray(null);
        gl.bindBuffer(job.target,job.b);
        gl.bufferSubData(job.target,job.done,job.bytes,job.done,n);
      }
      job.done+=n;budget-=n;
      if(job.dropped || job.done===job.bytes.length) waiting.shift();
    }
    return waiting.length;
  }
  function drop(b) {
    const job=waiting.find(j=>j.b===b);
    if(job) job.dropped=true;
    gl.deleteBuffer(b);
  }

  function upload(result) {
    const buffers=[], arrays=new Map();
    function buffer(data,target) {
      const b=stream(data,target);
      buffers.push(b);
      return b;
    }
    const {id,stride,packed,main,air,fine,texture:map,mesh}=result;
    const asset={id,stride,packed,main,air,fine,cloud:buffer(result.data)};
    if (mesh) {
      asset.mesh=buffer(mesh.vertices);
      asset.indices=buffer(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
      asset.elements=mesh.indices.length;
      asset.type=mesh.indices instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;
    }
    if (map) {
      asset.map=packed
        ?texture(2,map.width,map.height,gl.RGBA32F,gl.RGBA,gl.FLOAT,map.field,gl.NEAREST)
        :texture(1,map.width,map.height,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,map.field,gl.LINEAR,gl.REPEAT);
    }
    // Capture each buffer layout once rather than rebinding up to twelve
    // streaming attributes per pass on every frame.
    asset.bind=(name,buf,width,next,other,index=null)=>{
      const key=name+(next?'Pair':'Only');
      const prior=arrays.get(key);
      if (prior && prior.next===next) {gl.bindVertexArray(prior.vao);return;}
      if (prior) gl.deleteVertexArray(prior.vao);
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      attributes(0,buf,width,packed);attributes(6,next,other);
      if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      arrays.set(key,{vao,next});
    };
    asset.free=()=>{
      arrays.forEach(item=>gl.deleteVertexArray(item.vao));
      buffers.forEach(drop);
      if (asset.map) gl.deleteTexture(asset.map);
    };
    return asset;
  }
  function attributes(base,buf,stride,packed) {
    if (buf) gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for (let i=0;i<6;i++) {
      if (packed && i<4) {
        // Position and group, then normal, path and material in bytes.
        gl.enableVertexAttribArray(base+i);
        if(i) gl.vertexAttribPointer(base+i,4,i<3?gl.BYTE:gl.UNSIGNED_BYTE,true,stride,12+i*4);
        else gl.vertexAttribPointer(base,4,gl.FLOAT,false,stride,0);
      } else if (buf && !packed && i*4<stride) {
        gl.enableVertexAttribArray(base+i);
        gl.vertexAttribPointer(base+i,4,gl.FLOAT,false,stride*4,i*16);
      } else gl.disableVertexAttribArray(base+i);
    }
  }
  function fit(w,h) {
    if (canvas.width!==w || canvas.height!==h) {canvas.width=w; canvas.height=h;}
  }
  function wipe(w,h) {
    fit(w,h);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function draw(cue,a,b,quality,theme,w,h,{sample:sampleOnly=false,share=1,quiet=false}={}) {
    gl.useProgram(p);
    gl.enable(gl.DEPTH_TEST);
    const time=cue.time;
    const {enter,leave}=cue;
    const exposure=1-Math.max(enter,leave);
    float('dawn',exposure);float('frameWidth',w);
    float('direction',enter>0?1:leave>0?-1:0);
    if (!quiet) fit(w,h);
    const day=theme==='light'?1:0,bg=day?.98:.017;
    const aspect=w/h;
    const {id,elapsed,phase}=cue;
    const t=cue.at??action(id,elapsed),then=cue.then||0;
    float('localTime',elapsed);
    int('current',id); int('following',cue.next);
    float('elapsed',t); float('phase',phase); float('then',then); float('clockTime',time);
    float('wind',cue.wind);float('travel',cue.travel);
    float('span',cue.body);gl.uniform4fv(locations.goal??null,cue.goal||[0,0,.1,.1]); float('day',day);
    float('fine',a.fine*share**-.36);
    float('loopSeconds',476);
    const mix=phase*phase*(3-2*phase);
    const sample=list=>{
      if(id===19 && enter>0) return list[1];
      const next=list[cue.next]||list[id];
      return list[id].map((x,i)=>x+(next[i]-x)*mix);
    };
    gl.uniform4fv(locations.land,sample(places));
    gl.uniform4fv(locations.companion,sample(companions));
    gl.uniform4fv(locations.planetSky,sample(skies));
    const crafted=id===8 || id===9;
    if(crafted) {
      const at=cue.wind-40,{eye,lens,focus}=camera(id,at);
      gl.uniformMatrix4fv(locations.viewer??null,false,eye);
      float('lens',lens);float('focus',focus);float('yaw',yawOf(at));
      if(id===8 && locations['limb[0]']) gl.uniformMatrix4fv(locations['limb[0]'],false,limbs(at));
    }
    float('aspect',aspect); float('frameScale',Math.min(1,aspect*.92));
    float('centre',Math.min(.43*aspect,Math.max(0,aspect-1)*.96));
    float('pixel',Math.pow(h/970,.78)*Math.min(1,Math.pow(aspect,.69))); float('quality',Math.pow(600000/counts[quality],.34));
    const caster=crafted || id===18?a:b?.id===18?b:null;
    const lightTime=caster===a?t:then;
    let key=[-.727,.472,.50];
    if(id===8) key=[-.78,.47,.38];
    if(id===9) key=[-.56,.50,.66];
    if (caster?.id===18) {
      const eclipse=Math.exp(-(((lightTime-14.2)/1.87)**2));
      const angle=.75+lightTime*.042+1.53*eclipse;
      key=[-Math.sin(angle),.245-.177*eclipse,Math.cos(angle)];
    }
    gl.uniform3fv(locations.key,key.map(x=>x/Math.hypot(...key)));
    bindTexture(1,ground);
    bindTexture(3,crust);
    bindTexture(2,a.map??blank);
    int('layer',0);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if(sampleOnly) return surface(a,id>17 && enter>0);
    const lift=Math.max(0,Math.min(1,(exposure-.16)/.73));
    const base=lift*lift*(3-2*lift);
    gl.clearColor(bg*base,bg*base,bg*base,base);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    function hull(asset) {
      asset.bind('hull',asset.mesh,asset.stride,null,0,asset.indices);
      gl.drawElements(gl.TRIANGLES,asset.elements,asset.type,0);
    }
    if (caster) {
      bindTexture(0,unused);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,shadowSize,shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      int('pass',1); int('current',caster.id);
      float('elapsed',lightTime); float('phase',caster===a?phase:0);
      hull(caster,lightTime);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      int('current',id); float('elapsed',t); float('phase',phase);
    }
    int('hulls',0);
    const needsFrom=phase<.96 && a.mesh, needsTo=b?.mesh;
    if (phase>0 && (needsFrom || needsTo)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,travelFB);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      gl.viewport(0,0,2048,1280);
      bindTexture(4,unused);bindTexture(5,unused);
      int('pass',4);
      for (const [i,asset] of [a,b].entries()) {
        if (i?!needsTo:!needsFrom) continue;
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,endpoints[i],0);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        int('current',asset.id); float('elapsed',i?then:t);
        hull(asset,i?then:t);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      int('current',id);float('elapsed',t);
      bindTexture(4,endpoints[0]);bindTexture(5,endpoints[1]);
      int('hulls',(needsFrom?1:0)+(needsTo?2:0));
    } else if (!phase && a.mesh) {
      gl.colorMask(false,false,false,false);
      int('pass',2);
      gl.viewport(0,0,w,h);
      hull(a,t);
      gl.colorMask(true,true,true,true);
    }
    gl.viewport(0,0,w,h);
    bindTexture(0,depth);
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    int('pass',0);
    gl.depthMask(false);
    int('layer',2);
    gl.drawArrays(gl.POINTS,0,Math.floor(a.air*share));
    int('layer',0);
    a.bind('cloud',a.cloud,a.stride,b?.cloud,b?.stride);
    gl.drawArrays(gl.POINTS,0,Math.floor(a.main*share));
    gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH]);
  }
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const label=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  // Blocking readback is reserved for the lab timing probe.
  const probe=new Uint8Array(4);
  function complete() {
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe);
    const error=gl.getError();
    if(error) throw Error('GL error '+error);
  }
  // At most two frames wait on the card. Without this limit a slow card
  // collects many frames and then stops for a moment.
  const fences=[];
  const idle=()=>new Promise(resolve=>setTimeout(resolve,1));
  async function breathe() {
    fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));
    gl.flush();
    for(;;) {
      while(fences.length && gl.clientWaitSync(fences[0],0,0)!==gl.TIMEOUT_EXPIRED) gl.deleteSync(fences.shift());
      if(fences.length<3) return;
      await idle();
    }
  }
  return {gl,breathe,upload,stream,pump,drop,draw,wipe,label,ready,complete,impressions};
}
