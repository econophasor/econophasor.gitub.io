(() => {
  'use strict';
  const {assets,events,simulate,fmt,moveText,difference,signed,interference,sessions,defaults}=window.Econo;
  const $=id=>document.getElementById(id);
  const all=q=>[...document.querySelectorAll(q)];
  const svg=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const pad=day=>String(day).padStart(3,'0');
  const ink=(el,v)=>{el.classList.toggle('up',v>0);el.classList.toggle('down',v<0)};
  const pressed=(el,flag)=>el.setAttribute('aria-pressed',String(flag));
  const pct=n=>Math.round(n*100)+'%';
  const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const coverDial=window.createCoverDial({
    labels:months,ticks:sessions,major:7,steps:sessions,first:1,offset:0,
    seek:n=>{
      // A subsequent press of Play should resume at the chosen session.
      tracking=true;document.querySelector('.intro').classList.add('tracking');
      seek(n);playLabels();
    },
    format:pad,describe:n=>months[Math.floor((n-1)/21)]+', session '+pad(n),
    play:()=>togglePlay(false)
  });
  const symbols=['bars','lines','gold','oil','bitcoin','dollar','bank','signal','world'];
  const icons=['bank','fiscal','oil','trade','world','easing'];
  const ticker=[0,2,3,4,6];
  const strengths=defaults.slice(),remember=defaults.slice();
  let rows=simulate(strengths),without,day=96,selected=3,other=0,eventIndex=2,compare=3;
  let mode='paths',playing=false,tracking=false,frame,clock=0,linkURL=null;
  const shape=(values,project,width=1008)=>values.map((v,k)=>(k?'L':'M')+
    (k*width/(values.length-1)).toFixed(2)+' '+project(v).toFixed(2)).join('');
  function scale(values,pad=8){
    const lo=Math.min(...values),hi=Math.max(...values);
    const span=hi-lo||1;
    return v=>100-pad-(100-2*pad)*(v-lo)/span;
  }
  function path(tags,points,fill){
    return '<path '+tags+' d="'+points+(fill?'L1008 100H0Z':'')+'"/>';
  }
  function area(id,color){
    return '<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1">'+
      '<stop stop-color="'+color+'" stop-opacity=".27"/><stop offset="1" stop-color="'+color+'" stop-opacity=".01"/></linearGradient></defs>';
  }
  const monthLabels=months.map(m=>'<span>'+m+'</span>').join('');
  $('months').innerHTML=$('ticks').innerHTML=monthLabels;
  const options=assets.map(a=>'<option value="'+a.i+'">'+a.name+'</option>').join('');
  for(const id of ['compareAsset','first','second'])$(id).innerHTML=options;
  $('ticker').innerHTML=ticker.map(i=>'<button data-i="'+i+'" class="quote" style="--c:'+assets[i].color+'"><span>'+
    svg(symbols[i])+assets[i].name+'</span><b></b><small></small><svg class="spark" viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true"></svg></button>').join('');
  const quotes=all('.quote');
  // Keep a caption readable between events, even at the fastest playback rate.
  let cueIndex=2;
  function updateCue(){
    const prior=events.map((e,k)=>e.day<=day&&(strengths[k]||e.day===day) ? k : -1);
    const next=events.findIndex((e,k)=>e.day>day&&strengths[k]);
    const last=Math.max(...prior);
    cueIndex=last>=0?last:next;
    const event=events[cueIndex];
    const active=event&&strengths[cueIndex];
    $('timing').textContent=!event?'Simulation':(day<event.day?'Next scenario · ':day>event.day?'Last scenario · ':'Scenario · ')+pad(event.day);
    $('scenarioCue').textContent=!event?'All events are off. Only background fluctuations remain.':
      !active?event.title+' is off.':day<event.day?event.title+' · '+event.group:event.caption;
    $('testEvent').firstChild.textContent=event?'Test this event ':'Scenario lab ';
    jumps.forEach((btn,k)=>{
      pressed(btn,day===events[k].day);
      btn.classList.toggle('recent',k===last&&day>events[k].day&&day<events[k].day+13);
    });
    if(!tracking)return;
    $('heroTag').textContent='Simulated '+months[Math.floor((day-1)/21)]+'  ·  Session '+pad(day)+' / 252';
    $('liveText').textContent=!event?'All six events are off. See how the markets move with only the background fluctuations.':
      !active?event.title+' is off. Explore the scenario lab to change the strength of each event.':
      day<event.day?'Seven indexes start at 100. The first event is set for session '+pad(event.day)+'.':
      'Session '+pad(event.day)+' · '+event.caption;
  }
  $('testEvent').onclick=()=>{
    if(document.body.classList.contains('full'))expand(false);
    pause();
    if(cueIndex>=0)chooseEvent(cueIndex);
  };
  function snapshot(row){
    $('snapshot').textContent='·  Session '+pad(day);
    quotes.forEach((q,k)=>{
      const i=ticker[k],v=row.moves[i];
      q.querySelector('b').textContent=fmt(i,row.values[i]);
      const change=q.querySelector('small');
      change.textContent=moveText(i,v);
      ink(change,v);
      const vs=rows.slice(Math.max(0,day-29),day+1).map(r=>r.values[i]),points=shape(vs,scale(vs,10),120);
      const color=v>=0?'#62dfc0':'#ff8c88';
      q.querySelector('.spark').innerHTML=area('s'+i,color)+'<path d="'+points+'L120 100H0Z" fill="url(#s'+i+')"/>'+
        path('stroke="'+color+'"',points);
    });
  }
  quotes.forEach(q=>q.onclick=()=>{
    pause();selected=+q.dataset.i;setMode('paths');$('atlas').scrollIntoView();
  });
  // Every lane uses the full simulated year's own range, including session 0.
  $('rows').innerHTML=assets.map(a=>'<div class="market" style="--c:'+a.color+'">'+
    '<button class="asset"><i class="dot"></i>'+a.name+'</button><div class="plot" aria-hidden="true">'+
    '<svg viewBox="0 0 1008 100" preserveAspectRatio="none"></svg></div><span class="level"></span><span class="move"></span></div>').join('');
  const lanes=all('.market').map((el,i)=>{
    const btn=el.querySelector('button'),plot=el.querySelector('.plot');
    btn.onclick=()=>{selected=i;render()};
    function scrub(e){
      const {left,width}=plot.getBoundingClientRect();
      selected=i;seek(Math.round((e.clientX-left)/width*sessions));
    }
    plot.onpointerdown=e=>{
      if(e.button!==0)return;
      plot.setPointerCapture(e.pointerId);scrub(e);
    };
    plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))scrub(e)};
    return {el,btn,plot,level:el.querySelector('.level'),move:el.querySelector('.move')};
  });
  function chartPaths(){
    const marks=events.map((e,j)=>strengths[j]?'<path d="M'+e.day*4+' 0V100" stroke="#f3c581" opacity=".33" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>':'').join('');
    lanes.forEach((lane,i)=>{
      const levels=rows.map(r=>r.values[i]);
      lane.y=scale(levels,12);
      const points=shape(levels,lane.y);
      lane.plot.firstElementChild.innerHTML=area('lane'+i,assets[i].color)+marks+
        path('fill="url(#lane'+i+')"',points,true)+path('class="wire"',points);
    });
  }
  function showLanes(row){
    $('rows').style.setProperty('--day',day/sessions*100+'%');
    lanes.forEach(({el,btn,plot,level,move,y},i)=>{
      el.classList.toggle('active',i===selected);
      pressed(btn,i===selected);
      level.textContent=fmt(i,row.values[i]);
      move.textContent=moveText(i,row.moves[i]);
      ink(move,row.moves[i]);
      plot.style.setProperty('--point',y(row.values[i])+'%');
    });
  }
  // Polar geometry uses the same angles and lengths as the CSV and PDF.
  const circlePoint=(r,t)=>[250+r*Math.cos(t),250-r*Math.sin(t)];
  const rings=[50,100,150,200].map(r=>'<circle cx="250" cy="250" r="'+r+'" stroke="#364761"/>').join('');
  const spokes=Array.from({length:12},(_,k)=>{
    const angle=k*Math.PI/6;
    const [x,y]=circlePoint(200,angle),[tx,ty]=circlePoint(k===6?232:224,angle);
    const value=k===6?'±180':k>6?'−'+(12-k)*30:k*30;
    return '<path d="M250 250L'+x+' '+y+'" stroke="#2c3e57"/><text x="'+tx+'" y="'+ty+'">'+value+'°</text>';
  }).join('');
  const degrees=a=>signed(a*180/Math.PI,1)+'°';
  $('phaseList').innerHTML='<div class="phase-row head"><span>Market</span><span>Angle</span><span>Length</span></div>'+
    assets.map(a=>'<button class="phase-row" style="--c:'+a.color+'"><i class="dot"></i><span>'+a.name+'</span><span></span><span></span></button>').join('');
  const phaseButtons=all('button.phase-row');
  phaseButtons.forEach((btn,i)=>btn.onclick=()=>{selected=i;render()});
  $('polar').onclick=e=>{
    const arrow=e.target.closest('[data-vector]');
    if(arrow){selected=+arrow.dataset.vector;render()}
  };
  function wheel(row){
    const order=assets.slice().sort((a,b)=>a.i===selected?1:b.i===selected?-1:row.amps[b.i]-row.amps[a.i]);
    const arrows=order.map(({i,name,color})=>{
      const a=row.angles[i],r=row.amps[i]*200;
      const [x,y]=circlePoint(r,a),angle=-a*180/Math.PI;
      const focus=i===selected;
      const head=r>13?'<path d="M0 0L-13 -5L-10 0L-13 5Z" fill="'+color+'"/>':'<circle r="3" fill="'+color+'"/>';
      return '<g data-vector="'+i+'" class="vector" opacity="'+(focus?1:.83)+'"><title>'+name+' '+degrees(a)+'</title>'+
        '<path d="M250 250L'+x+' '+y+'" stroke="'+color+'" stroke-width="'+(focus?4:2.5)+'"/>'+
        '<g transform="translate('+x+' '+y+') rotate('+angle+')">'+head+
        (focus?'<circle r="10" stroke="'+color+'" stroke-width="1.6"/>':'')+'</g></g>';
    }).join('');
    $('polar').innerHTML=rings+spokes+arrows+'<circle cx="250" cy="250" r="3" fill="white"/>'+
      '<text x="250" y="492" class="alignment">Alignment   '+row.alignment.toFixed(3)+'</text>';
    phaseButtons.forEach((b,i)=>{
      pressed(b,i===selected);
      b.children[2].textContent=degrees(row.angles[i]);b.children[3].textContent=row.amps[i].toFixed(3);
    });
  }
  const matrix=[];
  $('heat').innerHTML='<span></span>'+assets.map(a=>'<span>'+a.short+'</span>').join('')+assets.map(a=>
    '<span>'+a.short+'</span>'+assets.map(b=>'<button data-i="'+a.i+'" data-j="'+b.i+'"></button>').join('')).join('');
  all('#heat button').forEach(btn=>{
    const i=+btn.dataset.i,j=+btn.dataset.j;
    btn.onclick=()=>{selected=i;other=j;render()};
    matrix.push({btn,i,j});
  });
  $('first').onchange=e=>{selected=+e.target.value;render()};
  $('second').onchange=e=>{other=+e.target.value;render()};
  let stat='rolling';
  const {calibration,correlation,dailySD}=window.Econo;
  const metricButtons=all('[data-stat]');
  const measures={
    rolling:'Simulated correlation',
    history:'Historical correlation · Calibration',
    holdout:'Historical correlation · Separate sample',
    phasor:'One-session phasor score'
  };
  const asScore=v=>v===null?'—':signed(v,3);
  function heatValue(i,j,row){
    if(stat==='history')return calibration.correlation[i][j];
    if(stat==='holdout')return window.EconoComparison.correlation[i][j];
    if(stat==='phasor')return interference(row,i,j);
    return correlation(rows,day,i,j);
  }
  function drawTrail(benchmark,recent){
    const results=[];
    for(let t=60;t<=sessions;t++)results.push(correlation(rows,t,selected,other));
    const y=r=>47-42*r;
    const x=k=>k*500/(sessions-60);
    let line='',past='';
    results.forEach((r,k)=>{
      if(r!==null)line+=(k>0&&results[k-1]!==null?'L':'M')+x(k).toFixed(2)+' '+y(r).toFixed(2);
      if(k===day-60)past=line;
    });
    const cursor=x(day-60);
    $('trail').innerHTML='<path d="M0 47H500" stroke="#3c526e"/>'+
      path('class="line" stroke="#a4c6ff" stroke-dasharray="4 5"','M0 '+y(benchmark)+'H500')+
      (line?path('class="line" stroke="#f8ca80" opacity=".43"',line):'')+
      (past?path('class="line" stroke="#f8ca80"',past):'')+
      (recent===null?'':'<path d="M'+cursor+' 2V92" stroke="#ffd88266"/><circle cx="'+cursor+'" cy="'+y(recent)+'" r="4" fill="#ffd58d"/>');
  }
  metricButtons.forEach(btn=>btn.onclick=()=>{
    stat=btn.dataset.stat;
    render();
  });
  $('toWindow').onclick=()=>seek(60);
  function interactions(row){
    $('first').value=selected;$('second').value=other;
    metricButtons.forEach(btn=>pressed(btn,btn.dataset.stat===stat));
    $('measure').textContent=measures[stat];
    $('heat').setAttribute('aria-label',measures[stat]);
    matrix.forEach(({btn,i,j})=>{
      const v=heatValue(i,j,row),a=Math.abs(v),tint=v>=0?'249,201,119':'87,159,227';
      btn.title=assets[i].name+' × '+assets[j].name+'  '+(v===null?'Available from session 060':asScore(v));
      btn.setAttribute('aria-label',btn.title);pressed(btn,i===selected&&j===other);
      btn.style.backgroundColor=v===null?'#19283c':'rgba('+tint+','+(.05+.95*a)+')';
      btn.style.color=a>(v>=0 ? .46 : .72)?'#06101e':'#f1f5ff';
      btn.textContent=v===null?'—':signed(v,1);
    });
    const phasor=stat==='phasor',later=stat==='holdout',historical=stat==='history'||later;
    const reference=later?window.EconoComparison:calibration;
    const period=later?'2026 to Dec 24':'2021–2025';
    $('benchmarkLabel').textContent=period;
    const score=heatValue(selected,other,row);
    const recent=correlation(rows,day,selected,other);
    const benchmark=reference.correlation[selected][other];
    $('pairName').textContent=assets[selected].name+' × '+assets[other].name;
    $('score').textContent=asScore(score);
    $('scoreLabel').textContent=phasor?'Session '+pad(day):historical?period:'Last 60 sessions';
    $('score').style.color=score<0?'#81bbff':'var(--gold)';
    $('peerLabel').textContent=stat==='rolling'?'2021–2025':'60-session correlation';
    $('peer').textContent=asScore(stat==='rolling'?benchmark:recent);
    $('toWindow').hidden=day>=60||phasor;
    $('historyPlot').hidden=phasor||day<60;
    if(phasor){
      const describe=i=>assets[i].name+' '+moveText(i,row.moves[i])+' ('+degrees(row.angles[i])+')';
      const gap=Math.abs(row.angles[selected]-row.angles[other])*180/Math.PI;
      $('pairDetail').textContent=selected===other?describe(selected)+'. A market paired with itself gives its squared arrow length.':
        describe(selected)+' and '+describe(other)+'. The smaller angle between the arrows is '+Math.min(gap,360-gap).toFixed(1)+'°.';
      $('scoreGuide').textContent='The dot product measures the geometry of two arrows in one session. Large moves in opposite directions can both approach the left side of the wheel and produce a positive score.';
    }else{
      if(day>=60)drawTrail(benchmark,recent);
      $('pairDetail').textContent=day<60?'A rolling correlation needs 60 simulated changes. Only '+day+' '+(day===1?'is':'are')+' available so far.':
        selected===other?'A series with nonzero variation has correlation +1 with itself. Select a different second market to compare them.':
        'The rolling value uses sessions '+pad(day-59)+'–'+pad(day)+'. '+(later?'The separate sample covers 243 changes from January 2 to December 24, 2026. It was excluded from calibration.':'The historical value uses '+reference.n.toLocaleString('en-US')+' matched daily changes and stays fixed when you adjust events.');
      $('scoreGuide').textContent='Pearson correlation measures how daily changes vary together. Gold cells show a positive relationship and blue cells a negative one. Neither establishes cause.';
    }
  }
  function volatilityTable(){
    const unit=i=>i===6?' bp':i===7?' pts':'%';
    const value=(i,x)=>'<td>'+x.toFixed(2)+unit(i)+'</td>';
    $('volatility').innerHTML=assets.map(({i,name})=>'<tr><th scope="row">'+name+'</th>'+
        value(i,calibration.sd[i])+value(i,dailySD(rows,i))+'</tr>').join('');
  }
  $('lowCount').textContent=calibration.regimes[0].n;
  $('highCount').textContent=calibration.regimes[1].n;
  volatilityTable();

  // Scenario comparisons vary one event only. The background and the other
  // five settings are shared on both sides, including before the event.
  $('events').innerHTML=events.map((e,k)=>'<button class="event-thumb">'+svg(icons[k])+e.tag+'<small>'+pad(e.day)+'</small></button>').join('');
  $('eventList').innerHTML=events.map((e,k)=>'<button class="event">'+svg(icons[k])+'<span><strong>'+e.title+'</strong><small>Session '+pad(e.day)+'</small></span><b></b></button>').join('');
  const choices=all('.event'),jumps=all('.event-thumb');
  let compareY;
  function showExperiment(){
    const e=events[eventIndex],factor=strengths[eventIndex];
    $('eventGroup').textContent=e.group+'  ·  Session '+pad(e.day);
    $('eventTitle').textContent=e.title;
    $('story').innerHTML='<strong>'+e.caption+'</strong> '+e.story;
    $('strength').value=Math.round(100*factor);$('strength').style.setProperty('--pct',pct(factor/1.5));
    $('amount').textContent=pct(factor);$('strength').setAttribute('aria-valuetext',pct(factor));
    $('mute').textContent=factor?'Turn off':'Turn on';
    $('compareAsset').value=compare;
    choices.forEach((el,k)=>{
      el.querySelector('b').textContent=pct(strengths[k]);
      el.classList.toggle('off',!strengths[k]);pressed(el,k===eventIndex);
      jumps[k].classList.toggle('off',!strengths[k]);
      jumps[k].title=events[k].title+' · Session '+pad(events[k].day)+' · '+pct(strengths[k]);
    });
    without=simulate(strengths.map((v,k)=>k===eventIndex?0:v));
    drawComparison();
  }
  function drawComparison(){
    const a=rows.map(r=>r.values[compare]),b=without.map(r=>r.values[compare]);
    const lo=Math.min(...a,...b),hi=Math.max(...a,...b);
    compareY=scale(a.concat(b),5);
    const x=4*events[eventIndex].day;
    const marks=[0,.25,.5,.75,1].map(n=>lo+(hi-lo)*n);
    const guides=marks.map(v=>'<path d="M0 '+compareY(v)+'H1008" stroke="#293b53" vector-effect="non-scaling-stroke"/>').join('');
    const primary=shape(a,compareY);
    $('axes').innerHTML='<svg viewBox="0 0 1008 100" preserveAspectRatio="none">'+area('compareFill','#f7c879')+guides+
      '<path d="M'+x+' 0V100" stroke="#ffd696" opacity=".68" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'+
      path('fill="url(#compareFill)"',primary,true)+path('class="line" stroke="#f7c879"',primary)+
      path('class="line" stroke="#aecbff" stroke-dasharray="4 5"',shape(b,compareY))+'</svg>'+
      marks.map(v=>'<span class="y-label" style="top:'+compareY(v)+'%">'+fmt(compare,v)+'</span>').join('')+
      months.map((m,k)=>k%2?'':'<span class="x-label" style="left:'+((k+.5)*100/12)+'%">'+m+'</span>').join('');
  }
  function comparison(row){
    const level=row.values[compare],alt=without[day].values[compare],delta=difference(compare,level,alt);
    $('locator').style.left=day/sessions*100+'%';
    $('locator').firstElementChild.style.top=compareY(level)+'%';
    $('locator').lastElementChild.style.top=compareY(alt)+'%';
    $('when').textContent=pad(day);
    $('levelA').textContent=fmt(compare,level);$('levelB').textContent=fmt(compare,alt);
    $('delta').textContent=moveText(compare,delta);ink($('delta'),delta);
    const e=events[eventIndex];
    $('inspect').setAttribute('aria-valuetext','Session '+day+', '+assets[compare].name+' '+fmt(compare,level)+', without event '+fmt(compare,alt));
    $('howDiff').textContent=!strengths[eventIndex]?'This event is off, so the two paths coincide. Turn it on to see its assumed effect.':
      day<e.day?'Both paths are identical before session '+pad(e.day)+'. Jump to the event to see them diverge.':
      'The gap compares levels at session '+pad(day)+'. The one-session change was '+moveText(compare,row.moves[compare])+' with these settings and '+moveText(compare,without[day].moves[compare])+' without the event.';
  }
  function chooseEvent(k){
    pause();eventIndex=k;
    const event=events[k];
    day=event.day;compare=selected=event.focus;other=selected===0?6:0;
    showExperiment();render();
  }
  choices.forEach((el,k)=>el.onclick=jumps[k].onclick=()=>chooseEvent(k));
  $('toEvent').onclick=()=>seek(events[eventIndex].day);
  $('compareAsset').onchange=e=>{compare=+e.target.value;drawComparison();comparison(rows[day])};
  function rebuild(){
    pause();rows=simulate(strengths);volatilityTable();
    chartPaths();showExperiment();render();
    const link=document.querySelector('.export');
    if(linkURL)URL.revokeObjectURL(linkURL);
    linkURL=strengths.every(v=>v===1)?null:
      URL.createObjectURL(new Blob([window.EconoCSV(rows,strengths)],{type:'text/csv;charset=utf-8'}));
    link.href=linkURL||'assets/EconoPhasor-synthetic-year.csv';
    link.download=linkURL?'EconoPhasor-custom-scenario.csv':'EconoPhasor-synthetic-year.csv';
  }
  $('strength').oninput=e=>{
    const v=+e.target.value/100;
    if(v)remember[eventIndex]=v;
    strengths[eventIndex]=v;rebuild();
  };
  $('mute').onclick=()=>{strengths[eventIndex]=strengths[eventIndex]?0:remember[eventIndex];rebuild()};
  $('none').onclick=()=>{strengths.fill(0);rebuild()};
  $('reset').onclick=()=>{strengths.fill(1);remember.fill(1);rebuild()};

  const hints={
    paths:'Select a market or drag across its path. Each row uses its own vertical scale.',
    phase:'Select an arrow or market to highlight it. Overlapping arrows share similar angles and lengths.',
    matrix:'Select a cell to compare markets. Switch between simulated and historical correlations or one-session phasors.'
  };
  const notes={paths:$('method'),phase:$('encoding'),matrix:$('scores')};
  function setMode(next){
    mode=next;
    all('[data-mode]').forEach(el=>{
      const on=el.dataset.mode===mode;pressed(el,on);$(el.dataset.mode+'View').hidden=!on;
    });
    $('hint').textContent=hints[mode];
    const note=notes[mode];
    $('methodBtn').href='#'+note.id;
    $('methodBtn').onclick=()=>{if(document.body.classList.contains('full'))expand(false);note.open=true};
    render();
  }
  all('[data-mode]').forEach(btn=>btn.onclick=()=>setMode(btn.dataset.mode));
  all('[data-help]').forEach(btn=>btn.onclick=()=>{
    setMode(btn.dataset.help);$('atlas').scrollIntoView();
  });
  function render(){
    coverDial(day);
    const row=rows[day],a=assets[selected];
    $('stamp').textContent='Session '+pad(day);
    $('scrub').value=$('inspect').value=day;
    $('scrub').style.setProperty('--pct',((day-1)*100/(sessions-1))+'%');
    updateCue();
    snapshot(row);
    if(mode==='paths')showLanes(row);
    if(mode==='phase')wheel(row);
    if(mode==='matrix')interactions(row);
    $('assetGroup').textContent=mode==='matrix'&&(stat==='history'||stat==='holdout')?'Simulated year':a.group;
    $('assetGroup').style.setProperty('--c',a.color);
    $('assetTitle').textContent=a.name;
    $('detail').textContent=a.description;
    const total=difference(selected,row.values[selected],rows[0].values[selected]);
    $('change').textContent=moveText(selected,total);
    ink($('change'),total);comparison(row);
  }
  function seek(n){
    pause();day=Math.min(sessions,Math.max(1,n));render();
  }
  $('scrub').oninput=$('inspect').oninput=e=>seek(+e.target.value);
  all('[data-step]').forEach(btn=>btn.onclick=()=>seek((day-1+Number(btn.dataset.step)+sessions)%sessions+1));
  function playLabels(){
    all('[data-play]').forEach(btn=>{
      const label=playing?'Pause year':tracking?'Resume':'Play year';
      btn.setAttribute('aria-label',label);
      btn.querySelector('use').setAttribute('href',playing?'#pause':'#play');
      const span=btn.querySelector('span');if(span)span.textContent=label;
    });
  }
  function pause(){
    if(!playing)return;
    playing=false;cancelAnimationFrame(frame);playLabels();lights(0);
  }
  function tick(time){
    if(!playing)return;
    const step=200/Number($('speed').value);
    if(time-clock>=step){
      const advance=Math.floor((time-clock)/step);
      clock+=step*advance;
      day=(day-1+advance)%sessions+1;render();
    }
    if(!reduced.matches&&scrollY<innerHeight)lights(time);
    frame=requestAnimationFrame(tick);
  }
  function togglePlay(fromCover){
    if(playing){pause();return}
    if(fromCover&&!tracking)day=1;
    tracking=true;playing=true;document.querySelector('.intro').classList.add('tracking');
    playLabels();render();clock=performance.now();frame=requestAnimationFrame(tick);
  }
  $('scrub').onkeydown=e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)togglePlay(false)}};
  all('[data-play]').forEach(btn=>btn.onclick=()=>togglePlay(!!btn.closest('.actions')));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function expand(on){
    document.body.classList.toggle('full',on);
    all('header,footer,#overview,#scenarios,#guide,.skip').forEach(el=>el.inert=on);
    const btn=$('expandBtn');pressed(btn,on);
    btn.title=on?'Exit expanded view':'Expand atlas';
    btn.setAttribute('aria-label',btn.title);btn.innerHTML=svg(on?'close':'expand');
    if(on)$('atlasBox').scrollTop=0;
    btn.focus({preventScroll:true});
  }
  $('expandBtn').onclick=()=>expand(!document.body.classList.contains('full'));
  function menu(on){
    $('toggle').setAttribute('aria-expanded',String(on));$('nav').classList.toggle('open',on);
    $('toggle').innerHTML=svg(on?'close':'menu');
  }
  $('toggle').onclick=()=>menu(!$('nav').classList.contains('open'));
  document.addEventListener('click',e=>{if(!e.composedPath().includes($('toggle'))&&$('nav').classList.contains('open'))menu(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(document.body.classList.contains('full'))expand(false);
      if($('nav').classList.contains('open')){menu(false);$('toggle').focus()}
    }
  });
  const nav=all('nav a');
  function highlight(){
    const active=nav.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<innerHeight*.32).pop()||nav[0];
    nav.forEach(a=>{
      if(a===active)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',highlight,{passive:true});

  // Decorative trading traces and lights. The actual charts use only model.js.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function surface(id){
    const c=$(id),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2);
    if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){
      c.width=Math.round(w*d);c.height=Math.round(h*d);
    }
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return {g,w,h};
  }
  function lights(t){
    const {g,w,h}=surface('lights');
    if(!t)return;
    g.globalCompositeOperation='lighter';
    [[.263,.418],[.524,.398],[.716,.274],[.374,.464],[.348,.596],[.46,.415]].forEach(([x,y],i)=>{
      const f=(1+Math.sin(.003*t+i*4.4))/2;
      const r=w*(.017+.016*f),glow=g.createRadialGradient(x*w,y*h,0,x*w,y*h,r);
      glow.addColorStop(0,'rgba(255,226,134,'+f*.94+')');glow.addColorStop(.23,'rgba(255,175,64,'+f*.4+')');
      glow.addColorStop(1,'rgba(220,146,54,0)');
      g.fillStyle=glow;g.fillRect(w*x-r,h*y-r,2*r,2*r);
    });
  }
  function backdrop(){
    const {g,w,h}=surface('field');
    let seed=173;
    const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    const compact=w<=730;
    const start=compact?0:w*(w<=950 ? .435 : .37);
    for(let i=0;i<w*h/2200;i++){
      const x=rnd()*w,y=rnd()*h;
      g.fillStyle='rgba(155,197,251,'+rnd()*(x<start?.24:.64)+')';
      g.beginPath();g.arc(x,y,rnd()*.94,0,2*Math.PI);g.fill();
    }
    const H=compact?w*.65:h,origin=compact?h-H:0;
    for(let k=0;k<3;k++){
      const grad=g.createLinearGradient(start,0,w,0);
      const color=['91,166,247','242,181,90','86,136,216'][k];
      for(const [x,alpha] of [[0,0],[.17,.34],[.4,.15],[.7,.05],[.96,.5],[1,.42]]){
        grad.addColorStop(x,'rgba('+color+','+alpha+')');
      }
      g.strokeStyle=grad;g.lineWidth=k===1?1.25:1;
      let noise=0;
      const points=[];
      for(let x=start;x<w+5;x+=4){
        const f=(x-start)/(w-start),v=origin+H*(.82-.41*f+.135*(k-1)+.052*Math.sin(f*22+3*k)+.023*Math.cos(f*73+2*k));
        noise=.90*noise+H*.045*(rnd()-.5);
        const y=v+noise;points.push([x,y]);
        if(k===0&&points.length%3===1){
          g.save();g.globalAlpha=.42;g.fillStyle=grad;
          g.fillRect(x-2,y-15,4,10+25*rnd());g.fillRect(x,y-26,1,56);g.restore();
        }
      }
      g.beginPath();points.forEach(([x,y])=>g.lineTo(x,y));g.stroke();
    }
    lights(0);highlight();
  }
  new ResizeObserver(backdrop).observe($('field'));
  chartPaths();showExperiment();setMode('paths');backdrop();
})();
