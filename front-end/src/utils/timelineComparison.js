const seasons = { winter: [0,0], summer: [1,2], summer1: [1,1], summer2: [2,2], fall: [3,3], 'fall/winter': [3,4] };
const labels = { winter:'Winter', summer:'Summer', summer1:'Summer I', summer2:'Summer II', fall:'Fall', 'fall/winter':'Fall/Winter' };
const codeOf = value => String(value || '').replace(/\s/g, '').toUpperCase();
const codesOf = item => [...new Set((item.courses || []).map(codeOf).filter(Boolean))];
export function compareStats(timeline, catalog) {
  const courses = new Map(catalog.map(c => [codeOf(c.code), c]));
  const items = timeline.items || [];
  const exempt = new Set(items.filter(i => String(i.season).toLowerCase() === 'exempted').flatMap(codesOf));
  const terms = items.flatMap(i => {
    const season = String(i.season).toLowerCase();
    const range = seasons[season];
    const codes = codesOf(i);
    const year = Number(i.year);
    return range && codes.length && Number.isInteger(year) ? [{season, year, codes, start:year*4+range[0], end:year*4+range[1]}] : [];
  }).sort((a,b) => a.start-b.start || a.end-b.end);
  const codes = [...new Set(terms.flatMap(t => t.codes))].sort();
  const unknown = new Set();
  const credit = code => {
    const v = courses.get(code)?.credits;
    if (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v)<0) { unknown.add(code); return 0; }
    return Number(v);
  };
  const total = codes.reduce((s,c)=>s+credit(c),0);
  const loads = terms.map(t=>t.codes.reduce((s,c)=>s+credit(c),0));
  const warnings = [], unchecked = [];
  for (const t of terms) {
    const prior = new Set([...exempt,...terms.filter(x=>x.end<t.start).flatMap(x=>x.codes)]);
    const concurrent = new Set([...prior,...t.codes,...terms.filter(x=>x.start===t.start && x.end===t.end).flatMap(x=>x.codes)]);
    for (const code of t.codes) {
      const reqs = courses.get(code)?.requisites;
      const label = `${code} · ${labels[t.season]} ${t.year}`;
      if (!Array.isArray(reqs)) { unchecked.push(label); continue; }
      const groups = new Map();
      reqs.forEach((r,i)=>{const type=String(r.type).toLowerCase(); const key=`${type}:${r.group_id ? 'g'+r.group_id : 'i'+i}`; groups.set(key,[...(groups.get(key)||[]),r]);});
      let failed=false, uncertain=false;
      for (const group of groups.values()) {
        const type=String(group[0].type).toLowerCase();
        const available=type==='pre'?prior:concurrent;
        if (!['pre','co'].includes(type)) { uncertain=true; continue; }
        if (group.some(r=>r.code2 && available.has(codeOf(r.code2)))) continue;
        if (group.some(r=>!r.code2 || r.creditsRequired != null)) { uncertain=true; continue; }
        // Overlapping multi-term courses have ambiguous completion/registration timing.
        if (group.some(r=>terms.some(x=>x!==t && x.start<=t.end && x.end>=t.start && x.codes.includes(codeOf(r.code2)) && (x.start!==t.start || x.end!==t.end)))) { uncertain=true; continue; }
        failed=true;
      }
      if(failed) warnings.push(label);
      if(uncertain) unchecked.push(label);
    }
  }
  const last = terms.reduce((best,t)=>!best||t.end>best.end?t:best,null);
  return { codes, unknown:[...unknown], total, count:terms.length, average:terms.length?loads.reduce((a,b)=>a+b,0)/terms.length:0, maximum:Math.max(0,...loads), summer:terms.filter(t=>t.season.startsWith('summer')).length, finishing:last?(last.season==='fall/winter'?`Winter ${last.year+1}`:`${labels[last.season]} ${last.year}`):'No planned courses', repeated:codes.filter(c=>terms.filter(t=>t.codes.includes(c)).length>1), warnings, unchecked };
}
