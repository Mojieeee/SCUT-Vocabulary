// 导航在 macOS 上由 AppKit 绘制，其他系统使用相同布局与动作。
;(()=>{
  const nav=$('#nav'),tools=$('#tools'),root=document.documentElement;
  const tabs=['practice','wrong','star','history'];
  const native=window.webkit?.messageHandlers?.glass;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const solid=matchMedia('(prefers-reduced-transparency: reduce)');
  const wide=matchMedia('(min-width: 950px)');
  const frame=el=>{
    const {left,top,width,height}=el.getBoundingClientRect();
    return [left,top,width,height].map(v=>Math.round(v*2)/2);
  };
  let job=0, last='', tab=0;
  function refresh(){
    job=0;
    const next=tabs.indexOf(view);
    const changed=next!==tab;
    tab=next;
    root.classList.toggle("scrolled",window.scrollY>6);
    const visible=!!native&&wide.matches&&!document.body.classList.contains('focused')&&!$('dialog[open]');
    if(native){
      const layout={visible,dark:isDark(),tab,nav:frame(nav),tools:frame(tools),viewport:[innerWidth,innerHeight]};
      const signature=JSON.stringify(layout);
      if(signature!==last){
        try{
          native.postMessage(layout);
          root.classList.toggle('system-glass',visible);
          last=signature;
        }catch{root.classList.remove('system-glass');}
      }
    }
    if(!visible&&changed&&!reduced.matches&&nav.animate){
      const lens=nav.querySelector('.lens');
      lens.animate([{scale:'1 1'},{scale:'1.16 .94',offset:.32},{scale:'.96 1.045',offset:.73},{scale:'1 1'}],{duration:415,easing:'ease-out'});
    }
    if(!visible&&!solid.matches)renderRefraction();
  }
  function layout(){
    if(job)return;
    // WebKit 可能在窗口被遮挡时暂停动画帧，原生控件仍需立即接收页面状态。
    if(native){job=1;queueMicrotask(refresh);}
    else job=requestAnimationFrame(refresh);
  }
  window.layoutGlass=layout;
  window.glassAction=action=>{
    if($('dialog[open]')||document.body.classList.contains('focused'))return;
    if(tabs.includes(action))changePage('nav',action);
    else if(action==='theme'||action==='settings')changePage(action);
  };
  // 弹窗位于网页顶层，显示期间隐藏原生控件，避免原生按钮盖在弹窗上。
  const watch=new MutationObserver(layout);
  watch.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});
  watch.observe(modal,{attributes:true,attributeFilter:['open']});
  if(typeof ResizeObserver!=='undefined'){
    const measure=new ResizeObserver(layout);
    measure.observe(nav);measure.observe(tools);measure.observe(document.body);
  }
  window.addEventListener('resize',layout);
  window.addEventListener('pageshow',layout);
  document.addEventListener('visibilitychange',layout);
  window.addEventListener('scroll',layout,{passive:true});
  solid.addEventListener('change',layout);
  // 通过圆角矩形的有向距离构造折射贴图。只处理外围薄层，文字和图标在滤镜上方。
  // SVG 背景滤镜在 WebKit 上尚不通用，那里改用系统模糊和边缘高光。
  const useDisplacement=typeof window.chrome!=='undefined'&&CSS.supports('backdrop-filter','url(#rim)')&&typeof SVGFEImageElement!=='undefined';
  const filters=new Map();
  function makeRim(w,h){
    const map=document.createElement('canvas');
    map.width=w;map.height=h;
    const ctx=map.getContext('2d'),pixels=ctx.createImageData(w,h),d=pixels.data;
    const r=h/2, half=w/2, bevel=Math.min(11,r*.49);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const sx=x+.5-half,sy=y+.5-r;
      const dx=Math.sign(sx)*Math.max(0,Math.abs(sx)-(half-r));
      const distance=Math.hypot(dx,sy),depth=r-distance;
      const falloff=Math.max(0,1-Math.max(0,depth)/bevel);
      const bend=depth<0||distance<.01?0:falloff*falloff*121/distance;
      const i=(y*w+x)*4;
      d[i]=128-dx*bend;d[i+1]=128-sy*bend;d[i+2]=128;d[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    return map.toDataURL();
  }
  function renderRefraction(){
    if(!useDisplacement)return;
    for(const el of [nav,tools]){
      const w=el.offsetWidth,h=el.offsetHeight;
      if(!w||!h||w<h)continue;
      const key=w+'x'+h;
      if(filters.get(el)===key)continue;
      filters.set(el,key);
      const id='rim-'+el.id;
      let defs=document.getElementById('svg-'+id);
      if(!defs){
        defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
        defs.id='svg-'+id;defs.setAttribute('width','0');defs.setAttribute('height','0');
        defs.setAttribute('aria-hidden','true');defs.style.position='absolute';defs.style.pointerEvents='none';
        document.body.prepend(defs);
      }
      defs.innerHTML=`<defs><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${makeRim(w,h)}" width="${w}" height="${h}" preserveAspectRatio="none" result="rim"/><feDisplacementMap in="SourceGraphic" in2="rim" scale="24" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
      el.style.setProperty('--bend','url(#'+id+')');
    }
  }
  // 反光跟随指针，只在位置变化后更新，静止时不循环重绘。
  let pointerFrame=0,target=null,px=0,py=0;
  document.addEventListener('pointermove',e=>{
    if(reduced.matches||solid.matches||e.pointerType==='touch')return;
    const el=e.target.closest('#nav,#tools,.change,.btn:not(:disabled),.mobile-grid,.sheet-head');
    if(!el)return;
    target=el;px=e.clientX;py=e.clientY;
    if(!pointerFrame)pointerFrame=requestAnimationFrame(()=>{
      pointerFrame=0;
      if(!target?.isConnected)return;
      const r=target.getBoundingClientRect();
      target.style.setProperty('--px',Math.round(px-r.left)+'px');
      target.style.setProperty('--py',Math.round(py-r.top)+'px');
    });
  },{passive:true});
  // 弹层从实际触发点舒展。连续修改同一弹层的设置时不重新播放。
  let touch=null;
  document.addEventListener('pointerdown',e=>{
    const trigger=e.target.closest('button');
    touch=trigger?frame(trigger):null;
  },true);
  const watchModal=new MutationObserver(()=>{
    if(!modal.open||reduced.matches||!modal.animate)return;
    const box=modal.getBoundingClientRect();
    const mobile=innerWidth<=680&&!modal.classList.contains('small');
    const origin=touch?[touch[0]+touch[2]/2,touch[1]+touch[3]/2]:[innerWidth/2,innerHeight/2];
    const delta=(v,sz)=>Math.max(-sz,Math.min(sz,v*.18));
    const dx=mobile?0:delta(origin[0]-box.left-box.width/2,68);
    const dy=mobile?56:delta(origin[1]-box.top-box.height/2,60);
    modal.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(.91)',opacity:.18},{transform:'translate(0,0) scale(1.008)',opacity:1,offset:.78},{transform:'none',opacity:1}],{duration:315,easing:'cubic-bezier(.22,.83,.26,1)'});
  });
  watchModal.observe(modal,{attributes:true,attributeFilter:['open']});
  refresh();
})();
