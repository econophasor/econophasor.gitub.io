// Synthetic educational year. Historical summary statistics are compiled offline.
// Every path uses the same synthetic background when scenarios change.
(() => {
  'use strict';
  const assets=[
    ['S&P 500','S&P','index','#75d2ff','U.S. equities','A large-cap U.S. stock price index. The simulation draws its moves jointly with the other eight markets. Larger swings are more common after an elevated VIX close.'],
    ['Nasdaq-100','NDX','index','#acafff','U.S. equities','A second U.S. equity benchmark. This illustration gives it a stronger response to interest-rate surprises than the S&P 500.'],
    ['Gold','Gold','index','#ffd17a','Precious metal','Gold is represented by the net asset value of the iShares Gold Trust (IAU). Its relationship with the dollar and equities can change. It need not rise when stocks fall.'],
    ['WTI crude','WTI','index','#ff9e72','Energy','West Texas Intermediate represents U.S. crude oil. A shortage of supply and a drop in global demand pull this synthetic path in opposite directions.'],
    ['Bitcoin','BTC','index','#ffb44a','Digital asset','The reference samples Coinbase bitcoin in U.S. dollars on equity trading dates. A Friday-to-Monday move includes weekend trading, and the observation time differs from the stock close.'],
    ['U.S. dollar','USD','index','#5fdfbe','Currency basket','The reference is the Federal Reserve’s nominal broad U.S. dollar index. An increase represents a stronger dollar against a trade-weighted basket.'],
    ['10Y Treasury','10Y','yield','#f9a5c1','U.S. government debt','This is a 10-year yield, distinct from the policy rate set by the Fed. Changes are in basis points. A one-percentage-point rise equals 100 basis points.'],
    ['VIX','VIX','vol','#bd9dfa','Implied volatility','A synthetic version of the index of 30-day volatility implied by S&P 500 options. Its level measures the size of expected swings without specifying a direction.'],
    ['World ex-U.S.','Intl','index','#59d6eb','Global equities','The reference uses the IXUS international equity fund’s dollar net asset value with cash distributions added back. The sample covers developed and emerging markets outside the U.S.']
  ].map(([name,short,kind,color,group,description],i)=>({name,short,kind,color,group,description,i}));
  // Each impact is an assumed first-day displacement. Units are percentage
  // points of log index level, basis points of yield and VIX points respectively.
  const events=[
    {day:26,title:'Fed rate surprise',tag:'Fed rates',group:'Monetary policy',focus:0,
      caption:'The Fed signals tighter policy than markets expected.',
      story:'Higher expected borrowing costs put pressure on stocks in this scenario. The dollar strengthens and the 10-year yield rises. Long-term yields can respond differently if growth expectations also change.',
      impact:[-1.8,-2.6,-1.1,-.8,-3.6,.9,17,3.1,-1.3],decay:27,floor:.38},
    {day:61,title:'Fiscal expansion',tag:'Spending',group:'Federal budget',focus:0,
      caption:'Congress approves an unexpected increase in public spending.',
      story:'The model gives demand and earnings a lift, while extra borrowing puts upward pressure on long-term yields. Different assumptions about financing or inflation could offset the equity gain.',
      impact:[1.6,1.3,.3,1.85,1.5,.18,11,-1.4,1],decay:42,floor:.58},
    {day:96,title:'Oil supply disruption',tag:'Oil shock',group:'Geopolitics',focus:3,
      caption:'A regional conflict interrupts an important oil shipping route.',
      story:'The interruption raises the assumed cost of crude. Higher costs weigh on equities while gold and implied volatility rise. Other producers, inventories and demand could cushion the disruption.',
      impact:[-1.1,-.95,1.25,7.5,-1.5,.2,6,3.2,-1.35],decay:14,floor:.14},
    {day:138,title:'New import tariffs',tag:'Tariffs',group:'Trade policy',focus:8,
      caption:'The U.S. announces broader tariffs on imported goods.',
      story:'This scenario assumes higher input costs and weaker trade. Both U.S. and international stocks face pressure. Currency changes, exemptions and responses from trading partners could alter the outcome.',
      impact:[-1.7,-2.0,.8,-1.2,-2.4,.15,5,3.6,-2.1],decay:30,floor:.43},
    {day:179,title:'Global slowdown',tag:'Slowdown',group:'World demand',focus:3,
      caption:'Orders from major trading partners weaken unexpectedly.',
      story:'In this example, softer demand pushes crude oil lower and reduces expected corporate earnings. A shift toward Treasuries lowers the modeled yield. Compare oil with the earlier supply disruption.',
      impact:[-2.0,-2.25,1.1,-5.5,-3.5,.4,-15,4.3,-2.6],decay:34,floor:.51},
    {day:221,title:'Policy easing',tag:'Easing',group:'Monetary policy',focus:1,
      caption:'Lower inflation opens the way for an unexpected Fed rate cut.',
      story:'The model assumes cheaper financing supports stocks and lowers the dollar and Treasury yield. A rate cut prompted by recession fears could coincide with falling stocks instead.',
      impact:[2.3,3.25,1.55,1.75,4.8,-1.15,-15,-2.8,1.9],decay:28,floor:.55}
  ];
  const sessions=252;
  const defaults=events.map(()=>1);
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const signed=(x,places=2)=>{
    const n=+x.toFixed(places);
    return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(places);
  };
  function fmt(i,v){return v.toFixed(2)+(i===6?'%':'')}
  function moveText(i,v){
    if(v==null)return '—';
    return i===6?signed(v,1)+' bp':i===7?signed(v)+' pts':signed(v)+'%';
  }
  const difference=(i,a,b)=>i===6?(a-b)*100:i===7?a-b:100*(a/b-1);
  // Two conditional covariance estimates, chosen with yesterday's background
  // VIX only. No event feeds back into the random stream or the volatility band.
  const calibration=window.EconoCalibration;
  // A fixed illustration selected for its range of conditions. This is a seed, not a calendar year.
  const seedDefault=2021;
  function background(seed){
    // Park–Miller generator and unit-variance multivariate Student t(7).
    if(!Number.isSafeInteger(seed))throw new RangeError('An integer seed is required');
    let state=((seed%2147483646)+2147483646)%2147483646+1;
    const random=()=> (state=state*16807%2147483647)/2147483647;
    const normal=()=>Math.sqrt(-2*Math.log(random()))*Math.cos(Math.PI*2*random());
    const path=[],variance=assets.map(()=>1);
    const {mean,yieldMedian,vixCut,regimes,vixLogCenter,vixReversion,vixAbs}=calibration;
    const meanAbsT=16*Math.sqrt(5)/(15*Math.PI);
    let prev=[100,100,100,100,100,100,yieldMedian,Math.exp(vixLogCenter),100];
    // Prior simulated closes initialize the volatility process and z-score windows.
    for(let day=-120;day<=sessions;day++){
      const {factor,sd}=regimes[prev[7]>=vixCut?1:0];
      let sumSq=0;
      for(let k=0;k<7;k++)sumSq+=normal()**2;
      const tScale=Math.sqrt(5/sumSq);
      const independent=assets.map(()=>normal()*tScale);
      const draw=factor.map(row=>row.reduce((s,c,j)=>s+c*independent[j],0));
      const vixVol=Math.sqrt(variance[7]);
      const move=draw.map((x,i)=>x*Math.sqrt(variance[i]));
      // Variance multipliers revert toward one. Use a faster update for VIX
      // innovations, whose large changes cluster strongly in the sample.
      for(let i=0;i<9;i++){
        const squared=Math.min(25,(move[i]/sd[i])**2);
        variance[i]=i===7 ? .25+.5*variance[i]+.25*squared :
          .06+.875*variance[i]+.065*squared;
      }
      prev=prev.map((v,i)=>{
        if(i===6)return v+(yieldMedian-v)*.012+move[i]/100;
        if(i===7){
          const logV=Math.log(v);
          const magnitude=Math.abs(draw[0]/sd[0])-meanAbsT;
          const next=logV+vixReversion*(vixLogCenter-logV)+vixVol*(vixAbs*magnitude+draw[7])/100;
          return clamp(Math.exp(next),6,100);
        }
        // Halve historical mean log moves to limit extrapolation of five-year trends.
        return v*Math.exp((.5*mean[i]+move[i])/100);
      });
      if(day>=-21)path.push(prev);
    }
    const origin=path[21];
    return path.map(v=>v.map((x,i)=>assets[i].kind==='index'?100*x/origin[i]:x));
  }
  const presetBackground=background(seedDefault);
  function offset(e,i,age){
    if(age<0)return 0;
    const tail=i===7?Math.exp(-age/7):e.floor+(1-e.floor)*Math.exp(-age/e.decay);
    return e.impact[i]*tail;
  }
  function simulate(strengths=defaults,seed=seedDefault){
    if(strengths.length!==events.length||strengths.some(x=>!Number.isFinite(x)||x<0||x>1.5))
      throw new RangeError('Use six event strengths from 0 through 1.5');
    const base=seed===seedDefault?presetBackground:background(seed);
    const rows=[],history=assets.map(()=>[]);
    let last;
    for(let day=-21;day<=sessions;day++){
      const values=base[day+21].map((v,i)=>{
        const shock=events.reduce((sum,e,j)=>sum+strengths[j]*offset(e,i,day-e.day),0);
        return i===6?v+shock/100:i===7?Math.max(1,v+shock):v*Math.exp(shock/100);
      });
      if(!last){last=values;continue}
      const angles=[],amps=[],scores=[],moves=[];
      for(let i=0;i<assets.length;i++){
        const change=difference(i,values[i],last[i]);
        const signal=assets[i].kind==='index'?Math.log(values[i]/last[i]):change;
        const w=history[i];
        if(day>=1){
          const mean=w.reduce((s,x)=>s+x,0)/20;
          const sd=Math.sqrt(w.reduce((s,x)=>s+(x-mean)**2,0)/20);
          const z=(signal-mean)/Math.max(sd,1e-10);
          const f=Math.tanh(z);
          moves.push(change);scores.push(z);amps.push(Math.abs(f));angles.push(Math.PI*f);
        }else if(day===0){
          moves.push(null);scores.push(null);amps.push(0);angles.push(0);
        }
        w.push(signal);if(w.length>20)w.shift();
      }
      if(day>=0){
        const x=amps.reduce((s,a,i)=>s+a*Math.cos(angles[i]),0);
        const y=amps.reduce((s,a,i)=>s+a*Math.sin(angles[i]),0);
        rows.push({day,values,moves,scores,angles,amps,alignment:Math.hypot(x,y)/assets.length});
      }
      last=values;
    }
    return rows;
  }
  function interference(row,i,j){
    return row.amps[i]*row.amps[j]*Math.cos(row.angles[i]-row.angles[j]);
  }
  // Use the same change definitions in the historical and simulated correlations.
  function signal(rows,t,i){
    return i===6||i===7?rows[t].moves[i]:100*Math.log(rows[t].values[i]/rows[t-1].values[i]);
  }
  function correlation(rows,day,i,j,length=60){
    if(!Number.isInteger(day)||!Number.isInteger(length)||length<2||day<length||day>=rows.length)return null;
    let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
    for(let t=day-length+1;t<=day;t++){
      const x=signal(rows,t,i),y=signal(rows,t,j);
      const dx=x-mx,dy=y-my;
      n++;mx+=dx/n;my+=dy/n;
      xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my);
    }
    return xx>0&&yy>0?clamp(xy/Math.sqrt(xx*yy),-1,1):null;
  }
  function dailySD(rows,i){
    const values=rows.slice(1).map(r=>signal(rows,r.day,i));
    const mean=values.reduce((a,b)=>a+b,0)/values.length;
    return Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(values.length-1));
  }
  window.Econo={assets,events,simulate,fmt,moveText,difference,signed,interference,sessions,defaults,
    correlation,dailySD,signal,calibration,seedDefault};
})();
