'use strict';
// The photo viewer tones down the single studio backdrop color, leaving the
// source image untouched. The border supplies each photo's backdrop hue.
const photoView=(()=>{
  const image=document.getElementById('image'), frame=document.getElementById('photo');
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return {show(){}};
  canvas.className='puzzle-canvas';
  canvas.setAttribute('aria-hidden','true');
  frame.insertBefore(canvas,image.nextSibling);
  let ready=false, focus=[50,50], zoom=1, complete=false, previous='';
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const ease=(a,b,n)=>{const u=clamp((n-a)/(b-a),0,1);return u*u*(3-2*u);};
  function hsl(r,g,b){
    const high=Math.max(r,g,b), low=Math.min(r,g,b), delta=high-low;
    if(!delta)return [0,0];
    const sector=high===r?(g-b)/delta:high===g?2+(b-r)/delta:4+(r-g)/delta;
    return [(sector*60+360)%360,delta/Math.max(1,high)];
  }
  const distance=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
  // A few props share their backdrop's hue. These native canvas paths
  // protect their natural color without changing the source files.
  const protectedShapes={
    '04.webp':[[51,3],[74,8],[91,23],[98,49],[96,74],[81,92],[68,99],[30,99],[13,88],[4,73],[2,50],[8,28],[22,13],[37,5]],
    '17.webp':[[6,53],[13,39],[25,24],[41,14],[57,8],[71,10],[83,16],[93,24],[99,36],[99,48],[94,55],[81,66],[66,73],[48,79],[32,87],[23,96],[13,98],[7,93],[3,80],[4,67]],
    '29.webp':[[5,52],[14,38],[31,31],[37,20],[50,11],[61,6],[73,6],[84,11],[95,25],[99,38],[98,63],[92,73],[75,82],[66,91],[49,97],[22,98],[8,89],[2,75]],
    'hard-13.webp':[[4,72],[8,64],[18,56],[43,38],[69,23],[80,15],[87,20],[96,30],[98,39],[94,46],[86,51],[65,62],[45,74],[29,84],[23,89],[17,89],[12,86],[7,81]],
    'hard-24.webp':[[37,8],[45,3],[65,3],[69,10],[69,89],[64,96],[43,96],[37,90]]
  };
  function paint(){
    if(!image.naturalWidth || !image.naturalHeight)return;
    const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight;
    ctx.drawImage(image,0,0);
    try{
      const data=ctx.getImageData(0,0,w,h), p=data.data, bins=new Uint32Array(360);
      function sample(i){const [h,s]=hsl(p[i],p[i+1],p[i+2]);if(s>.23)bins[Math.round(h)%360]+=Math.round(10*s);}
      for(let x=0;x<w;x++){for(const y of [2,5,h-3,h-6])sample((y*w+x)*4);}
      for(let y=0;y<h;y++){for(const x of [2,5,w-3,w-6])sample((y*w+x)*4);}
      let hue=0,best=0;
      for(let b=0;b<360;b++){
        let n=0;for(let j=-13;j<=13;j++)n+=bins[(b+j+360)%360]*(14-Math.abs(j));
        if(n>best){best=n;hue=b;}
      }
      const filename=previous.split('/').pop(), shape=protectedShapes[filename];
      const mask=shape&&new Path2D();
      if(mask){shape.forEach(([x,y],i)=>mask[i?'lineTo':'moveTo'](x*w/100,y*h/100));mask.closePath();}
      if(best)for(let i=0;i<p.length;i+=4){
        const r=p[i],g=p[i+1],b=p[i+2], [hh,s]=hsl(r,g,b);
        const strength=(1-ease(14,filename==='06.webp'?46:32,distance(hh,hue)))*ease(.16,.42,s)*ease(22,86,Math.max(r,g,b))*(mask&&ctx.isPointInPath(mask,(i/4)%w,Math.floor(i/4/w)) ? .04 : 1);
        if(!strength)continue;
        // Soft gray, retaining the stage's shadows and the object's edge.
        const grey=143+(.2126*r+.7152*g+.0722*b-125)*.30;
        p[i]=r+(grey+1-r)*strength;p[i+1]=g+(grey-g)*strength;p[i+2]=b+(grey+3-b)*strength;
      }
      ctx.putImageData(data,0,0);
    }catch{ /* Same-origin images normally allow color correction. */ }
    ready=true;layout();frame.setAttribute('data-photo-ready','');
  }
  function layout(){
    if(!ready)return;
    const w=frame.clientWidth,h=frame.clientHeight;
    if(!w||!h)return;
    const fit=Math.min(w/canvas.width,h/canvas.height);
    const cover=Math.max(w/canvas.width,h/canvas.height);
    // At strong magnifications, use real cover zoom. Close to 1x, use the
    // full-photo fit so a wrong guess exposes the silhouette on mobile too.
    const blend=ease(1,2.1,zoom), base=fit+(cover-fit)*blend;
    const scale=complete?fit:base*zoom;
    const rw=canvas.width*scale,rh=canvas.height*scale;
    const x=rw>w?clamp(w/2-rw*focus[0]/100,w-rw,0):(w-rw)/2;
    const y=rh>h?clamp(h/2-rh*focus[1]/100,h-rh,0):(h-rh)/2;
    canvas.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  }
  image.addEventListener('load',paint);
  image.addEventListener('error',()=>{ready=false;frame.removeAttribute('data-photo-ready');});
  if(typeof ResizeObserver==='function')new ResizeObserver(layout).observe(frame);
  else window.addEventListener('resize',layout);
  return {show(source,point,amount,done){
    focus=point;zoom=amount;complete=done;
    if(source!==previous){
      previous=source;ready=false;frame.removeAttribute('data-photo-ready');
      if(image.complete&&image.naturalWidth)paint();
    }else layout();
  }};
})();
