import React, { useEffect, useRef, useState, useMemo } from 'react';
import { compareStats } from '../utils/timelineComparison';
import '../css/CompareTimelinesModal.css';

export default function CompareTimelinesModal({ timelines }) {
  const [open,setOpen] = useState(false);
  const [a,setA] = useState('');
  const [b,setB] = useState('');
  const [catalog,setCatalog] = useState(null);
  const [error,setError] = useState('');
  const dialog = useRef(null);
  const trigger = useRef(null);

  useEffect(()=>{
    if (!open) return;
    const node=dialog.current;
    node.showModal();
    return ()=>{if(node.open) node.close(); trigger.current?.focus();};
  },[open]);

  useEffect(()=>{
    if(!open) return;
    const abort=new AbortController();
    async function load(){
      setCatalog(null); setError('');
      try {
        const response=await fetch(`${process.env.REACT_APP_SERVER}/courses/getAllCourses`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',signal:abort.signal});
        if(!response.ok) throw new Error(`Could not load courses (${response.status}).`);
        const data=await response.json();
        if(!Array.isArray(data)) throw new Error('Unexpected course catalog response.');
        if(!abort.signal.aborted) setCatalog(data);
      } catch(e){if(!abort.signal.aborted) setError(e.message);}
    }
    load(); return ()=>abort.abort();
  },[open]);


  const left=timelines.find(t=>String(t.id)===a);
  const right=timelines.find(t=>String(t.id)===b);

  const stats=useMemo(()=>catalog&&left&&right&&a!==b?[compareStats(left,catalog),compareStats(right,catalog)]:null,[catalog,left,right,a,b]);

  function start(){setA(String(timelines[0].id));setB(String(timelines[1].id));setOpen(true);}
  const close=()=>setOpen(false);
  const num=n=>Number(n.toFixed(2)).toString();
  const credit=(s,key)=>s.unknown.length?`${num(s[key])} (partial)`:num(s[key]);
  const rows=[['Estimated finishing semester',s=>s.finishing],['Distinct planned credits',s=>credit(s,'total')],['Active semesters',s=>s.count],['Average credits per semester',s=>credit(s,'average')],['Maximum semester credits',s=>credit(s,'maximum')],['Summer semesters',s=>s.summer],['Prerequisite / corequisite warnings',s=>`${s.warnings.length}${s.unchecked.length?' (partial check)':''}`]];

  return <>
    <button ref={trigger} type="button" className="tc-trigger" disabled={timelines.length<2} title={timelines.length<2?'Save at least two timelines first':undefined} onClick={start}>Compare timelines</button>
    <dialog ref={dialog} className="tc-dialog" aria-labelledby="tc-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
      {open && <div className="tc-content">
        <header className="tc-header"><div><h2 id="tc-title">Compare academic timelines</h2><p>Explore two saved plans side by side.</p></div><button type="button" className="tc-close" aria-label="Close comparison" onClick={close}>×</button></header>
        <div className="tc-grid">{[[a,setA,'Timeline A'],[b,setB,'Timeline B']].map(([value,set,label],i)=><label key={label}>{label}<select autoFocus={i===0} value={value} onChange={e=>set(e.target.value)}>{timelines.map(t=><option key={t.id} value={String(t.id)}>{t.name}</option>)}</select></label>)}</div>
        {error?<p role="alert" className="tc-warning">{error} Close and reopen to retry.</p>:!catalog?<p role="status">Loading course catalog…</p>:null}
        {a===b&&<p role="alert" className="tc-warning">Select two different timelines.</p>}
        {stats&&<>
          {left.degree_id!==right.degree_id&&<p className="tc-warning">These plans belong to different degrees. Credit totals are not directly equivalent.</p>}
          {Boolean(left.isExtendedCredit)!==Boolean(right.isExtendedCredit)&&<p className="tc-warning">These plans have different extended-credit settings.</p>}
          <div className="tc-grid">{stats.map((s,i)=><section className="tc-card" key={i}><h3>{i===0?left.name:right.name}</h3><dl>{rows.map(([label,get])=><div key={label}><dt>{label}</dt><dd>{get(s)}</dd></div>)}</dl></section>)}</div>
          <section className="tc-summary"><h3>Comparison summary</h3><p>{stats[0].count===stats[1].count?'Both plans have the same number of active semesters.':`${stats[0].count<stats[1].count?left.name:right.name} has ${Math.abs(stats[0].count-stats[1].count)} fewer active semester(s).`}</p>{!stats.some(s=>s.unknown.length)&&<p>{stats[0].maximum===stats[1].maximum?'Both plans have the same peak workload.':`${stats[0].maximum<stats[1].maximum?left.name:right.name} has a lower peak workload.`}</p>}</section>
          <div className="tc-grid">{stats.map((s,i)=><section className="tc-card tc-details" key={i}><h3>Only in {i===0?left.name:right.name}</h3><p>{s.codes.filter(c=>!stats[1-i].codes.includes(c)).join(', ')||'None'}</p><h4>Repeated courses</h4><p>{s.repeated.join(', ')||'None'}</p><h4>Requirement warnings</h4><p>{s.warnings.join('; ')||'None detected in checked requirements'}</p>{s.unchecked.length>0&&<p className="tc-warning">Not fully checked: {s.unchecked.join('; ')}</p>}{s.unknown.length>0&&<p className="tc-warning">Missing credits: {s.unknown.join(', ')}</p>}</section>)}</div>
          <p className="tc-note">Planned credits are not a degree audit. Repeated courses count once in the total but each attempt counts toward workload. Exemptions and the separate deficiencies list are excluded from workload. Requirements are checked against saved course sequences and exemptions; credit-based or ambiguous requirements are flagged for manual review.</p>
        </>}
        <footer><button type="button" className="tc-trigger" onClick={close}>Close</button></footer>
      </div>}
    </dialog>
  </>;
}
