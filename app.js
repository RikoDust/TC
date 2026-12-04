
const App = (() => {

  const SK_P = 'tc_prospects';
  const SK_C = 'tc_clients';

  /* ── CONFIG STATUTS PROSPECTIONS ── */
  const P_ALL = ['a-faire','en-cours','devis-envoye','devis-signe','cloture'];
  const P_CFG = {
    'a-faire':      {label:'A faire',      badge:'badge-a-faire',      color:'var(--s-afaire)',      sel:'s-a-faire',      next:['en-cours']},
    'en-cours':     {label:'En cours',     badge:'badge-en-cours',     color:'var(--s-encours)',     sel:'s-en-cours',     next:['devis-envoye','cloture']},
    'devis-envoye': {label:'Devis envoyé', badge:'badge-devis-envoye', color:'var(--s-devisenvoye)', sel:'s-devis-envoye', next:['devis-signe','cloture']},
    'devis-signe':  {label:'Devis signé',  badge:'badge-devis-signe',  color:'var(--s-devissigne)',  sel:'s-devis-signe',  next:['cloture']},
    'cloture':      {label:'Clôturé',      badge:'badge-cloture',      color:'var(--s-cloture)',     sel:'s-cloture',      next:[]},
  };

  /* ── CONFIG STATUTS CLIENTS ── */
  const C_ALL = ['pre-dev','developpement','livraisons','cl-cloture'];
  const C_CFG = {
    'pre-dev':       {label:'Pré-développement',badge:'badge-pre-dev',       color:'var(--s-predev)',     sel:'s-pre-dev',       next:['developpement','cl-cloture']},
    'developpement': {label:'Développement',    badge:'badge-developpement', color:'var(--s-dev)',        sel:'s-developpement', next:['livraisons','cl-cloture']},
    'livraisons':    {label:'Livraisons',        badge:'badge-livraisons',    color:'var(--s-livraison)',  sel:'s-livraisons',    next:['cl-cloture']},
    'cl-cloture':    {label:'Clôturé',           badge:'badge-cl-cloture',    color:'var(--s-cl-cloture)', sel:'s-cl-cloture',   next:[]},
  };

  /* ── ÉTAT ── */
  let prospects = [], clients = [];
  let curPId = null, curCId = null;
  let activeFilter = null, activeClFilter = null;
  let importPending = null; // données en attente d'import

  /* ── PERSISTANCE ── */
  function load() {
    try { prospects = JSON.parse(localStorage.getItem(SK_P)||'[]'); } catch(e){prospects=[];}
    try { clients   = JSON.parse(localStorage.getItem(SK_C)||'[]'); } catch(e){clients=[];}
  }
  function saveP(){ localStorage.setItem(SK_P, JSON.stringify(prospects)); }
  function saveC(){ localStorage.setItem(SK_C, JSON.stringify(clients)); }

  /* ── IDS ── */
  function nextId(arr){ return arr.length===0 ? 1 : Math.max(...arr.map(x=>x.id))+1; }
  function fmtId(id){ return '#'+String(id).padStart(4,'0'); }

  /* ── DRAWER ── */
  function openDrawer(){
    document.getElementById('drawer').classList.add('open');
    document.getElementById('drawer-overlay').classList.add('open');
  }
  function closeDrawer(){
    document.getElementById('drawer').classList.remove('open');
    document.getElementById('drawer-overlay').classList.remove('open');
  }
  function switchModule(mod){
    closeDrawer();
    document.getElementById('module-prospects').classList.toggle('active', mod==='prospects');
    document.getElementById('module-clients').classList.toggle('active', mod==='clients');
    document.getElementById('drawer-prosp').classList.toggle('active', mod==='prospects');
    document.getElementById('drawer-clients').classList.toggle('active', mod==='clients');
    if(mod==='prospects') renderDashboard();
    else renderClientDashboard();
  }

  /* ── ACCORDÉON ── */
  function toggleAccordion(id){ document.getElementById(id).classList.toggle('open'); }

  function toggleCallHistory(listId, toggleId){
    const list   = document.getElementById(listId);
    const toggle = document.getElementById(toggleId);
    const open   = list.style.display==='none';
    list.style.display = open ? 'flex' : 'none';
    toggle.classList.toggle('open', open);
  }

  /* ── NAVIGATION PROSPECTIONS ── */
  function showView(v){
    document.querySelectorAll('#module-prospects .view').forEach(x=>x.classList.remove('active'));
    document.getElementById('view-'+v).classList.add('active');
    if(v==='dashboard') renderDashboard();
    if(v==='form') resetForm();
  }

  /* ── NAVIGATION CLIENTS ── */
  function showClientView(v){
    document.querySelectorAll('#module-clients .view').forEach(x=>x.classList.remove('active'));
    document.getElementById(v).classList.add('active');
    if(v==='cl-view-dashboard') renderClientDashboard();
    if(v==='cl-view-form') resetClientForm();
  }

  /* ═══════════════════════════════════════
     DASHBOARD PROSPECTIONS
  ═══════════════════════════════════════ */
  function renderDashboard(){ renderStatusBar(); renderCallsSection(); renderCards(); }

  function renderStatusBar(){
    const bar=document.getElementById('status-bar');
    const counts={};
    P_ALL.forEach(k=>counts[k]=0);
    prospects.forEach(p=>{ if(counts[p.statut]!==undefined) counts[p.statut]++; });
    bar.innerHTML=P_ALL.map(key=>{
      const c=P_CFG[key];
      return `<div class="status-counter ${activeFilter===key?'active-filter':''}" data-status="${key}" onclick="App.toggleFilter('${key}')" title="${c.label}">
        <div><div class="counter-num">${counts[key]}</div><div class="counter-label">${c.label}</div></div></div>`;
    }).join('');
  }

  function renderCallsSection(){
    const sec=document.getElementById('calls-section');
    // Masquer si filtre clôturé actif
    if(activeFilter==='cloture'){ sec.style.display='none'; return; }
    const lst=document.getElementById('calls-list');
    const today=new Date(); today.setHours(0,0,0,0);
    const withCall=prospects.filter(p=>p.callDate&&p.statut!=='cloture')
      .sort((a,b)=>new Date(a.callDate)-new Date(b.callDate));
    if(!withCall.length){sec.style.display='none';return;}
    sec.style.display='block';
    lst.innerHTML=withCall.map(p=>{
      const d=new Date(p.callDate+'T00:00:00');
      const isPast=d<today, isToday=d.getTime()===today.getTime();
      const fmt=d.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
      const cls=isPast?'past':isToday?'today':'';
      const pfx=isPast?'Passé — ':isToday?"Aujourd'hui — ":'';
      return `<div class="call-row ${cls}" onclick="App.openFiche(${p.id})">
        <div class="call-row-name">${esc(p.nom)}</div>
        <div class="call-row-right">
          <div class="call-row-date">${pfx}${fmt}</div>
          ${p.callNote?`<div class="call-row-note">${esc(p.callNote)}</div>`:''}
        </div></div>`;
    }).join('');
  }

  function renderCards(){
    const grid=document.getElementById('cards-grid');
    const empty=document.getElementById('empty-state');
    const fInfo=document.getElementById('filter-info');
    const fLabel=document.getElementById('filter-label');
    const stats=document.getElementById('stats-cloture');

    let displayed=activeFilter?prospects.filter(p=>p.statut===activeFilter):[...prospects];
    displayed.sort((a,b)=>b.id-a.id);

    fInfo.style.display=activeFilter?'flex':'none';
    if(activeFilter) fLabel.textContent=`Filtre : ${P_CFG[activeFilter].label} (${displayed.length})`;

    // Stats clôturés
    if(activeFilter==='cloture'){
      const cl=prospects.filter(p=>p.statut==='cloture');
      const total=cl.length;
      const hist=p=>(p.statusHistory||[]);
      const nbDE=cl.filter(p=>hist(p).some(h=>h.to==='devis-envoye')||p.statut==='devis-envoye').length;
      const nbDS=cl.filter(p=>hist(p).some(h=>h.to==='devis-signe')||p.statut==='devis-signe').length;
      const pDE=total>0?Math.round(nbDE/total*100):0;
      const pDST=total>0?Math.round(nbDS/total*100):0;
      const pDSDE=nbDE>0?Math.round(nbDS/nbDE*100):0;
      stats.style.display='block';
      stats.innerHTML=`<div class="stats-cloture-panel">
        <div class="stat-block"><div class="stat-num">${total}</div><div class="stat-label">Prospections clôturées</div></div>
        <div class="stat-block"><div class="stat-num" style="color:var(--s-devisenvoye)">${nbDE}</div><div class="stat-label">Devis envoyés</div><div class="stat-pct"><span class="violet">${pDE}%</span> des clôturées</div></div>
        <div class="stat-block"><div class="stat-num" style="color:var(--s-devissigne)">${nbDS}</div><div class="stat-label">Devis signés</div><div class="stat-pct"><span>${pDST}%</span> des clôturées &nbsp;·&nbsp; <span>${pDSDE}%</span> des devis envoyés</div></div>
      </div>`;
    } else { stats.style.display='none'; }

    if(!prospects.length){ grid.style.display='none'; empty.style.display='block'; return; }
    empty.style.display='none'; grid.style.display='grid';

    const today=new Date(); today.setHours(0,0,0,0);
    grid.innerHTML=displayed.map(p=>{
      const c=P_CFG[p.statut]||P_CFG['a-faire'];
      const lastNote=p.notes&&p.notes.length>0?p.notes[0]:null;
      let callHtml='';
      if(p.callDate){
        const d=new Date(p.callDate+'T00:00:00');
        const isPast=d<today,isToday=d.getTime()===today.getTime();
        const fmt=d.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
        const cls=isPast?'past':isToday?'today':'';
        const pfx=isPast?'Passé — ':isToday?'Auj. — ':'';
        callHtml=`<div class="card-call ${cls}"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>${pfx}${fmt}${p.callNote?' · '+esc(p.callNote):''}</div>`;
      }
      const noteHtml=lastNote?`<div class="card-note-date">${lastNote.date}</div><div class="card-note-text">${esc(lastNote.text)}</div>`:`<div class="card-no-note">Aucune note pour l'instant.</div>`;
      return `<div class="prospect-card" onclick="App.openFiche(${p.id})">
        <div class="card-top"><div><div class="card-id">${fmtId(p.id)}</div><div class="card-nom">${esc(p.nom)}</div></div><span class="badge ${c.badge}">${c.label}</span></div>
        <div class="card-bottom">${callHtml}${noteHtml}</div></div>`;
    }).join('');
  }

  function toggleFilter(s){ activeFilter=activeFilter===s?null:s; renderDashboard(); }
  function clearFilter(){ activeFilter=null; renderDashboard(); }

  /* ═══════════════════════════════════════
     FORMULAIRE PROSPECTION
  ═══════════════════════════════════════ */
  function resetForm(){
    ['f-nom','f-contact','f-tel','f-mail','f-rue','f-cp','f-ville','f-reseaux','f-site','f-notes']
      .forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    document.getElementById('form-error').style.display='none';
  }

  function saveProspect(){
    const nom=document.getElementById('f-nom').value.trim();
    if(!nom){ document.getElementById('form-error').style.display='block'; document.getElementById('f-nom').focus(); return; }
    document.getElementById('form-error').style.display='none';
    const p={
      id:nextId(prospects), nom,
      contact:v('f-contact'), tel:v('f-tel'), mail:v('f-mail'),
      rue:v('f-rue'), cp:v('f-cp'), ville:v('f-ville'),
      reseaux:[], site:v('f-site'), obs:v('f-notes'),
      statut:'a-faire', notes:[], statusHistory:[],
      callDate:'', callNote:'', callHistory:[],
      devisEnvoi:'', devisValidite:'', devisFileName:'', devisFileData:'',
      maquetteName:'', maquetteData:'', predevLien:'',
      createdAt:new Date().toISOString(),
    };
    prospects.push(p); saveP();
    showToast(`Prospection "${nom}" créée.`,'success');
    openFiche(p.id);
  }

  function cancelForm(){ showView('dashboard'); }

  /* ═══════════════════════════════════════
     FICHE PROSPECTION
  ═══════════════════════════════════════ */
  function openFiche(id){
    curPId=id;
    const p=getP(id); if(!p) return;

    document.getElementById('fiche-id').textContent=fmtId(p.id);
    document.getElementById('fiche-nom').textContent=p.nom;

    buildSelect('fiche-statut', p.statut, P_CFG);
    renderProgress('progress-track', p.statut, P_ALL, P_CFG, p.statusHistory||[]);

    sv('fi-contact',p.contact); sv('fi-tel',p.tel); sv('fi-mail',p.mail);
    sv('fi-rue',p.rue); sv('fi-cp',p.cp); sv('fi-ville',p.ville);
    sv('fi-site',p.site); sv('fi-obs',p.obs);
    sv('fi-call-date',p.callDate); sv('fi-call-note',p.callNote);
    sv('fi-devis-envoi',p.devisEnvoi); sv('fi-devis-validite',p.devisValidite);
    sv('new-note-text','');

    // Réseaux (tableau)
    renderReseauxList('fi-reseaux-list', Array.isArray(p.reseaux)?p.reseaux:(p.reseaux?[p.reseaux]:[]), false);

    // Fichier devis
    const fnEl=document.getElementById('fi-devis-file-name');
    const openBtn=document.getElementById('btn-devis-open');
    fnEl.value=p.devisFileName||'';
    if(p.devisFileData){ openBtn.href=p.devisFileData; openBtn.style.display='grid'; }
    else { openBtn.style.display='none'; }

    // Maquette
    document.getElementById('fi-maquette-name').value=p.maquetteName||'';
    const mqBtn=document.getElementById('btn-maquette-open');
    if(p.maquetteData){mqBtn.href=p.maquetteData;mqBtn.style.display='grid';}
    else{mqBtn.style.display='none';}

    // Lien pré-dev
    sv('fi-predev-lien',p.predevLien);
    updateLink('btn-predev-open', p.predevLien||'#', !!p.predevLien);

    // Liens actions
    updateLink('btn-tel-link', p.tel?'tel:'+p.tel:'#', !!p.tel);
    updateLink('btn-mail-link', p.mail?'mailto:'+p.mail:'#', !!p.mail);
    updateLink('btn-site-link', p.site||'#', !!p.site);

    // Accordéons
    ['acc-infos','acc-call','acc-devis','acc-maquette'].forEach(a=>document.getElementById(a).classList.remove('open'));
    document.getElementById('acc-journal').classList.add('open');

    // Historique call
    renderCallHistoryPanel(p, 'p-call-history-list', 'p-call-history-count');
    document.getElementById('p-call-history-list').style.display='none';
    document.getElementById('p-call-history-toggle').classList.remove('open');

    renderNotes(p, 'notes-list');
    showView('fiche');
  }

  function updateStatut(){
    const p=getP(curPId); if(!p) return;
    const newS=document.getElementById('fiche-statut').value;
    if(!p.statusHistory) p.statusHistory=[];
    p.statusHistory.push({from:p.statut,to:newS,date:new Date().toISOString()});
    p.statut=newS;
    buildSelect('fiche-statut',p.statut,P_CFG);
    renderProgress('progress-track',p.statut,P_ALL,P_CFG,p.statusHistory);
    saveP(); showToast('Statut mis à jour.','success');
  }

  function updateField(field,val){
    const p=getP(curPId); if(!p) return;
    p[field]=val;
    if(field==='tel')       updateLink('btn-tel-link', val?'tel:'+val:'#', !!val);
    if(field==='mail')      updateLink('btn-mail-link', val?'mailto:'+val:'#', !!val);
    if(field==='site')      updateLink('btn-site-link', val||'#', !!val);
    if(field==='predevLien') updateLink('btn-predev-open', val||'#', !!val);
    saveP(); showToastDebounced('Enregistré.','success');
  }

  function handleProspectFile(input){
    const p=getP(curPId); if(!p) return;
    if(input.files&&input.files[0]){
      const file=input.files[0];
      const reader=new FileReader();
      reader.onload=e=>{
        p.devisFileName=file.name;
        p.devisFileData=e.target.result;
        document.getElementById('fi-devis-file-name').value=file.name;
        const openBtn=document.getElementById('btn-devis-open');
        openBtn.href=e.target.result; openBtn.style.display='grid';
        saveP(); showToast('Fichier joint : '+file.name,'success');
      };
      reader.readAsDataURL(file);
    }
  }

  function handleProspectMaquette(input){
    const p=getP(curPId); if(!p) return;
    if(input.files&&input.files[0]){
      const file=input.files[0];
      const reader=new FileReader();
      reader.onload=e=>{
        p.maquetteName=file.name;
        p.maquetteData=e.target.result;
        document.getElementById('fi-maquette-name').value=file.name;
        const btn=document.getElementById('btn-maquette-open');
        btn.href=e.target.result; btn.style.display='grid';
        saveP(); showToast('Maquette jointe : '+file.name,'success');
      };
      reader.readAsDataURL(file);
    }
  }

  function archiveCall(){
    const p=getP(curPId); if(!p) return;
    const date=document.getElementById('fi-call-date').value;
    const note=document.getElementById('fi-call-note').value.trim();
    if(!date){showToast('Renseignez une date avant d\'archiver.','error');return;}
    if(!p.callHistory) p.callHistory=[];
    const fmt=new Date(date+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
    p.callHistory.push({date:fmt,note});
    p.callDate=''; p.callNote='';
    sv('fi-call-date',''); sv('fi-call-note','');
    saveP();
    renderCallHistoryPanel(p,'p-call-history-list','p-call-history-count');
    showToast('Call archivé.','success');
  }

  function addNote(){
    const ta=document.getElementById('new-note-text');
    const text=ta.value.trim(); if(!text) return;
    const p=getP(curPId); if(!p) return;
    const date=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
    p.notes.unshift({id:Date.now(),date,text});
    saveP(); ta.value=''; renderNotes(p,'notes-list');
    showToast('Note ajoutée.','success');
  }

  function deleteProspect(){
    const p=getP(curPId); if(!p) return;
    confirm_(`Supprimer "${p.nom}" ?`,'Cette action est irréversible.',()=>{
      prospects=prospects.filter(x=>x.id!==curPId);
      saveP(); curPId=null;
      showToast('Prospection supprimée.','success');
      showView('dashboard');
    });
  }

  /* ═══════════════════════════════════════
     DASHBOARD CLIENTS
  ═══════════════════════════════════════ */
  function renderClientDashboard(){ renderClientStatusBar(); renderClientCallsSection(); renderClientCards(); }

  function renderClientStatusBar(){
    const bar=document.getElementById('cl-status-bar');
    const counts={};
    C_ALL.forEach(k=>counts[k]=0);
    clients.forEach(c=>{ if(counts[c.statut]!==undefined) counts[c.statut]++; });
    bar.innerHTML=C_ALL.map(key=>{
      const c=C_CFG[key];
      return `<div class="status-counter ${activeClFilter===key?'active-filter':''}" data-status="${key}" onclick="App.toggleClientFilter('${key}')" title="${c.label}">
        <div><div class="counter-num">${counts[key]}</div><div class="counter-label">${c.label}</div></div></div>`;
    }).join('');
  }

  function renderClientCallsSection(){
    const sec=document.getElementById('cl-calls-section');
    // Masquer si filtre clôturé actif
    if(activeClFilter==='cl-cloture'){ sec.style.display='none'; return; }
    const lst=document.getElementById('cl-calls-list');
    const today=new Date(); today.setHours(0,0,0,0);
    const withCall=clients.filter(c=>c.callDate&&c.statut!=='cl-cloture')
      .sort((a,b)=>new Date(a.callDate)-new Date(b.callDate));
    if(!withCall.length){sec.style.display='none';return;}
    sec.style.display='block';
    lst.innerHTML=withCall.map(c=>{
      const d=new Date(c.callDate+'T00:00:00');
      const isPast=d<today,isToday=d.getTime()===today.getTime();
      const fmt=d.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
      const cls=isPast?'past':isToday?'today':'';
      const pfx=isPast?'Passé — ':isToday?"Aujourd'hui — ":'';
      return `<div class="call-row ${cls}" onclick="App.openClientFiche(${c.id})">
        <div class="call-row-name">${esc(c.nom)}</div>
        <div class="call-row-right">
          <div class="call-row-date">${pfx}${fmt}</div>
          ${c.callNote?`<div class="call-row-note">${esc(c.callNote)}</div>`:''}
        </div></div>`;
    }).join('');
  }

  function renderClientCards(){
    const grid=document.getElementById('cl-cards-grid');
    const empty=document.getElementById('cl-empty-state');
    const fInfo=document.getElementById('cl-filter-info');
    const fLabel=document.getElementById('cl-filter-label');

    let displayed=activeClFilter?clients.filter(c=>c.statut===activeClFilter):[...clients];
    displayed.sort((a,b)=>b.id-a.id);
    fInfo.style.display=activeClFilter?'flex':'none';
    if(activeClFilter) fLabel.textContent=`Filtre : ${C_CFG[activeClFilter].label} (${displayed.length})`;

    if(!clients.length){grid.style.display='none';empty.style.display='block';return;}
    empty.style.display='none'; grid.style.display='grid';

    const today=new Date(); today.setHours(0,0,0,0);
    grid.innerHTML=displayed.map(c=>{
      const cfg=C_CFG[c.statut]||C_CFG['pre-dev'];
      const lastNote=c.notes&&c.notes.length>0?c.notes[0]:null;
      let callHtml='';
      if(c.callDate){
        const d=new Date(c.callDate+'T00:00:00');
        const isPast=d<today,isToday=d.getTime()===today.getTime();
        const fmt=d.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
        const cls=isPast?'past':isToday?'today':'';
        const pfx=isPast?'Passé — ':isToday?'Auj. — ':'';
        callHtml=`<div class="card-call ${cls}"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>${pfx}${fmt}${c.callNote?' · '+esc(c.callNote):''}</div>`;
      }
      const noteHtml=lastNote?`<div class="card-note-date">${lastNote.date}</div><div class="card-note-text">${esc(lastNote.text)}</div>`:`<div class="card-no-note">Aucune tâche pour l'instant.</div>`;
      return `<div class="prospect-card" onclick="App.openClientFiche(${c.id})">
        <div class="card-top"><div><div class="card-id">${fmtId(c.id)}</div><div class="card-nom">${esc(c.nom)}</div></div><span class="badge ${cfg.badge}">${cfg.label}</span></div>
        <div class="card-bottom">${callHtml}${noteHtml}</div></div>`;
    }).join('');
  }

  function toggleClientFilter(s){ activeClFilter=activeClFilter===s?null:s; renderClientDashboard(); }
  function clearClientFilter(){ activeClFilter=null; renderClientDashboard(); }

  /* ═══════════════════════════════════════
     FORMULAIRE CLIENT
  ═══════════════════════════════════════ */
  function resetClientForm(){
    ['cf-nom','cf-contact','cf-tel','cf-mail','cf-rue','cf-cp','cf-ville','cf-reseaux','cf-site','cf-notes']
      .forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    document.getElementById('cl-form-error').style.display='none';
  }

  function saveClient(){
    const nom=document.getElementById('cf-nom').value.trim();
    if(!nom){document.getElementById('cl-form-error').style.display='block';document.getElementById('cf-nom').focus();return;}
    document.getElementById('cl-form-error').style.display='none';
    const c={
      id:nextId(clients), nom,
      contact:v('cf-contact'), tel:v('cf-tel'), mail:v('cf-mail'),
      rue:v('cf-rue'), cp:v('cf-cp'), ville:v('cf-ville'),
      reseaux:[], site:v('cf-site'), obs:v('cf-notes'),
      statut:'pre-dev', notes:[], statusHistory:[],
      callDate:'', callNote:'', callHistory:[],
      projetNom:'', projetNotes:'', projetLien:'', projetMaquetteName:'', projetMaquetteData:'',
      devisPdfName:'', devisPdfData:'', acompteDate:'', paiementFinalDate:'',
      createdAt:new Date().toISOString(),
    };
    clients.push(c); saveC();
    showToast(`Client "${nom}" créé.`,'success');
    openClientFiche(c.id);
  }

  /* ═══════════════════════════════════════
     FICHE CLIENT
  ═══════════════════════════════════════ */
  function openClientFiche(id){
    curCId=id;
    const c=getC(id); if(!c) return;

    document.getElementById('cl-fiche-id').textContent=fmtId(c.id);
    document.getElementById('cl-fiche-nom').textContent=c.nom;

    buildSelect('cl-fiche-statut',c.statut,C_CFG);
    renderProgress('cl-progress-track',c.statut,C_ALL,C_CFG,c.statusHistory||[]);

    sv('cfi-contact',c.contact); sv('cfi-tel',c.tel); sv('cfi-mail',c.mail);
    sv('cfi-rue',c.rue); sv('cfi-cp',c.cp); sv('cfi-ville',c.ville);
    sv('cfi-site',c.site); sv('cfi-obs',c.obs);
    sv('cfi-call-date',c.callDate); sv('cfi-call-note',c.callNote);
    sv('cfi-acompte',c.acompteDate); sv('cfi-paiement-final',c.paiementFinalDate);
    sv('cfi-projet-nom',c.projetNom); sv('cfi-projet-notes',c.projetNotes); sv('cfi-projet-lien',c.projetLien);
    sv('cl-new-note-text','');

    // Réseaux (tableau)
    renderReseauxList('cfi-reseaux-list', Array.isArray(c.reseaux)?c.reseaux:(c.reseaux?[c.reseaux]:[]), true);

    // PDF facturation
    document.getElementById('cfi-devis-pdf-name').value=c.devisPdfName||'';
    const pdfBtn=document.getElementById('cl-btn-pdf-open');
    if(c.devisPdfData){pdfBtn.href=c.devisPdfData;pdfBtn.style.display='grid';}
    else{pdfBtn.style.display='none';}

    // Liens actions
    updateLink('cl-btn-tel-link', c.tel?'tel:'+c.tel:'#', !!c.tel);
    updateLink('cl-btn-mail-link', c.mail?'mailto:'+c.mail:'#', !!c.mail);
    updateLink('cl-btn-reseaux-link', '#', false); // géré par liste
    updateLink('cl-btn-site-link', c.site||'#', !!c.site);
    updateLink('cl-btn-projet-lien', c.projetLien||'#', !!c.projetLien);

    // Maquette projet
    document.getElementById('cfi-maquette-name').value=c.projetMaquetteName||'';
    const mqBtn=document.getElementById('cl-btn-maquette-open');
    if(c.projetMaquetteData){mqBtn.href=c.projetMaquetteData;mqBtn.style.display='grid';}
    else{mqBtn.style.display='none';}

    // Accordéons
    ['cl-acc-infos','cl-acc-projet','cl-acc-call','cl-acc-facturation'].forEach(a=>document.getElementById(a).classList.remove('open'));
    document.getElementById('cl-acc-journal').classList.add('open');

    // Historique call
    renderCallHistoryPanel(c,'cl-call-history-list','cl-call-history-count');
    document.getElementById('cl-call-history-list').style.display='none';
    document.getElementById('cl-call-history-toggle').classList.remove('open');

    renderNotes(c,'cl-notes-list');
    showClientView('cl-view-fiche');
  }

  function updateClientStatut(){
    const c=getC(curCId); if(!c) return;
    const newS=document.getElementById('cl-fiche-statut').value;
    if(!c.statusHistory) c.statusHistory=[];
    c.statusHistory.push({from:c.statut,to:newS,date:new Date().toISOString()});
    c.statut=newS;
    buildSelect('cl-fiche-statut',c.statut,C_CFG);
    renderProgress('cl-progress-track',c.statut,C_ALL,C_CFG,c.statusHistory);
    saveC(); showToast('Statut mis à jour.','success');
  }

  function updateClientField(field,val){
    const c=getC(curCId); if(!c) return;
    c[field]=val;
    if(field==='tel')        updateLink('cl-btn-tel-link', val?'tel:'+val:'#', !!val);
    if(field==='mail')       updateLink('cl-btn-mail-link', val?'mailto:'+val:'#', !!val);
    if(field==='site')       updateLink('cl-btn-site-link', val||'#', !!val);
    if(field==='projetLien') updateLink('cl-btn-projet-lien', val||'#', !!val);
    saveC(); showToastDebounced('Enregistré.','success');
  }

  function archiveClientCall(){
    const c=getC(curCId); if(!c) return;
    const date=document.getElementById('cfi-call-date').value;
    const note=document.getElementById('cfi-call-note').value.trim();
    if(!date){showToast('Renseignez une date avant d\'archiver.','error');return;}
    if(!c.callHistory) c.callHistory=[];
    const fmt=new Date(date+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'});
    c.callHistory.push({date:fmt,note});
    c.callDate=''; c.callNote='';
    sv('cfi-call-date',''); sv('cfi-call-note','');
    saveC();
    renderCallHistoryPanel(c,'cl-call-history-list','cl-call-history-count');
    showToast('Call archivé.','success');
  }

  function addClientNote(){
    const ta=document.getElementById('cl-new-note-text');
    const text=ta.value.trim(); if(!text) return;
    const c=getC(curCId); if(!c) return;
    const date=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
    c.notes.unshift({id:Date.now(),date,text});
    saveC(); ta.value=''; renderNotes(c,'cl-notes-list');
    showToast('Note ajoutée.','success');
  }

  function handleDevisPdf(input){
    const c=getC(curCId); if(!c) return;
    if(input.files&&input.files[0]){
      const file=input.files[0];
      const reader=new FileReader();
      reader.onload=e=>{
        c.devisPdfName=file.name;
        c.devisPdfData=e.target.result;
        document.getElementById('cfi-devis-pdf-name').value=file.name;
        const btn=document.getElementById('cl-btn-pdf-open');
        btn.href=e.target.result; btn.style.display='grid';
        saveC(); showToast('PDF joint : '+file.name,'success');
      };
      reader.readAsDataURL(file);
    }
  }

  function handleClientMaquette(input){
    const c=getC(curCId); if(!c) return;
    if(input.files&&input.files[0]){
      const file=input.files[0];
      const reader=new FileReader();
      reader.onload=e=>{
        c.projetMaquetteName=file.name;
        c.projetMaquetteData=e.target.result;
        document.getElementById('cfi-maquette-name').value=file.name;
        const btn=document.getElementById('cl-btn-maquette-open');
        btn.href=e.target.result; btn.style.display='grid';
        saveC(); showToast('Maquette jointe : '+file.name,'success');
      };
      reader.readAsDataURL(file);
    }
  }

  function deleteClient(){
    const c=getC(curCId); if(!c) return;
    confirm_(`Supprimer "${c.nom}" ?`,'Cette action est irréversible.',()=>{
      clients=clients.filter(x=>x.id!==curCId);
      saveC(); curCId=null;
      showToast('Client supprimé.','success');
      showClientView('cl-view-dashboard');
    });
  }

  /* ═══════════════════════════════════════
     EXPORT / IMPORT
  ═══════════════════════════════════════ */
  function exportData(){
    closeDrawer();
    const data={ version:'2.1', exportedAt:new Date().toISOString(), prospects, clients };
    const json=JSON.stringify(data,null,2);
    const blob=new Blob([json],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    const d=new Date().toISOString().slice(0,10);
    a.href=url; a.download=`trackclient-backup-${d}.trackdata`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
    showToast('Données exportées avec succès.','success');
  }

  function openImportModal(){
    closeDrawer();
    importPending=null;
    document.getElementById('import-file-label').innerHTML='Cliquez ou glissez un fichier <strong>.trackdata</strong>';
    document.getElementById('import-confirm-btn').disabled=true;
    document.getElementById('import-confirm-btn').style.opacity='.4';
    document.getElementById('import-file-input').value='';
    document.getElementById('import-modal').style.display='grid';
  }

  function closeImportModal(){
    document.getElementById('import-modal').style.display='none';
    importPending=null;
  }

  function handleImportFile(input){
    if(!input.files||!input.files[0]) return;
    const file=input.files[0];
    const reader=new FileReader();
    reader.onload=e=>{
      try{
        const data=JSON.parse(e.target.result);
        if(!Array.isArray(data.prospects)||!Array.isArray(data.clients)){
          throw new Error('Format invalide');
        }
        importPending=data;
        document.getElementById('import-file-label').innerHTML=`✓ <strong>${file.name}</strong> — ${data.prospects.length} prospection(s), ${data.clients.length} client(s)`;
        const btn=document.getElementById('import-confirm-btn');
        btn.disabled=false; btn.style.opacity='1';
      } catch(err){
        document.getElementById('import-file-label').innerHTML='⚠ Fichier invalide. Utilisez un fichier .trackdata exporté depuis TrackClient.';
        importPending=null;
        const btn=document.getElementById('import-confirm-btn');
        btn.disabled=true; btn.style.opacity='.4';
      }
    };
    reader.readAsText(file);
  }

  function confirmImport(){
    if(!importPending) return;
    prospects=importPending.prospects;
    clients=importPending.clients;
    saveP(); saveC();
    closeImportModal();
    showToast(`Import réussi : ${prospects.length} prospections, ${clients.length} clients.`,'success');
    renderDashboard();
  }

  /* ═══════════════════════════════════════
     UTILITAIRES COMMUNS
  ═══════════════════════════════════════ */
  function getP(id){ return prospects.find(p=>p.id===id)||null; }
  function getC(id){ return clients.find(c=>c.id===id)||null; }
  function v(id){ const el=document.getElementById(id); return el?el.value.trim():''; }
  function sv(id,val){ const el=document.getElementById(id); if(el) el.value=val||''; }
  function esc(str){
    if(!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
              .replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/\n/g,'<br>');
  }

  function updateLink(id, href, active){
    const el=document.getElementById(id); if(!el) return;
    el.href=href;
    el.style.opacity=active?'1':'0.35';
    el.style.pointerEvents=active?'auto':'none';
  }

  function buildSelect(selectId, current, cfg){
    const sel=document.getElementById(selectId);
    const options=[current,...(cfg[current]?cfg[current].next:[])];
    sel.innerHTML=options.map(k=>`<option value="${k}" ${k===current?'selected':''}>${cfg[k].label}</option>`).join('');
    sel.className='status-select '+cfg[current].sel;
  }

  function renderProgress(trackId, current, all, cfg, history){
    const track=document.getElementById(trackId);
    const curIdx=all.indexOf(current);
    // Construire l'ensemble des statuts réellement atteints :
    // - le statut initial (from du premier historique, ou statut actuel si pas d'historique)
    // - tous les "to" de l'historique
    // - le statut actuel
    const reached=new Set();
    if(history&&history.length>0){
      reached.add(history[0].from); // statut de départ
      history.forEach(h=>reached.add(h.to));
    }
    reached.add(current);
    // Si aucun historique et statut = premier de la liste, on colore quand même
    if(!history||history.length===0) reached.add(all[0]);

    track.innerHTML=all.map((key,idx)=>{
      let state='';
      if(reached.has(key)&&idx<=curIdx) state='done';
      if(key===current) state='done active';
      return `<div class="progress-step ${state}" style="--step-color:${cfg[key].color}">
        <div class="progress-step-bar"></div>
        <div class="progress-step-label">${cfg[key].label}</div>
      </div>`;
    }).join('');
  }

  function renderNotes(obj, listId){
    const list=document.getElementById(listId);
    if(!obj.notes||!obj.notes.length){
      list.innerHTML=`<div style="color:var(--text-muted);font-size:.85rem;font-style:italic;padding:8px 0">Aucune note pour l'instant.</div>`;
      return;
    }
    list.innerHTML=obj.notes.map(n=>`<div class="note-item"><div class="note-meta">${n.date}</div><div class="note-body">${esc(n.text)}</div></div>`).join('');
  }

  function renderCallHistoryPanel(obj, listId, countId){
    const list=document.getElementById(listId);
    const count=document.getElementById(countId);
    const hist=obj.callHistory||[];
    if(count) count.textContent=hist.length>0?hist.length:'';
    if(!hist.length){
      list.innerHTML=`<div style="color:var(--text-muted);font-size:.82rem;font-style:italic;padding:6px 0">Aucun call archivé.</div>`;
      return;
    }
    list.innerHTML=[...hist].reverse().map(h=>`
      <div class="call-history-item">
        <div class="call-history-date">${h.date}</div>
        <div class="call-history-note">${esc(h.note||'—')}</div>
      </div>`).join('');
  }

  /* ── RÉSEAUX (liste dynamique) ── */
  function renderReseauxList(containerId, arr, isClient){
    const container=document.getElementById(containerId);
    if(!container) return;
    container.innerHTML='';
    const list=arr&&arr.length>0?arr:[];
    list.forEach((val,idx)=>{ container.appendChild(makeReseauItem(val, idx, containerId, isClient)); });
  }

  function makeReseauItem(val, idx, containerId, isClient){
    const div=document.createElement('div');
    div.className='reseau-item';
    const input=document.createElement('input');
    input.type='text';
    input.placeholder='ex : https://instagram.com/…';
    input.value=val||'';
    input.addEventListener('change', ()=>{ saveReseaux(containerId, isClient); });
    input.addEventListener('input',  ()=>{ saveReseaux(containerId, isClient); });

    const openBtn=document.createElement('a');
    openBtn.className='btn-action-icon';
    openBtn.href=val||'#';
    openBtn.target='_blank';
    openBtn.title='Ouvrir';
    openBtn.style.opacity=val?'1':'0.35';
    openBtn.style.pointerEvents=val?'auto':'none';
    openBtn.innerHTML=`<svg viewBox="0 0 24 24"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
    input.addEventListener('input', ()=>{
      const url=input.value.trim();
      openBtn.href=url||'#';
      openBtn.style.opacity=url?'1':'0.35';
      openBtn.style.pointerEvents=url?'auto':'none';
    });

    const delBtn=document.createElement('button');
    delBtn.className='btn-reseau-del';
    delBtn.title='Supprimer';
    delBtn.innerHTML=`<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    delBtn.addEventListener('click', ()=>{
      div.remove();
      saveReseaux(containerId, isClient);
    });

    div.appendChild(input);
    div.appendChild(openBtn);
    div.appendChild(delBtn);
    return div;
  }

  function addReseauLine(containerId, isClient){
    const container=document.getElementById(containerId);
    if(!container) return;
    const idx=container.children.length;
    container.appendChild(makeReseauItem('', idx, containerId, isClient));
  }

  function saveReseaux(containerId, isClient){
    const container=document.getElementById(containerId);
    if(!container) return;
    const values=[...container.querySelectorAll('input')].map(i=>i.value.trim()).filter(Boolean);
    if(isClient){
      const c=getC(curCId); if(!c) return;
      c.reseaux=values; saveC();
    } else {
      const p=getP(curPId); if(!p) return;
      p.reseaux=values; saveP();
    }
  }
  /* ── Modale maquette ── */
  function openMaquetteModal(type){
    let data='';
    if(type==='p'){ const p=getP(curPId); data=p?p.maquetteData:''; }
    else          { const c=getC(curCId); data=c?c.projetMaquetteData:''; }
    if(!data) return;
    document.getElementById('maquette-modal-img').src=data;
    document.getElementById('maquette-modal').style.display='grid';
  }
  function closeMaquetteModal(){
    document.getElementById('maquette-modal').style.display='none';
    document.getElementById('maquette-modal-img').src='';
  }

  let toastTO=null;
  function showToast(msg,type='success'){
    document.querySelector('.toast')?.remove();
    const t=document.createElement('div');
    t.className=`toast ${type}`;
    t.innerHTML=`<span class="toast-dot"></span>${msg}`;
    document.body.appendChild(t);
    if(toastTO) clearTimeout(toastTO);
    toastTO=setTimeout(()=>t.remove(),2600);
  }
  let debTO=null;
  function showToastDebounced(msg,type){ clearTimeout(debTO); debTO=setTimeout(()=>showToast(msg,type),800); }

  /* ── Confirm dialog ── */
  function confirm_(title,msg,onOk){
    const o=document.createElement('div'); o.className='dialog-overlay';
    o.innerHTML=`<div class="dialog-box"><h3>${title}</h3><p>${msg}</p>
      <div class="dialog-actions">
        <button class="btn-secondary" id="dlg-c">Annuler</button>
        <button class="btn-danger" id="dlg-ok">Supprimer</button>
      </div></div>`;
    document.body.appendChild(o);
    o.querySelector('#dlg-c').onclick=()=>o.remove();
    o.querySelector('#dlg-ok').onclick=()=>{ o.remove(); onOk(); };
    o.addEventListener('click',e=>{ if(e.target===o) o.remove(); });
  }

  /* ── Init ── */
  function init(){ load(); renderDashboard(); }
  document.addEventListener('DOMContentLoaded',init);

  return {
    openDrawer, closeDrawer, switchModule,
    toggleAccordion, toggleCallHistory,
    // Prospections
    showView, saveProspect, cancelForm,
    openFiche, updateStatut, updateField,
    handleProspectFile, handleProspectMaquette, archiveCall, addNote, deleteProspect,
    toggleFilter, clearFilter,
    // Clients
    showClientView, saveClient,
    openClientFiche, updateClientStatut, updateClientField,
    archiveClientCall, addClientNote, handleDevisPdf, handleClientMaquette, deleteClient,
    toggleClientFilter, clearClientFilter,
    // Maquette
    openMaquetteModal, closeMaquetteModal,
    // Export/Import
    exportData, openImportModal, closeImportModal, handleImportFile, confirmImport,
  };
})();
