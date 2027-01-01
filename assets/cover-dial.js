'use strict';
// The same dial is bundled with both standalone sites. Its position comes from
// the page's existing timeline, so it never runs a separate clock.
window.createCoverDial=function({labels,ticks,major,steps,offset,first,seek,format,describe,play}){
  const root=document.getElementById('coverDial'),tau=2*Math.PI,r=252;
  const face=root.querySelector('svg'),readout=root.querySelector('#dialReadout');
  const wrap=(n,m)=>(n%m+m)%m;
  const point=(turn,d)=>[300+d*Math.sin(tau*turn),300-d*Math.cos(tau*turn)];
  const xy=pos=>pos.map(v=>v.toFixed(3)).join(' ');
  let art='<circle cx="300" cy="300" r="252" stroke="var(--rim)"/>'+
    '<circle cx="300" cy="300" r="228" stroke="var(--accent-ring)" stroke-opacity=".24" stroke-dasharray="1 5"/>';
  for(let n=0;n<ticks;n++){
    const mark=n%(ticks/labels.length)===0,big=n%major===0;
    const start=point(n/ticks,mark?232:big?236:243);
    art+='<path d="M'+xy(start)+'L'+xy(point(n/ticks,248))+'" stroke="var(--tick)" stroke-width="'+
      (mark?1.65:big?1.45:1)+'" opacity="'+(mark ? 1 : big ? .78 : .49)+'"/>';
  }
  labels.forEach((text,i)=>{
    const [x,y]=point(i/labels.length,280);
    art+='<text x="'+x+'" y="'+y+'" data-dial-mark>'+text+'</text>';
  });
  art+='<circle id="dialArc" cx="300" cy="300" r="252" transform="rotate(-90 300 300)" stroke="var(--accent-ring)" stroke-width="2.4"/>'+
    '<g id="dialMarker" fill="var(--accent-ring)"><circle r="17" opacity=".15"/><circle r="10" opacity=".26"/>'+
    '<circle r="6" fill="var(--tip)" stroke="var(--accent-ring)" stroke-width="1.6"/></g>'+
    '<circle class="dial-hit" cx="300" cy="300" r="261" stroke="transparent" stroke-width="76"/>';
  face.innerHTML=art;
  const marker=root.querySelector('#dialMarker'),arc=root.querySelector('#dialArc');
  const hit=root.querySelector('.dial-hit'),marks=root.querySelectorAll('[data-dial-mark]');
  root.setAttribute('aria-valuemin',first);
  root.setAttribute('aria-valuemax',first+steps-1);
  let value=first,pointer=null;
  function update(n){
    // A scrubber can also land at the end of a complete turn (24:00).
    value=first+wrap(Math.floor(n)-first,steps);
    const turn=wrap(value-first+offset,steps)/steps;
    marker.setAttribute('transform','translate('+xy(point(turn,r))+')');
    arc.setAttribute('stroke-dasharray',(tau*r*turn)+' '+(tau*r));
    const [x,y]=point(turn,286);
    readout.style.left=x/6+'%';readout.style.top=y/6+'%';
    readout.style.marginLeft=1.55*Math.sin(turn*tau)+'%';
    readout.textContent=format(value);
    root.setAttribute('aria-valuenow',value);
    root.setAttribute('aria-valuetext',describe(value));
    // Make space for the current reading as it travels past a printed label.
    marks.forEach((el,i)=>{
      const gap=Math.abs(wrap(turn-i/marks.length+.5,1)-.5)*marks.length;
      el.style.opacity=Math.max(0,Math.min(1,(gap-.355)/.145));
    });
  }
  function move(e){
    const box=root.getBoundingClientRect();
    const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
    if(Math.hypot(x,y)<box.width*.16)return;
    const angle=Math.atan2(x,-y)/tau;
    const target=first+wrap(Math.round(angle*steps)-offset,steps);
    if(target!==value||e.type==='pointerdown')seek(target);
  }
  hit.onpointerdown=e=>{
    if(e.button!==0||pointer!==null)return;
    pointer=e.pointerId;hit.setPointerCapture(pointer);move(e);
  };
  hit.onpointermove=e=>{if(e.pointerId===pointer)move(e)};
  hit.onlostpointercapture=()=>{pointer=null};
  root.onkeydown=e=>{
    const change={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,
      PageUp:steps/labels.length,PageDown:-steps/labels.length}[e.key];
    if(change===undefined&&!['Home','End',' '].includes(e.key))return;
    e.preventDefault();
    if(e.key===' '){if(!e.repeat)play();return}
    seek(e.key==='Home'?first:e.key==='End'?first+steps-1:first+wrap(value-first+change,steps));
  };
  return update;
};
