/* رسم عالم FARM WORLD بإسقاط إيزومتري Canvas 2D — بلا مكتبات خارجية */
(function () {
  var FW = window.FW, C = FW.CONFIG, CR = FW.CROPS, G = FW.Game, Grid = FW.Grid;
  var W = FW.World = {}, canvas, ctx, width = 0, height = 0;
  var tileW = 54, tileH = 28, zoom = 1, target = { x: 4.5, z: 4.5 }, cursor = null;
  var dirty = true, lastNow = Date.now();
  function sx(x,z){ return (x-z)*tileW/2; }
  function sy(x,z){ return (x+z)*tileH/2; }
  function project(x,z){ return {x:width/2+(sx(x,z)-sx(target.x,target.z))*zoom, y:height/2+((sy(x,z)-sy(target.x,target.z)))*zoom}; }
  function polygon(points, fill, stroke){ ctx.beginPath(); points.forEach(function(p,i){ if(!i)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y); });ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();} }
  function diamond(x,z,fill,stroke){var p=project(x,z), w=tileW*zoom/2,h=tileH*zoom/2;polygon([{x:p.x,y:p.y-h},{x:p.x+w,y:p.y},{x:p.x,y:p.y+h},{x:p.x-w,y:p.y}],fill,stroke);}
  function text(s,x,y,color,size){ctx.fillStyle=color||'#fff';ctx.font='bold '+(size||14)+'px sans-serif';ctx.textAlign='center';ctx.fillText(s,x,y);}
  function drawWater(x,z){ diamond(x,z,'#299bd0','#78d3ee'); var p=project(x,z);ctx.strokeStyle='rgba(220,250,255,.45)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(p.x-8*zoom,p.y);ctx.lineTo(p.x+8*zoom,p.y);ctx.stroke(); }
  function drawCrop(x,z,t,now){
    var p=project(x,z), progress=G.progress(t,now), stage=progress>=1?2:progress>=.4?1:0, def=CR[t.c];
    var count=t.c==='corn'?3:4, hh=(t.c==='corn'?25:19)*(0.35+progress*.75)*zoom;
    for(var i=0;i<count;i++){
      var ox=((i%2)-.5)*12*zoom, oy=(Math.floor(i/2)-.5)*7*zoom;
      ctx.strokeStyle=stage===2?'#b6a34c':stage===1?'#6b9d35':'#55a94a';ctx.lineWidth=2.5*zoom;
      ctx.beginPath();ctx.moveTo(p.x+ox,p.y+oy);ctx.lineTo(p.x+ox,p.y+oy-hh);ctx.stroke();
      ctx.fillStyle=stage===2?'#e6c75b':stage===1?'#91c94d':'#5fbd54';
      ctx.beginPath();ctx.ellipse(p.x+ox-4*zoom,p.y+oy-hh*.55,5*zoom,2.7*zoom,-.5,0,Math.PI*2);ctx.fill();
      if(stage===2){ctx.fillStyle='#e9c85c';ctx.fillRect(p.x+ox-1.5*zoom,p.y+oy-hh-4*zoom,3*zoom,7*zoom);}
    }
  }
  function drawFence(x,z){var p=project(x,z),w=tileW*zoom/2,h=tileH*zoom/2;ctx.strokeStyle='#8c582e';ctx.lineWidth=3*zoom;ctx.beginPath();ctx.moveTo(p.x-w*.65,p.y-h*.4);ctx.lineTo(p.x-w*.65,p.y-h*.4-13*zoom);ctx.moveTo(p.x+w*.65,p.y-h*.4);ctx.lineTo(p.x+w*.65,p.y-h*.4-13*zoom);ctx.moveTo(p.x-w*.65,p.y-h*.4-9*zoom);ctx.lineTo(p.x+w*.65,p.y-h*.4-9*zoom);ctx.stroke();}
  function drawHouse(){
    var p=project(4.5,4.5),s=zoom;
    polygon([{x:p.x-30*s,y:p.y-8*s},{x:p.x,y:p.y-25*s},{x:p.x+30*s,y:p.y-8*s},{x:p.x,y:p.y+10*s}],'#d7b98b','#8e7655');
    polygon([{x:p.x-30*s,y:p.y-8*s},{x:p.x,y:p.y-25*s},{x:p.x,y:p.y-53*s},{x:p.x-30*s,y:p.y-35*s}],'#b84e32','#873a27');
    polygon([{x:p.x,y:p.y-25*s},{x:p.x+30*s,y:p.y-8*s},{x:p.x+30*s,y:p.y-35*s},{x:p.x,y:p.y-53*s}],'#d06a43','#873a27');
    polygon([{x:p.x-25*s,y:p.y-8*s},{x:p.x,y:p.y+7*s},{x:p.x,y:p.y-22*s},{x:p.x-25*s,y:p.y-37*s}],'#f1dfba','#a58a61');
    polygon([{x:p.x,y:p.y+7*s},{x:p.x+25*s,y:p.y-8*s},{x:p.x+25*s,y:p.y-37*s},{x:p.x,y:p.y-22*s}],'#e7d2a8','#a58a61');
    ctx.fillStyle='#75472e';ctx.fillRect(p.x-4*s,p.y-18*s,8*s,20*s);text('🏠',p.x,p.y-49*s,'#fff',17*s);
  }
  function drawTree(x,z){var p=project(x,z);ctx.fillStyle='#76502f';ctx.fillRect(p.x-2*zoom,p.y-13*zoom,4*zoom,13*zoom);ctx.fillStyle='#388b43';ctx.beginPath();ctx.arc(p.x,p.y-19*zoom,10*zoom,0,Math.PI*2);ctx.fill();}
  function draw(){
    if(!ctx)return;var now=Date.now();lastNow=now;ctx.clearRect(0,0,width,height);
    var grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,'#b7e4ee');grad.addColorStop(.48,'#d5e8bb');grad.addColorStop(1,'#87b96a');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
    // draw tiles back-to-front
    for(var sum=C.MIN*2;sum<=C.MAX*2;sum++) for(var x=C.MIN;x<=C.MAX;x++){var z=sum-x;if(z<C.MIN||z>C.MAX)continue;
      if(Grid.isCanal(x)||Grid.isCanal(z)){drawWater(x,z);continue;}
      var owned=G.isOwned(x,z), t=G.getTile(x,z), col=owned?(((x+z)&1)?'#91ce63':'#87c45a'):(((x+z)&1)?'#719d58':'#6d9652');
      if(t&&t.t==='soil')col='#805638';if(t&&t.t==='crop')col=G.isWet(t,now)?'#65452e':'#805638';if(t&&t.t==='fence')col='#80b65b';
      diamond(x,z,col,'rgba(45,85,36,.22)');
      if(t&&t.t==='crop')drawCrop(x,z,t,now);if(t&&t.t==='fence')drawFence(x,z);
      if(!owned && (x%3===0&&z%3===0)){var pp=project(x,z);text('🔒',pp.x,pp.y, '#fff',12*zoom);}
    }
    // canal shimmer and farmhouse
    drawHouse();
    // small trees outside owned starter land
    [[-2,2],[11,1],[1,11],[10,10],[-3,8]].forEach(function(v){drawTree(v[0],v[1]);});
    if(cursor){var cp=project(cursor.x,cursor.z);polygon([{x:cp.x,y:cp.y-tileH*zoom/2},{x:cp.x+tileW*zoom/2,y:cp.y},{x:cp.x,y:cp.y+tileH*zoom/2},{x:cp.x-tileW*zoom/2,y:cp.y}],'rgba(255,235,59,.18)','#ffeb3b');}
    requestAnimationFrame(draw);
  }
  W.init=function(cv){canvas=cv;ctx=cv.getContext('2d');W.resize();window.addEventListener('resize',W.resize);draw();};
  W.resize=function(){if(!canvas)return;var r=canvas.getBoundingClientRect();width=Math.max(1,r.width||innerWidth);height=Math.max(1,r.height||innerHeight);var d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);ctx.setTransform(d,0,0,d,0,0);};
  W.getZoom=function(){return zoom;};W.setZoom=function(v){zoom=Math.max(.55,Math.min(2.4,v));};
  W.groundPoint=function(cx,cy){if(!canvas)return null;var r=canvas.getBoundingClientRect(),px=(cx-r.left-width/2)/zoom+sx(target.x,target.z),py=(cy-r.top-height/2)/zoom+sy(target.x,target.z);var a=px/(tileW/2),b=py/(tileH/2);return {x:(a+b)/2,z:(b-a)/2};};
  W.tileFromClient=function(cx,cy){var p=W.groundPoint(cx,cy);if(!p)return null;var x=Math.round(p.x),z=Math.round(p.z);return Grid.inBounds(x,z)?{x:x,z:z}:null;};
  W.panBy=function(dx,dz){target.x=Math.max(C.MIN,Math.min(C.MAX,target.x+dx));target.z=Math.max(C.MIN,Math.min(C.MAX,target.z+dz));};
  W.setCursor=function(x,z){cursor=x===null?null:{x:x,z:z};};
  W.refreshAll=function(){dirty=true;};W.updateTile=function(){dirty=true;};W.tickVisuals=function(){dirty=true;};W.render=function(){};
  W.onGameEvent=function(type,p){if(type==='tile'&&p)W.updateTile(p.x,p.z);else W.refreshAll();};
})();
