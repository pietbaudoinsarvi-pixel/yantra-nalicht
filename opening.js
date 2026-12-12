(() => {
  'use strict';
  if(window.__identityOpeningProef==='throw')throw Error('fake dead splash');
  if (!window.__TAURI_INTERNALS__) {
    const p = new URLSearchParams(location.search);
    if (p.get('start') === '1' && window.parent && window.parent !== window) {
      window.__identityOpeningStart = true;
    }
    window.__TAURI_INTERNALS__ = {
      invoke: async function(naam, payload) {
        if (!window.parent || window.parent === window) return;
        const type = {
          opening_beeld: 'identity-opening-beeld',
          opening_klaar: 'identity-opening-klaar',
          opening_fout: 'identity-opening-fout',
        }[naam];
        if (!type) return;
        const doel = location.origin && location.origin !== 'null' ? location.origin : '*';
        window.parent.postMessage({ type, payload }, doel);
      },
    };
  }
  function report(error) {
    window.__TAURI_INTERNALS__.invoke('opening_fout',{melding:String(error)}).catch(error=>console.error('Opening diagnostics not available',error));
  }
  addEventListener('error',event=>report('opening error '+event.message));
  addEventListener('unhandledrejection',event=>report('opening rejection '+String(event.reason)));
  const params = new URLSearchParams(location.search);
  const root = document.documentElement;
  const stage = document.querySelector('#opstart');
  const image = stage.querySelector('.painting');
  const mark = stage.querySelector('.mark');
  const embryo = stage.querySelector('.embryo');
  const shell = stage.querySelector('.shell');
  const cells = stage.querySelector('.cells');
  const eyePlane = stage.querySelector('.eye-plane');
  const irises = [...stage.querySelectorAll('.iris')];
  const letter = stage.querySelector('.i');
  const words = [...stage.querySelectorAll('.word')];
  const primary = stage.querySelector('.word-primary');
  const morph = stage.querySelector('.word-morph');
  const eyeBack = stage.querySelector('.eye-back');
  const asset = {"width": 1280, "height": 720, "painting": "schilderij-1280.webp", "map": "groeikaart.r16", "mapWidth": 1672, "mapHeight": 941, "bytes": 476826};
  const clamp = v => Math.max(0,Math.min(1,v));
  const soft = v => {v=clamp(v);return v*v*(3-2*v);};
  const reduced = params.get('beweging') === 'uit' || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const still = false;
  const measured = params.get('meet') === '1';
  const settings = [
    ['circuit','--circuit-duur',1100], ['embryo','--embryo-duur',850],
    ['geboorte','--geboorte-duur',650], ['kijk','--kijk-duur',900],
    ['knipper','--knipper-duur',240], ['groei','--groei-duur',2300],
    ['easing','--groei-easing',45], ['mark','--mark-in',350],
    ['woord','--woord-in',500], ['hold','--rust',2500],
    ['tempo','--tempo',1]
  ];
  const values = {};
  for (const [key,token,def] of settings) {
    const raw = parseFloat(getComputedStyle(root).getPropertyValue(token));
    values[key] = Number.isFinite(raw) && raw > 0 ? raw : def;
  }
  const forcedStyle = /^[1-5]$/.test(params.get('stijl'));
  let style = forcedStyle ? params.get('stijl') : (Math.random()<.5?'3':'4');
  if(!forcedStyle){try{const previous=localStorage.getItem('identity:opening-style');
    if(previous==='3'||previous==='4')style=previous==='3'?'4':'3';
    localStorage.setItem('identity:opening-style',style);}catch{/* Zonder opslag blijft de willekeurige keuze staan. */}}
  const warp = !forcedStyle&&!reduced&&!still&&(params.get('warp')==='1'||Math.random()<1/3);
  const warpCycles = Math.random()<.5?1:2;
  report(`opening shape ${style}${warp?'->'+(style==='3'?'4':'3'):''}`);
  let pupil = /^#?[0-9a-f]{6}$/i.test(params.get('pupil')) ? '#'+params.get('pupil').replace('#','') : '#ffffff';
  root.style.setProperty('--pupil',pupil);
  let variant = params.get('teken') === 'stip' ? 'stip' : 'achter';
  const updateBrand = () => {stage.dataset.style=style;stage.dataset.mark=variant;primary.dataset.style=style;morph.dataset.style=style==='3'?'4':'3';};
  updateBrand();
  let raf=0, timer=0, gl=null, canvas=null, program=null, buffer=null;
  let textures=[], shaders=[], uniforms={}, started=0, previousFrame=0, progress=0;
  let circuitTime=0, circuitEnergy=0, circuitFallback=null, circuitPulse=null;
  let phase='loading', done=false, skipRequested=false;
  let mode='css', finalShown=false, generation=0, warping=false;
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]/4294967295;
  const metrics=window.opstartMeting={frames:[],frameCosts:[],paintCosts:[],frameIntervals:[],phases:[],resizes:[],mode:'loading',seed,
    timings:{...values},style,warpEnabled:warp,warpCycles,pupil,done:false,reduced,skipped:false,contextReleased:false,canvasRemoved:false};
  function schedule(callback,ms) {clearTimeout(timer);timer=setTimeout(()=>{timer=0;callback();},Math.max(0,ms));}
  let lastTick=0;
  function request(callback) {raf=requestAnimationFrame(now=>{raf=0;const begin=performance.now(),before=phase;
    if(measured&&lastTick)metrics.frameIntervals.push(now-lastTick);lastTick=now;
    callback(now);if(measured){const end=performance.now();metrics.frameCosts.push(end-begin);if(before==='paint'||phase==='paint')metrics.paintCosts.push(end-begin);
      performance.measure('opstart:frame-werk',{start:begin,end});}});}
  function setWord(opacity) {for(const word of words) word.style.opacity=opacity;}
  function setPhase(next) {if(phase===next)return;phase=next;stage.dataset.phase=next;
    metrics.phases.push({name:next,at:performance.now()});report(`opening phase ${next} t=${Math.round(performance.now())}`);}
  function pose(open=1,look=0,lift=0,i=0) {
    eyePlane.style.opacity='1';eyePlane.style.transform=`scaleY(${Math.max(.035,open)})`;
    for(const iris of irises)iris.setAttribute('transform',`translate(${look} 0)`);
    letter.style.opacity=String(i);mark.style.transform=`translate(-50%,calc(-50% - ${lift*70}px))`;
    eyeBack.setAttribute('transform',`translate(${6+16*lift} ${44+27*lift}) scale(3.25 2)`);
  }
  function showFinal() {progress=1;finalShown=true;embryo.style.display='none';pose(1,0,1,1);
    image.classList.remove('css-growth');image.style.opacity='1';setWord(1);releaseGraphics();}
  function releaseGraphics() {
    if(gl){for(const texture of textures)gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);for(const shader of shaders)gl.deleteShader(shader);
      const extension=gl.getExtension('WEBGL_lose_context');if(extension){extension.loseContext();metrics.contextReleased=gl.isContextLost();}gl=null;}
    textures=[];shaders=[];buffer=null;program=null;uniforms={};
    if(canvas){canvas.remove();canvas=null;}metrics.canvasRemoved=!stage.querySelector('canvas');
    if(circuitFallback){circuitFallback.remove();circuitFallback=null;circuitPulse=null;}
  }
  function release() {
    cancelAnimationFrame(raf);raf=0;clearTimeout(timer);timer=0;
    removeEventListener('resize',resize);removeEventListener('pointerdown',skip);removeEventListener('keydown',skip);
    releaseGraphics();
  }
  function complete() {
    if(done) return;done=true;setPhase('done');release();
    metrics.done=true;metrics.doneAt=performance.now();metrics.activeRaf=raf;metrics.activeTimers=Number(!!timer);
    metrics.duration=metrics.doneAt-started;
    performance.mark('opstart:klaar');
    dispatchEvent(new CustomEvent('opstart:klaar',{detail:{...metrics}}));
  }
  addEventListener('opstart:klaar',()=>{
    // Alleen de host zet deze proefwaarde, uitsluitend met de expliciete meetvlag.
    if(window.__identityOpeningProef==='invoke-key'){
      window.ipc.postMessage(JSON.stringify({cmd:'opening_klaar',payload:{},callback:991,error:992,__TAURI_INVOKE_KEY__:'nep'}));
      return;
    }
    window.__TAURI_INTERNALS__.invoke(window.__identityOpeningProef==='capability'?'plugin:window|destroy':'opening_klaar').catch(report);
  },{once:true});
  function hold(ms) {
    setPhase('hold');showFinal();metrics.finalAt=performance.mark('opstart:rust').startTime;
    const duration=Math.max(2500,ms);
    function finishHold(){const remaining=duration-(performance.now()-metrics.finalAt);
      if(remaining>0){schedule(finishHold,Math.max(1,Math.ceil(remaining)));return;}
      complete();}
    schedule(finishHold,Math.ceil(duration));
    if(warp&&!skipRequested){const delay=200,span=Math.min(1100,duration-500);
      warping=true;
      metrics.warpStart=metrics.finalAt+delay;
      function warpFrame(now){if(!warping)return;const t=clamp((now-metrics.warpStart)/span);
        const mix=soft(.5-.5*Math.cos(t*Math.PI*2*warpCycles));metrics.warpMix=mix;
        primary.style.opacity=String(1-mix);morph.style.opacity=String(mix);
        primary.style.transform=`scaleX(${1+.035*mix}) skewX(${-3*mix}deg)`;
        morph.style.transform=`scaleX(${1-.035*(1-mix)}) skewX(${3*(1-mix)}deg)`;
        if(t<1)request(warpFrame);else settleWarp();}
      request(warpFrame);
    }
  }
  function settleWarp(){warping=false;primary.style.opacity='1';primary.style.transform='none';morph.style.opacity='0';morph.style.transform='none';
    if(metrics.warpStart){metrics.warpEndAt=performance.now();metrics.warpEndedStyle=style;metrics.warpMix=0;}}
  function skip(event) {
    if(done||reduced||still||event.target.closest('a,button,input,select,textarea')) return;
    if(event.type==='keydown'&&['Tab','Shift','Control','Alt','Meta'].includes(event.key))return;
    if(event.type==='keydown') event.preventDefault();
    skipRequested=true;metrics.skipped=true;
    if(phase==='loading'){showFinal();return;}
    cancelAnimationFrame(raf);raf=0;settleWarp();clearTimeout(timer);timer=0;hold(values.hold*values.tempo);
  }
  function shader(type,source) {
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));shaders.push(s);return s;
  }
  function setupCircuitFallback(){
    if(reduced||still||skipRequested)return;
    const data={"size": 1600, "seed": 201020263, "routes": [[[0, 53.25], [73.17, 53.25], [562.75, 542.82], [518.82, 542.82], [776, 800], [800, 800]], [[0, 138.52], [54.1, 138.52], [474.22, 558.64], [534.64, 558.64], [776, 800], [800, 800]], [[0, 266.85], [38.95, 266.85], [372.65, 600.55], [576.55, 600.55], [776, 800], [800, 800]], [[0, 410.71], [52.27, 410.71], [325.99, 684.43], [660.43, 684.43], [776, 800], [800, 800]], [[0, 503.35], [51.36, 503.35], [243.11, 695.09], [671.09, 695.09], [776, 800], [800, 800]], [[0, 632.17], [25.57, 632.17], [144.93, 751.53], [727.53, 751.53], [776, 800], [800, 800]], [[0, 727.31], [63.57, 727.31], [109.94, 773.69], [749.69, 773.69], [776, 800], [800, 800]], [[0, 831.52], [28.31, 831.52], [51.0, 808.83], [767.17, 808.83], [776, 800], [800, 800]], [[0, 959.5], [50.8, 959.5], [159.26, 851.04], [724.96, 851.04], [776, 800], [800, 800]], [[0, 1090.99], [48.29, 1090.99], [249.48, 889.8], [686.2, 889.8], [776, 800], [800, 800]], [[0, 1215.57], [72.46, 1215.57], [332.83, 955.21], [620.79, 955.21], [776, 800], [800, 800]], [[0, 1299.61], [73.2, 1299.61], [420.53, 952.28], [623.72, 952.28], [776, 800], [800, 800]], [[0, 1417.22], [46.19, 1417.22], [406.37, 1057.03], [518.97, 1057.03], [776, 800], [800, 800]], [[0, 1560.6], [53.88, 1560.6], [585.1, 1029.38], [546.62, 1029.38], [776, 800], [800, 800]], [[1557.85, 0], [1557.85, 52.22], [1088.55, 521.52], [1088.55, 487.45], [800, 776], [800, 800]], [[1458.24, 0], [1458.24, 44.7], [1074.03, 428.91], [1074.03, 501.97], [800, 776], [800, 800]], [[1304.47, 0], [1304.47, 70.39], [988.74, 386.12], [988.74, 587.26], [800, 776], [800, 800]], [[1224.95, 0], [1224.95, 62.08], [943.32, 343.71], [943.32, 632.68], [800, 776], [800, 800]], [[1080.84, 0], [1080.84, 42.92], [895.0, 228.77], [895.0, 681.0], [800, 776], [800, 800]], [[1004.68, 0], [1004.68, 65.13], [862.28, 207.53], [862.28, 713.72], [800, 776], [800, 800]], [[866.63, 0], [866.63, 42.49], [821.5, 87.62], [821.5, 754.5], [800, 776], [800, 800]], [[768.75, 0], [768.75, 62.58], [789.15, 82.98], [789.15, 765.15], [800, 776], [800, 800]], [[650.51, 0], [650.51, 49.42], [757.47, 156.38], [757.47, 733.47], [800, 776], [800, 800]], [[503.69, 0], [503.69, 61.12], [680.39, 237.82], [680.39, 656.39], [800, 776], [800, 800]], [[429.28, 0], [429.28, 59.09], [688.41, 318.22], [688.41, 664.41], [800, 776], [800, 800]], [[283.32, 0], [283.32, 32.88], [606.38, 355.94], [606.38, 582.38], [800, 776], [800, 800]], [[152.6, 0], [152.6, 55.81], [555.26, 458.47], [555.26, 531.26], [800, 776], [800, 800]], [[74.3, 0], [74.3, 38.63], [591.07, 555.4], [591.07, 567.07], [800, 776], [800, 800]], [[1600, 1573.13], [1529.14, 1573.13], [1005.31, 1049.31], [1073.31, 1049.31], [824, 800], [800, 800]], [[1600, 1415.16], [1569.96, 1415.16], [1182.19, 1027.4], [1051.4, 1027.4], [824, 800], [800, 800]], [[1600, 1343.16], [1545.66, 1343.16], [1156.6, 954.1], [978.1, 954.1], [824, 800], [800, 800]], [[1600, 1230.3], [1567.8, 1230.3], [1271.04, 933.54], [957.54, 933.54], [824, 800], [800, 800]], [[1600, 1095.41], [1525.27, 1095.41], [1321.91, 892.05], [916.05, 892.05], [824, 800], [800, 800]], [[1600, 999.29], [1545.18, 999.29], [1416.87, 870.98], [894.98, 870.98], [824, 800], [800, 800]], [[1600, 880.48], [1547.12, 880.48], [1490.28, 823.64], [847.64, 823.64], [824, 800], [800, 800]], [[1600, 736.03], [1575.29, 736.03], [1535.44, 775.88], [848.12, 775.88], [824, 800], [800, 800]], [[1600, 611.04], [1572.4, 611.04], [1460.05, 723.39], [900.61, 723.39], [824, 800], [800, 800]], [[1600, 518.9], [1570.47, 518.9], [1405.79, 683.58], [940.42, 683.58], [824, 800], [800, 800]], [[1600, 402.5], [1546.46, 402.5], [1293.37, 655.59], [968.41, 655.59], [824, 800], [800, 800]], [[1600, 282.14], [1559.58, 282.14], [1252.43, 589.28], [1034.72, 589.28], [824, 800], [800, 800]], [[1600, 188.32], [1531.67, 188.32], [1145.49, 574.51], [1049.49, 574.51], [824, 800], [800, 800]], [[1600, 43.49], [1572.04, 43.49], [1078.39, 537.14], [1086.86, 537.14], [824, 800], [800, 800]], [[69.23, 1600], [69.23, 1559.4], [547.06, 1081.57], [547.06, 1076.94], [800, 824], [800, 800]], [[160.32, 1600], [160.32, 1573.27], [606.3, 1127.29], [606.3, 1017.7], [800, 824], [800, 800]], [[283.4, 1600], [283.4, 1573.71], [639.83, 1217.28], [639.83, 984.17], [800, 824], [800, 800]], [[396.03, 1600], [396.03, 1537.9], [668.37, 1265.56], [668.37, 955.63], [800, 824], [800, 800]], [[519.38, 1600], [519.38, 1574.26], [702.82, 1390.81], [702.82, 921.18], [800, 824], [800, 800]], [[598.41, 1600], [598.41, 1563.14], [738.15, 1423.41], [738.15, 885.85], [800, 824], [800, 800]], [[715.65, 1600], [715.65, 1540.22], [767.43, 1488.44], [767.43, 856.57], [800, 824], [800, 800]], [[840.82, 1600], [840.82, 1530.41], [814.77, 1504.37], [814.77, 838.77], [800, 824], [800, 800]], [[944.95, 1600], [944.95, 1527.66], [840.87, 1423.59], [840.87, 864.87], [800, 824], [800, 800]], [[1055.79, 1600], [1055.79, 1538.72], [896.25, 1379.18], [896.25, 920.25], [800, 824], [800, 800]], [[1200.47, 1600], [1200.47, 1569.55], [952.67, 1321.75], [952.67, 976.67], [800, 824], [800, 800]], [[1331.27, 1600], [1331.27, 1562.8], [975.43, 1206.97], [975.43, 999.43], [800, 824], [800, 800]], [[1418.4, 1600], [1418.4, 1536.98], [1010.27, 1128.85], [1010.27, 1034.27], [800, 824], [800, 800]], [[1542.23, 1600], [1542.23, 1555.89], [1022.32, 1035.99], [1022.32, 1046.32], [800, 824], [800, 800]]]},ns='http://www.w3.org/2000/svg';
    circuitFallback=document.createElementNS(ns,'svg');circuitFallback.classList.add('circuit-fallback');
    circuitFallback.setAttribute('viewBox',`0 0 ${data.size} ${data.size}`);circuitFallback.setAttribute('preserveAspectRatio','xMidYMid slice');circuitFallback.setAttribute('aria-hidden','true');
    const traces=document.createElementNS(ns,'g');traces.setAttribute('opacity','.15');
    circuitPulse=document.createElementNS(ns,'g');circuitPulse.classList.add('pulse');
    for(const route of data.routes){const path=document.createElementNS(ns,'path');path.setAttribute('d',route.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(''));
      path.setAttribute('pathLength','1000');traces.append(path);circuitPulse.append(path.cloneNode());}
    circuitFallback.append(traces,circuitPulse);stage.insertBefore(circuitFallback,stage.querySelector('.veil'));
  }
  function updateCircuits(){
    if(gl){draw(progress);return;}
    if(circuitFallback){circuitFallback.style.opacity=String(circuitEnergy*soft(circuitTime/.13));
      circuitPulse.setAttribute('stroke-dashoffset',String(80-circuitTime*1200));}
  }
  function setupGL(paint,map,asset,circuits) {
    canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');stage.insertBefore(canvas,stage.querySelector('.veil'));
    gl=params.get('webgl')==='uit'?null:canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
    if(!gl){canvas.remove();canvas=null;return;}
    program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,'#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;precision highp int;
      in vec2 uv;out vec4 colorOut;uniform sampler2D paint;uniform highp usampler2D map;uniform sampler2D circuits;
      uniform vec2 cover;uniform vec2 circuitCover;uniform float threshold;uniform float seed;uniform float circuitTime;uniform float circuitEnergy;
      void main(){vec2 q=(vec2(uv.x,1.-uv.y)-.5)*cover+.5;
        float arrival=float(texture(map,q).r)/65535.;
        // Stille ruis: dezelfde rand wordt nooit terug uitgewist.
        float grain=fract(sin(dot(floor(q*vec2(textureSize(map,0))),vec2(12.9898,78.233))+seed)*43758.5453)-.5;
        float edge=arrival+grain*.0025;
        float reveal=smoothstep(edge-.009,edge+.009,threshold);
        if(threshold<=0.)reveal=0.;if(threshold>=1.)reveal=1.;
        float wet=4.*reveal*(1.-reveal);
        vec3 color=texture(paint,q).rgb*(1.-.24*wet);
        vec2 cq=(vec2(uv.x,1.-uv.y)-.5)*circuitCover+.5;
        vec4 trace=texture(circuits,cq);
        float head=circuitTime*1.26-.12;
        float pulse=exp(-pow((trace.r-head)/.048,2.))+ .65*exp(-pow((trace.r-head+.32)/.06,2.));
        float awake=smoothstep(trace.r-.08,trace.r+.08,head+.18);
        float light=(trace.g*(.14*awake+1.15*pulse)+trace.b*2.4*pulse)*circuitEnergy*smoothstep(0.,.13,circuitTime);
        colorOut=vec4(color*reveal+vec3(.78,.91,1.)*light*(1.-reveal),1.);
      }`));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
    for(const name of ['paint','map','circuits','cover','circuitCover','threshold','seed','circuitTime','circuitEnergy'])uniforms[name]=gl.getUniformLocation(program,name);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    [paint,map,circuits].forEach((source,index)=>{const texture=gl.createTexture();textures.push(texture);gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,index===1?gl.NEAREST:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,index===1?gl.NEAREST:gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      if(index===1)gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,asset.mapWidth,asset.mapHeight,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,source);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.uniform1i(uniforms[['paint','map','circuits'][index]],index);});
    if(gl.getError()!==gl.NO_ERROR)throw Error('Texture upload failed');
    metrics.map={format:'R16UI',width:asset.mapWidth,height:asset.mapHeight,bytes:map.byteLength};
    gl.uniform1f(uniforms.seed,seed);mode='webgl2';
    canvas.addEventListener('webglcontextlost',()=>{if(gl&&!done){report('opening webglcontextlost');gl=null;mode='css';metrics.mode='css-context-lost';canvas.remove();canvas=null;image.style.opacity=finalShown?'1':String(soft(progress));}});
    const debug=gl.getExtension('WEBGL_debug_renderer_info');metrics.renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    resize();
  }
  function draw(value) {
    if(!gl||!canvas)return;
    const ratio=innerWidth/innerHeight,aspect=image.naturalWidth/image.naturalHeight;
    gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(uniforms.cover,Math.min(1,ratio/aspect),Math.min(1,aspect/ratio));
    gl.uniform2f(uniforms.circuitCover,Math.min(1,ratio),Math.min(1,1/ratio));
    gl.uniform1f(uniforms.circuitTime,circuitTime);gl.uniform1f(uniforms.circuitEnergy,circuitEnergy);
    gl.uniform1f(uniforms.threshold,value);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  function resize() {
    if(done||!gl||!canvas)return;
    const scale=Math.min(devicePixelRatio||1,1.5,2560/innerWidth,1600/innerHeight);
    const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale);
    // De bufferwissel en opnieuw tekenen gebeuren in één paint.
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;draw(progress);
      metrics.resizes.push({at:performance.now(),width,height,progress,phase,drawn:true});}
  }
  async function start() {
    const run=++generation;
    addEventListener('pointerdown',skip);addEventListener('keydown',skip);addEventListener('resize',resize);
    metrics.asset=asset.painting;
    image.src=asset.painting;
    try {
      // Decodeer het echte DOM-beeld, ook wanneer opacity nul is. Een apart
      // Image-object decodeerde in Chromium niet altijd dit statische eindbeeld.
      await image.decode();const paint=image;
      await Promise.all([document.fonts.load('500 24px Plex'),document.fonts.load('500 24px Grotesk'),document.fonts.load('400 24px Bodoni'),document.fonts.load('700 24px Wide')]);
      await document.fonts.ready;if(run!==generation)return;
      // De E precies op de hoofdletterhoogte: boven gelijk met de I, onder op de basislijn.
      {const c=document.createElement('canvas').getContext('2d');document.querySelectorAll('.e-strepen').forEach(e=>{const w=e.closest('.word');if(!w)return;const st=getComputedStyle(w),px=parseFloat(st.fontSize);if(!px)return;c.font=st.fontWeight+' '+px+'px '+st.fontFamily;const cap=c.measureText('IDNT').actualBoundingBoxAscent/px;if(cap>.4&&cap<1)e.style.setProperty('--e-h',cap.toFixed(4)+'em');});}
      if(!reduced&&!still&&!skipRequested&&params.get('webgl')!=='uit'){
        try{const response=await fetch(asset.map);if(!response.ok)throw Error('Time map '+response.status);
          const data=await response.arrayBuffer();if(data.byteLength!==asset.mapWidth*asset.mapHeight*2)throw Error('Time map length does not match');
          const circuits=new Image();circuits.src='circuits.png';await circuits.decode();
          setupGL(paint,new Uint16Array(data),asset,circuits);
          // Laat de compositor het eindbeeld alvast uploaden achter het
          // ondoorzichtige GL-canvas, zonder het te onthullen.
          if(gl)image.style.opacity='1';
        }catch(error){report('opening growth map/circuits/GL '+String(error));metrics.glError=String(error);releaseGraphics();mode='css';}}
    } catch(error) {report('opening painting/fonts '+String(error));metrics.assetError=String(error);mode='css';stage.style.background='#000';}
    metrics.mode=mode;started=performance.now();metrics.startedAt=started;performance.mark('opstart:start');
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(()=>{});
    if(reduced){hold(values.hold*values.tempo);return;}
    if(skipRequested){hold(values.hold*values.tempo);return;}
    if(!gl)setupCircuitFallback();
    const durations=Object.fromEntries(settings.map(([key])=>[key,values[key]*values.tempo]));
    const embryoStart=durations.circuit,birthStart=embryoStart+durations.embryo,eyeBorn=birthStart+durations.geboorte;
    const blinkStart=eyeBorn+durations.kijk,growthStart=blinkStart+durations.knipper;
    const growthEnd=growthStart+durations.groei,markEnd=growthEnd+durations.mark,wordEnd=markEnd+durations.woord;
    metrics.timeline={embryoStart,birthStart,eyeBorn,blinkStart,growthStart,growthEnd,markEnd,wordEnd};
    metrics.growthStart=started+growthStart;metrics.growthEnd=started+growthEnd;
    if(!gl){image.style.setProperty('--fallback-duration',durations.groei+'ms');image.classList.add('css-growth');}
    function lookAt(t){const keys=[[0,0],[.10,.45],[.17,-2.7],[.40,-2.7],[.46,-3],[.53,2.2],[.75,2.2],[.88,0],[1,0]];
      for(let i=1;i<keys.length;i++){if(t<=keys[i][0]){const a=keys[i-1],b=keys[i];return a[1]+(b[1]-a[1])*soft((t-a[0])/(b[0]-a[0]));}}return 0;}
    function tick(now) {
      if(done)return;const elapsed=now-started;
      circuitTime=clamp(elapsed/durations.circuit);
      circuitEnergy=elapsed<embryoStart?1:1-soft((elapsed-embryoStart)/(durations.embryo*.7));
      if(elapsed<embryoStart){setPhase('circuits');const t=circuitTime;
        embryo.style.opacity=String(soft((t-.55)/.45));
        embryo.setAttribute('transform',`translate(60 72) scale(${.12+.67*soft((t-.45)/.55)}) rotate(-14) translate(-60 -72)`);
      }else if(elapsed<birthStart){setPhase('embryo');embryo.style.opacity='1';
        const t=clamp((elapsed-embryoStart)/durations.embryo),pulse=Math.pow(Math.sin(t*Math.PI*2),8);
        const size=.79+.18*pulse+.05*t;
        embryo.setAttribute('transform',`translate(60 72) scale(${size}) rotate(${-14+7*t}) translate(-60 -72)`);
        shell.style.strokeWidth=String(1.3+.6*pulse);
        embryo.querySelector('.core').style.fill=`color-mix(in srgb, white ${100*(1-soft((t-.5)/.5))}%, var(--pupil))`;
      }else if(elapsed<eyeBorn){setPhase('birth');
        const t=soft((elapsed-birthStart)/durations.geboorte),open=soft((t-.2)/.8);
        embryo.setAttribute('transform',`translate(60 72) scale(${.86+1.9*t} ${Math.max(.015,1-t)}) rotate(${-7*(1-t)}) translate(-60 -72)`);
        cells.style.opacity=String(1-soft(t/.7));pose(open,0);
      }else{embryo.style.display='none';
        if(elapsed<blinkStart){setPhase('look');pose(1,lookAt((elapsed-eyeBorn)/durations.kijk));}
        else if(elapsed<growthStart){setPhase('blink');
          const t=(elapsed-blinkStart)/durations.knipper;
          const open=t<.18?1+.045*soft(t/.18):t<.44?1-soft((t-.18)/.26):t<.58?0:soft((t-.58)/.42);
          pose(open,0);
        }else pose(1,0,soft((elapsed-growthEnd)/durations.mark),soft((elapsed-growthEnd)/durations.mark));
      }
      const raw=clamp((elapsed-growthStart)/durations.groei),eased=raw+(soft(raw)-raw)*values.easing/100;
      if(elapsed>=growthStart&&elapsed<growthEnd){setPhase('paint');
        if(previousFrame){const delta=now-previousFrame;metrics.frames.push(delta);if(measured)performance.measure('opstart:groei-frame',{start:previousFrame,end:now});}
        previousFrame=now;
      }
      progress=eased;if(gl&&elapsed>=growthStart&&elapsed<growthEnd)draw(progress);else if(!gl&&elapsed>=growthStart)image.style.opacity='1';
      if(elapsed<growthStart)updateCircuits();
      if(elapsed>=growthEnd){if(!finalShown){finalShown=true;image.classList.remove('css-growth');image.style.opacity='1';releaseGraphics();
        metrics.paintCompleteAt=performance.now();performance.mark('opstart:schilderij-af');}setPhase(elapsed<markEnd?'mark':'word');}
      setWord(soft((elapsed-markEnd)/durations.woord));
      if(elapsed<wordEnd)request(tick);else hold(values.hold*values.tempo);
    }
    request(tick);
  }
  let starting=false;
  function visibleStart() {
    if(starting||!window.__identityOpeningStart||document.visibilityState!=='visible')return;
    starting=true;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(document.visibilityState!=='visible'){starting=false;return;}
      removeEventListener('opening:start',visibleStart);
      document.removeEventListener('visibilitychange',visibleStart);
      start().catch(report);
    }));
  }
  addEventListener('opening:start',visibleStart);
  document.addEventListener('visibilitychange',visibleStart);
  visibleStart();
})();
