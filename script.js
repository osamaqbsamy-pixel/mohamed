(function(){
  "use strict";

  /* ---------- Storage (localStorage with safe fallback) ---------- */
  var KEY = "anchor-demo-v1";
  var memoryStore = null;

  // Declared before load() so stored data can be validated against it.
  var MOODS = [
    {k:"great",   e:"😄", t:"Great"},
    {k:"good",    e:"🙂", t:"Good"},
    {k:"okay",    e:"😐", t:"Okay"},
    {k:"low",     e:"😔", t:"Low"},
    {k:"stressed",e:"😣", t:"Stressed"}
  ];
  function moodOf(k){ return MOODS.filter(function(m){return m.k===k;})[0]; }

  function todayStr(){
    var d = new Date();
    return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  }
  function uid(){ return "id"+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4); }

  function defaults(){
    return {
      name: "Alex",
      moods: [],
      meds: [
        {id:uid(), name:"Vitamin D",  dose:"1 tablet",  time:"08:00", taken:false, reminder:true},
        {id:uid(), name:"Allergy relief (sample)", dose:"10 mg", time:"13:00", taken:false, reminder:true},
        {id:uid(), name:"Magnesium",  dose:"2 capsules", time:"21:00", taken:false, reminder:true}
      ],
      medDate: todayStr(),
      contacts: [
        {id:uid(), name:"Jamie (Sister)", phone:"555-0101"},
        {id:uid(), name:"Sam (Friend)",   phone:"555-0102"}
      ],
      zones: [
        {id:"home", name:"Home", icon:"🏡"},
        {id:"work", name:"Work", icon:"🏢"},
        {id:"park", name:"Neighborhood Park", icon:"🌳"}
      ],
      zone: "home",
      inside: true,
      sharing: true,
      sosLog: []
    };
  }

  function isStr(v){ return typeof v === "string"; }
  function cleanId(v){ return (isStr(v) && /^[\w-]+$/.test(v)) ? v : uid(); }

  // Validate saved data so corrupted or edited storage can never crash the app.
  function sanitize(base, s){
    var out = base;
    if(isStr(s.name) && s.name.trim()) out.name = s.name.trim().slice(0,24);
    if(Array.isArray(s.moods)){
      out.moods = s.moods.filter(function(m){
        return m && moodOf(m.mood) && typeof m.ts === "number";
      }).map(function(m){
        return {mood:m.mood, note:isStr(m.note)?m.note.slice(0,200):"", ts:m.ts, date:isStr(m.date)?m.date:todayStr()};
      }).slice(0,60);
    }
    if(Array.isArray(s.meds)){
      out.meds = s.meds.filter(function(m){
        return m && isStr(m.name) && m.name.trim() && isStr(m.time) && /^\d{2}:\d{2}$/.test(m.time);
      }).map(function(m){
        return {id:cleanId(m.id), name:m.name.slice(0,40), dose:(isStr(m.dose)&&m.dose)?m.dose.slice(0,30):"1 dose",
                time:m.time, taken:m.taken===true, reminder:m.reminder!==false};
      });
    }
    // Missing date => treated as an old day, so "taken" marks reset safely.
    out.medDate = isStr(s.medDate) ? s.medDate : "";
    if(Array.isArray(s.contacts)){
      out.contacts = s.contacts.filter(function(c){
        return c && isStr(c.name) && c.name.trim() && isStr(c.phone) && c.phone.trim();
      }).map(function(c){
        return {id:cleanId(c.id), name:c.name.slice(0,40), phone:c.phone.slice(0,25)};
      });
    }
    if(isStr(s.zone) && out.zones.some(function(z){ return z.id===s.zone; })) out.zone = s.zone;
    if(typeof s.inside === "boolean") out.inside = s.inside;
    if(typeof s.sharing === "boolean") out.sharing = s.sharing;
    if(Array.isArray(s.sosLog)){
      out.sosLog = s.sosLog.filter(function(l){
        return l && typeof l.ts === "number" && isStr(l.text);
      }).slice(0,20);
    }
    return out;
  }

  function load(){
    var saved = null;
    try{
      var raw = localStorage.getItem(KEY);
      if(raw) saved = JSON.parse(raw);
    }catch(e){ saved = null; }
    if(!saved || typeof saved !== "object" || Array.isArray(saved)) return defaults();
    return sanitize(defaults(), saved);
  }
  function save(){
    var s = JSON.stringify(state);
    try{ localStorage.setItem(KEY, s); }catch(e){ memoryStore = s; }
  }

  var state = load();

  // New day → reset "taken" checkmarks
  function dailyReset(){
    var t = todayStr();
    if(state.medDate !== t){
      state.meds.forEach(function(m){ m.taken = false; });
      state.medDate = t;
      save();
    }
  }
  dailyReset();

  /* ---------- Helpers ---------- */
  function esc(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function $(id){ return document.getElementById(id); }
  function nowMinutes(){ var d=new Date(); return d.getHours()*60+d.getMinutes(); }
  function toMin(t){ var p=(t||"00:00").split(":"); return (+p[0])*60+(+p[1]); }
  function fmtTime(t){
    var p=t.split(":"), h=+p[0], m=p[1];
    var ap = h>=12?"PM":"AM"; h = h%12 || 12;
    return h+":"+m+" "+ap;
  }
  function fmtStamp(ts){
    var d=new Date(ts);
    return d.toLocaleDateString(undefined,{month:"short",day:"numeric"})+" · "+
           d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
  }
  function greeting(){
    var h=new Date().getHours();
    return h<12?"Good morning":h<18?"Good afternoon":"Good evening";
  }
  var toastTimer;
  function toast(msg){
    var t=$("toast"); t.textContent=msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(function(){ t.classList.remove("show"); },2600);
  }

  function medStatus(m){
    if(m.taken) return "taken";
    return toMin(m.time) <= nowMinutes() ? "due" : "upcoming";
  }
  function dueMeds(){
    return state.meds.filter(function(m){ return m.reminder && medStatus(m)==="due"; });
  }
  function latestMood(){
    var t=todayStr();
    for(var i=0;i<state.moods.length;i++){
      if(state.moods[i].date===t) return state.moods[i];
    }
    return null;
  }

  /* ---------- Navigation ---------- */
  var current = "home";
  var draftMood = null;

  function go(view){
    current = view;
    document.querySelectorAll(".view").forEach(function(v){ v.classList.remove("active"); });
    $("view-"+view).classList.add("active");
    document.querySelectorAll("nav button").forEach(function(b){
      var on = b.getAttribute("data-go")===view;
      b.classList.toggle("active", on);
      if(on) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current");
    });
    render(view);
    window.scrollTo({top:0,behavior:"smooth"});
  }

  /* ---------- Renderers ---------- */
  function renderHome(){
    var taken = state.meds.filter(function(m){return m.taken;}).length;
    var total = state.meds.length;
    var due = dueMeds();
    var zone = state.zones.filter(function(z){return z.id===state.zone;})[0];
    var mood = latestMood();
    var attn = due.length>0 || !state.inside;

    var headline = !state.inside ? "You're outside your safe area"
                 : due.length>0 ? "A medication reminder is waiting"
                 : "Everything looks calm today";

    var html = "";
    html += '<h1>'+greeting()+', '+esc(state.name)+' 👋</h1>';
    html += '<p class="sub">Here\'s your day at a glance. <button class="link" data-action="rename">Change name</button></p>';

    html += '<div class="hero'+(attn?' attn':'')+'">';
    html +=   '<div class="small" style="opacity:.85;font-weight:600">TODAY\'S STATUS</div>';
    html +=   '<div class="big">'+(attn?'⚠️ ':'✅ ')+headline+'</div>';
    html +=   '<div class="chips">';
    html +=     '<span class="chip">'+(mood?moodOf(mood.mood).e+' '+moodOf(mood.mood).t:'😶 No check-in yet')+'</span>';
    html +=     '<span class="chip">💊 '+taken+'/'+total+' doses</span>';
    html +=     '<span class="chip">📍 '+(state.inside?'Inside ':'Outside ')+esc(zone?zone.name:'zone')+'</span>';
    html +=     '<span class="chip">👥 '+state.contacts.length+' contacts</span>';
    html +=   '</div>';
    html += '</div>';

    if(due.length){
      html += '<div class="banner">⏰ Due now: '+due.map(function(m){return esc(m.name)+' ('+fmtTime(m.time)+')';}).join(', ')+'</div>';
    }

    html += '<div class="quick">';
    html +=   '<button data-go="status"><div class="qi" style="background:var(--teal-soft)">😊</div><b>Daily check-in</b><span class="m">'+(mood?'Update your mood':'How are you feeling?')+'</span></button>';
    html +=   '<button data-go="meds"><div class="qi" style="background:var(--blue-soft)">💊</div><b>Medications</b><span class="m">'+(total-taken)+' still to take</span></button>';
    html +=   '<button data-go="location"><div class="qi" style="background:var(--teal-soft)">📍</div><b>Live location</b><span class="m">'+(state.inside?'Safe area OK':'Outside zone')+'</span></button>';
    html +=   '<button data-go="sos"><div class="qi" style="background:var(--danger-soft)">🆘</div><b>Emergency</b><span class="m">Contacts &amp; SOS</span></button>';
    html += '</div>';

    html += '<div class="disclaimer"><b>Demo app:</b> Anchor uses sample data only. It does not monitor your health, track real location, or contact emergency services. In an emergency, call your local emergency number.</div>';
    $("view-home").innerHTML = html;
  }

  function renderStatus(){
    var html = '<h2>Daily Status</h2><p class="sub">Check in with yourself. Your entries are saved on this device only.</p>';
    html += '<div class="card"><h3>How are you feeling right now?</h3>';
    html += '<div class="moods">';
    MOODS.forEach(function(m){
      html += '<button class="mood'+(draftMood===m.k?' sel':'')+'" data-action="pickmood" data-id="'+m.k+'"><span class="e">'+m.e+'</span><span class="t">'+m.t+'</span></button>';
    });
    html += '</div>';
    html += '<label class="lbl" for="moodNote">Add a note (optional)</label>';
    html += '<textarea id="moodNote" placeholder="Anything on your mind today?"></textarea>';
    html += '<div style="margin-top:12px"><button class="btn full" data-action="savemood">Save check-in</button></div>';
    html += '</div>';

    html += '<div class="card"><div class="row between"><h3>Recent check-ins</h3>';
    if(state.moods.length) html += '<button class="link" data-action="clearmoods">Clear all</button>';
    html += '</div>';
    if(!state.moods.length){
      html += '<div class="empty">No check-ins yet. Pick a mood above to start.</div>';
    } else {
      state.moods.slice(0,7).forEach(function(e){
        var m = moodOf(e.mood);
        html += '<div class="hist-item"><span class="e">'+m.e+'</span><div class="grow"><b>'+m.t+'</b><div class="muted">'+fmtStamp(e.ts)+'</div>'+(e.note?'<div class="small" style="margin-top:4px">'+esc(e.note)+'</div>':'')+'</div></div>';
      });
    }
    html += '</div>';
    $("view-status").innerHTML = html;
  }

  function renderMeds(){
    var taken = state.meds.filter(function(m){return m.taken;}).length;
    var total = state.meds.length;
    var pct = total ? Math.round(taken/total*100) : 0;
    var sorted = state.meds.slice().sort(function(a,b){ return toMin(a.time)-toMin(b.time); });

    var html = '<h2>Medications</h2><p class="sub">Sample reminders only. Always follow your doctor\'s or pharmacist\'s instructions.</p>';
    var due = dueMeds();
    if(due.length){
      html += '<div class="banner">⏰ Reminder: '+due.map(function(m){return esc(m.name);}).join(', ')+' ‒ time to take it!</div>';
    }

    html += '<div class="card"><div class="row between"><h3>Today\'s doses</h3><span class="muted">'+taken+' of '+total+' taken</span></div>';
    html += '<div class="progress"><div style="width:'+pct+'%"></div></div>';
    if(!sorted.length) html += '<div class="empty">No medications yet. Add one below.</div>';
    sorted.forEach(function(m){
      var st = medStatus(m);
      var tag = st==="taken" ? '<span class="tag ok">Taken</span>' : st==="due" ? '<span class="tag due">Due now</span>' : '<span class="tag up">Upcoming</span>';
      html += '<div class="med'+(m.taken?' done':'')+'">';
      html +=   '<button class="check'+(m.taken?' on':'')+'" data-action="toggledose" data-id="'+m.id+'" aria-label="Mark taken">'+(m.taken?'✓':'')+'</button>';
      html +=   '<div class="grow"><div class="mname"><b>'+esc(m.name)+'</b></div><div class="muted">'+esc(m.dose)+' · '+fmtTime(m.time)+'</div></div>';
      html +=   tag;
      html +=   '<button class="switch'+(m.reminder?' on':'')+'" data-action="togglerem" data-id="'+m.id+'" aria-label="Toggle reminder" title="Reminder on/off"></button>';
      html +=   '<button class="icon-btn" data-action="delmed" data-id="'+m.id+'" aria-label="Delete">🗑</button>';
      html += '</div>';
    });
    html += '<div class="muted" style="margin-top:10px">Toggle = reminder on/off. Checkmarks reset each new day.</div>';
    html += '</div>';

    html += '<div class="card"><h3>Add a medication</h3>';
    html += '<label class="lbl" for="medName">Name</label><input type="text" id="medName" placeholder="e.g. Vitamin C" maxlength="40">';
    html += '<div class="form-grid"><div><label class="lbl" for="medDose">Dose</label><input type="text" id="medDose" placeholder="e.g. 1 tablet" maxlength="30"></div>';
    html += '<div><label class="lbl" for="medTime">Time</label><input type="time" id="medTime" value="09:00"></div></div>';
    html += '<div style="margin-top:12px"><button class="btn blue full" data-action="addmed">Add medication</button></div></div>';
    $("view-meds").innerHTML = html;
  }

  function mapSVG(){
    var x = state.inside ? 200 : 335;
    var y = state.inside ? 118 : 55;
    var zoneName = (state.zones.filter(function(z){return z.id===state.zone;})[0]||{}).name || "Safe area";
    return '' +
    '<svg viewBox="0 0 400 240" role="img" aria-label="Map placeholder">' +
      '<rect width="400" height="240" fill="#e6eee3"/>' +
      '<rect x="20" y="20" width="90" height="60" rx="10" fill="#d4e4cf"/>' +
      '<rect x="300" y="150" width="80" height="70" rx="10" fill="#d4e4cf"/>' +
      '<rect x="40" y="160" width="100" height="55" rx="10" fill="#cfe0e8"/>' +
      '<path d="M0 100 L400 130" stroke="#fff" stroke-width="14"/>' +
      '<path d="M130 0 L160 240" stroke="#fff" stroke-width="12"/>' +
      '<path d="M270 0 L250 240" stroke="#fff" stroke-width="10"/>' +
      '<path d="M0 190 L400 170" stroke="#f7f2e6" stroke-width="8"/>' +
      '<circle cx="200" cy="118" r="62" fill="rgba(31,138,138,.18)" stroke="#1f8a8a" stroke-width="2.5" stroke-dasharray="7 5"/>' +
      '<text x="200" y="196" text-anchor="middle" font-size="12" font-weight="700" fill="#146666" font-family="sans-serif">'+esc(zoneName)+' zone</text>' +
      '<g class="pin" style="transform:translate('+x+'px,'+y+'px)">' +
        '<circle r="16" fill="'+(state.inside?'rgba(47,111,179,.25)':'rgba(214,69,69,.25)')+'"/>' +
        '<circle r="8" fill="'+(state.inside?'#2f6fb3':'#d64545')+'" stroke="#fff" stroke-width="3"/>' +
      '</g>' +
      '<text x="12" y="232" font-size="10" fill="#6f7c83" font-family="sans-serif">Map placeholder – sample data</text>' +
    '</svg>';
  }

  function renderLocation(){
    var html = '<h2>Live Location</h2><p class="sub">A demo map with a simulated position. No real GPS is used.</p>';
    html += '<div class="card">';
    html += '<div class="map">'+mapSVG()+'</div>';
    html += '<div class="status-box '+(state.inside?'safe':'out')+'">';
    html +=   '<div style="font-size:28px">'+(state.inside?'🛡️':'⚠️')+'</div>';
    html +=   '<div><b>'+(state.inside?'Inside your safe area':'Outside your safe area')+'</b><div class="small">'+(state.inside?'Everything is as expected (simulated).':'Your trusted contacts would be notified (simulated).')+'</div></div>';
    html += '</div>';
    html += '<div class="form-grid" style="margin-top:12px">';
    html +=   '<button class="btn ghost" data-action="setinside" data-id="1">Simulate: arrive</button>';
    html +=   '<button class="btn ghost" data-action="setinside" data-id="0">Simulate: leave</button>';
    html += '</div></div>';

    html += '<div class="card"><h3 style="margin-bottom:10px">Safe areas</h3>';
    state.zones.forEach(function(z){
      html += '<button class="zone'+(state.zone===z.id?' sel':'')+'" data-action="pickzone" data-id="'+z.id+'"><span style="font-size:22px">'+z.icon+'</span><b class="grow">'+esc(z.name)+'</b>'+(state.zone===z.id?'<span class="tag ok">Active</span>':'')+'</button>';
    });
    html += '</div>';

    html += '<div class="card"><div class="row between"><div class="grow"><h3>Share location with contacts</h3><div class="muted">'+(state.sharing?'Sharing is ON (simulated)':'Sharing is OFF')+'</div></div>';
    html += '<button class="switch'+(state.sharing?' on':'')+'" data-action="togglesharing" aria-label="Toggle sharing"></button></div></div>';
    $("view-location").innerHTML = html;
  }

  function renderSOS(){
    var html = '<h2>Emergency</h2><p class="sub">Practice the SOS flow and keep your contacts handy.</p>';
    html += '<div class="card"><div class="sos-wrap"><button class="sos" data-action="sos">SOS</button>';
    html += '<p class="muted" style="margin-top:18px">Tap to start a 5-second countdown.<br><b>Demo only – no real alert is sent.</b></p></div></div>';

    html += '<div class="card"><h3 style="margin-bottom:4px">Emergency contacts</h3>';
    if(!state.contacts.length) html += '<div class="empty">No contacts yet. Add one below.</div>';
    state.contacts.forEach(function(c){
      var initials = c.name.trim().split(/\s+/).slice(0,2).map(function(w){return w[0]||"";}).join("").toUpperCase();
      html += '<div class="contact"><div class="avatar">'+esc(initials)+'</div><div class="grow"><b>'+esc(c.name)+'</b><div class="muted">'+esc(c.phone)+'</div></div>';
      html += '<a class="btn sm ghost" style="text-decoration:none" href="tel:'+esc(c.phone.replace(/[^\d+]/g,""))+'">📞 Call</a>';
      html += '<button class="icon-btn" data-action="delcontact" data-id="'+c.id+'" aria-label="Delete">🗑</button></div>';
    });
    html += '</div>';

    html += '<div class="card"><h3>Add a contact</h3>';
    html += '<label class="lbl" for="cName">Name</label><input type="text" id="cName" placeholder="e.g. Mom" maxlength="40">';
    html += '<label class="lbl" for="cPhone">Phone</label><input type="tel" id="cPhone" placeholder="e.g. 555-0123" maxlength="25">';
    html += '<div style="margin-top:12px"><button class="btn blue full" data-action="addcontact">Add contact</button></div></div>';

    html += '<div class="card"><div class="row between"><h3>SOS practice log</h3>'+(state.sosLog.length?'<button class="link" data-action="clearlog">Clear</button>':'')+'</div>';
    if(!state.sosLog.length) html += '<div class="empty">No practice runs yet.</div>';
    state.sosLog.slice(0,5).forEach(function(l){ html += '<div class="log-item">🔔 '+fmtStamp(l.ts)+' – '+esc(l.text)+'</div>'; });
    html += '</div>';

    html += '<div class="disclaimer"><b>Important:</b> This button does <u>not</u> call or message anyone. In a real emergency, dial your local emergency number (for example 911 in the US, 112 in Europe).</div>';
    html += '<div style="text-align:center;margin-top:14px"><button class="link" data-action="resetall">Reset all demo data</button></div>';
    $("view-sos").innerHTML = html;
  }

  function render(v){
    v = v || current;
    if(v==="home") renderHome();
    else if(v==="status") renderStatus();
    else if(v==="meds") renderMeds();
    else if(v==="location") renderLocation();
    else if(v==="sos") renderSOS();
  }

  /* ---------- SOS countdown ---------- */
  var sosTimer=null, sosLeft=5;
  function startSOS(){
    sosLeft=5; $("sosCount").textContent=sosLeft;
    $("sosCancel").textContent="Cancel";
    $("sosModal").classList.add("show");
    clearInterval(sosTimer);
    sosTimer=setInterval(function(){
      sosLeft--;
      if(sosLeft>0){ $("sosCount").textContent=sosLeft; return; }
      clearInterval(sosTimer); sosTimer=null;
      state.sosLog.unshift({ts:Date.now(), text:"Practice SOS sent to "+state.contacts.length+" contact(s) (simulated)"});
      state.sosLog = state.sosLog.slice(0,20);
      save();
      $("sosCount").textContent="✓";
      $("sosCancel").textContent="Close";
      toast("Practice SOS complete – nothing was really sent");
      if(current==="sos") renderSOS();
    },1000);
  }
  function closeSOS(){
    clearInterval(sosTimer); sosTimer=null;
    $("sosModal").classList.remove("show");
  }
  $("sosCancel").addEventListener("click", closeSOS);
  document.addEventListener("keydown", function(e){
    if(e.key==="Escape" && $("sosModal").classList.contains("show")) closeSOS();
  });

  /* ---------- Click handling (event delegation) ---------- */
  document.addEventListener("click", function(e){
    var navBtn = e.target.closest("[data-go]");
    if(navBtn){ go(navBtn.getAttribute("data-go")); return; }

    var el = e.target.closest("[data-action]");
    if(!el) return;
    var a = el.getAttribute("data-action");
    var id = el.getAttribute("data-id");

    if(a==="rename"){
      var n = prompt("What should Anchor call you?", state.name);
      if(n && n.trim()){ state.name=n.trim().slice(0,24); save(); render(); }
    }
    else if(a==="pickmood"){
      var note = $("moodNote") ? $("moodNote").value : "";
      draftMood = id; renderStatus();
      $("moodNote").value = note;
    }
    else if(a==="savemood"){
      if(!draftMood){ toast("Pick a mood first"); return; }
      state.moods.unshift({mood:draftMood, note:$("moodNote").value.trim().slice(0,200), ts:Date.now(), date:todayStr()});
      state.moods = state.moods.slice(0,60);
      draftMood=null; save(); renderStatus(); toast("Check-in saved ✓");
    }
    else if(a==="clearmoods"){
      if(confirm("Delete all check-ins?")){ state.moods=[]; save(); renderStatus(); }
    }
    else if(a==="toggledose"){
      var m = state.meds.filter(function(x){return x.id===id;})[0];
      if(m){ m.taken=!m.taken; save(); renderMeds(); toast(m.taken?"Marked as taken ✓":"Marked as not taken"); }
    }
    else if(a==="togglerem"){
      var m2 = state.meds.filter(function(x){return x.id===id;})[0];
      if(m2){ m2.reminder=!m2.reminder; save(); renderMeds(); toast(m2.reminder?"Reminder on":"Reminder off"); }
    }
    else if(a==="delmed"){
      if(confirm("Remove this medication?")){ state.meds=state.meds.filter(function(x){return x.id!==id;}); save(); renderMeds(); }
    }
    else if(a==="addmed"){
      var name=$("medName").value.trim(), dose=$("medDose").value.trim()||"1 dose", time=$("medTime").value;
      if(!name){ toast("Please enter a name"); return; }
      if(!/^\d{2}:\d{2}$/.test(time)){ toast("Please choose a valid time"); return; }
      state.meds.push({id:uid(), name:name, dose:dose, time:time, taken:false, reminder:true});
      save(); renderMeds(); toast("Medication added ✓");
    }
    else if(a==="setinside"){
      state.inside = (id==="1"); save(); renderLocation();
      toast(state.inside?"Simulated: arrived in safe area":"Simulated: left safe area");
    }
    else if(a==="pickzone"){
      state.zone=id; save(); renderLocation(); toast("Safe area updated");
    }
    else if(a==="togglesharing"){
      state.sharing=!state.sharing; save(); renderLocation();
    }
    else if(a==="sos"){ startSOS(); }
    else if(a==="delcontact"){
      if(confirm("Remove this contact?")){ state.contacts=state.contacts.filter(function(x){return x.id!==id;}); save(); renderSOS(); }
    }
    else if(a==="addcontact"){
      var cn=$("cName").value.trim(), cp=$("cPhone").value.trim();
      if(!cn || !cp){ toast("Enter a name and phone"); return; }
      var digits = cp.replace(/\D/g,"");
      if(!/^[+\d][\d\s\-().]*$/.test(cp) || digits.length<3 || digits.length>15){
        toast("Enter a valid phone number"); return;
      }
      state.contacts.push({id:uid(), name:cn, phone:cp});
      save(); renderSOS(); toast("Contact added ✓");
    }
    else if(a==="clearlog"){ state.sosLog=[]; save(); renderSOS(); }
    else if(a==="resetall"){
      if(confirm("Reset everything back to the sample data?")){
        state=defaults(); save(); draftMood=null; go("home"); toast("Demo data reset");
      }
    }
  });

  /* ---------- Reminder checker (runs every 30 seconds) ---------- */
  var notified = {};
  function checkReminders(){
    dailyReset();
    dueMeds().forEach(function(m){
      var key = todayStr()+m.id;
      if(!notified[key]){
        notified[key]=true;
        toast("⏰ Reminder: "+m.name+" ("+fmtTime(m.time)+")");
      }
    });
    // Refresh the screen, but never while the person is typing in a field
    var ae = document.activeElement;
    var typing = ae && (ae.tagName==="INPUT" || ae.tagName==="TEXTAREA");
    if(!typing && (current==="home" || current==="meds")) render();
  }
  setInterval(checkReminders, 30000);

  /* ---------- Start ---------- */
  go("home");
  setTimeout(checkReminders, 800);
})();
