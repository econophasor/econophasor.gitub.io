// Shared by the browser's scenario download and the offline default export.
(() => {
  'use strict';
  const {assets,events,defaults}=window.Econo;
  const keys=['sp500','nasdaq100','gold','wti_crude','bitcoin','us_dollar',
              'us_10y_treasury','vix','world_ex_us'];
  const levels={index:'index_base100',yield:'yield_pct',vol:'level_points'};
  const moves={index:'change_pct',yield:'change_bp',vol:'change_points'};
  const header=[
    'source','day','scheduled_event',
    ...events.map(e=>e.title.toLowerCase().replace(/[^a-z0-9]+/g,'_')+'_multiplier'),
    ...assets.map(({kind},i)=>keys[i]+'_'+levels[kind]),
    ...assets.map(({kind},i)=>keys[i]+'_'+moves[kind]),
    ...keys.map(k=>k+'_angle_deg'),
    ...keys.map(k=>k+'_amplitude'),
    'alignment'
  ];
  const calendar=new Map(events.map(e=>[e.day,e.title]));
  function field(x){
    const s=String(x);
    return /[,"\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  }
  const line=values=>values.map(field).join(',');
  const number=x=>x.toFixed(8).replace(/^-0\.00000000$/,'0.00000000');
  window.EconoCSV=(rows,strengths=defaults)=>{
    if(strengths.length!==events.length||strengths.some(n=>!Number.isFinite(n)||n<0||n>1.5))
      throw new RangeError('Expected a multiplier between 0 and 1.5 for every event.');
    const output=[line(header)];
    for(const row of rows){
      // Session zero supplies initial levels only. No change has occurred yet.
      const derived=row.day===0?Array(3*assets.length+1).fill(''):[
        ...row.moves.map(number),
        ...row.angles.map(a=>number(a*180/Math.PI)),
        ...row.amps.map(number),
        number(row.alignment)
      ];
      output.push(line(['EconoPhasor synthetic',row.day,calendar.get(row.day)||'',
        ...strengths,...row.values.map(number),...derived]));
    }
    return output.join('\r\n')+'\r\n';
  };
})();
