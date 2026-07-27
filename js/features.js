// js/features.js
// Module: features (phone, memories jouables, partner)
// S'appuie sur les globals définis dans js/main.js (notebook, CHARACTERS, gameState, audio, etc.)

/* exported initFeatures */

// Phone system (UI + storage)
const Phone = (function(){
  const STORAGE_KEY = 'echoes_phone';
  let data = { messages: [] };
  function load(){ try{ const raw = localStorage.getItem(STORAGE_KEY); if(raw) data = JSON.parse(raw); }catch(e){} }
  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }catch(e){} }
  function addMessage(from, text){ const msg = { id: Date.now(), from, text, time: new Date().toISOString() }; data.messages.unshift(msg); save(); render(); }
  function takePhoto(note){ // simulated photo
    addMessage('PH', 'Photo: '+(note||'capture')); }
  function render(){ const container = document.getElementById('phone-messages'); if(!container) return; container.innerHTML = ''; data.messages.forEach(m=>{ const div = document.createElement('div'); div.className = 'phone-msg'; div.innerHTML = `<div style="font-size:11px; color:var(--text-dim);">${m.from} • ${new Date(m.time).toLocaleTimeString()}</div><div style="margin-top:4px;">${m.text}</div>`; container.appendChild(div); }); }
  function open(){ const el = document.getElementById('phone-overlay'); if(el) el.classList.add('visible'); render(); }
  function close(){ const el = document.getElementById('phone-overlay'); if(el) el.classList.remove('visible'); }
  function toggle(){ const el = document.getElementById('phone-overlay'); if(!el) return; if(el.classList.contains('visible')) close(); else open(); }
  load();
  return { open, close, toggle, addMessage, takePhoto, getData: ()=>data };
})();

// Memories system
const Memories = (function(){
  const played = {}; // track which memories played per character
  const memoryList = [];

  function registerMemory(id, meta){ memoryList.push({ id, meta }); }

  function checkAndTrigger(){ // scan characters for trust >= 80
    Object.entries(CHARACTERS).forEach(([id,char])=>{
      if(char.trust >= 80 && !played[id]){
        played[id] = true;
        // add memory to phone as unlocked
        Phone.addMessage('SOUVENIR', `Souvenir débloqué : ${char.name}`);
        // play memory directly
        playMemoryFor(id, char);
      }
    });
  }

  function playMemoryFor(id, char){ const overlay = document.getElementById('memory-overlay'); const canvas = document.getElementById('memory-canvas'); if(!overlay || !canvas) return; overlay.classList.add('visible'); // simple visual: display char name + subtle animation
    const ctx = canvas.getContext('2d'); canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; let t=0; function frame(){ ctx.fillStyle = '#070707'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle = '#c4a878'; ctx.font = '26px monospace'; ctx.textAlign = 'center'; ctx.fillText(`Souvenir — ${char.name}`, canvas.width/2, 60); // animate some circles
      for(let i=0;i<6;i++){ const x = (canvas.width/2) + Math.sin(t/20 + i)*80; const y = 140 + i*30; ctx.globalAlpha = 0.12 + 0.02*i; ctx.beginPath(); ctx.arc(x, y, 40 - i*4, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1; }
      t++; anim = requestAnimationFrame(frame);
    }
    let anim = requestAnimationFrame(frame);
    const closeBtn = document.getElementById('memory-close'); const onClose = ()=>{ cancelAnimationFrame(anim); overlay.classList.remove('visible'); closeBtn.removeEventListener('click', onClose); };
    closeBtn.addEventListener('click', onClose);
  }

  return { registerMemory, checkAndTrigger, playMemoryFor };
})();

// Partner (Ben/Eden) simple AI
const Partner = (function(){
  const partner = { name: 'Ben', style: 'Empathique', mood: 50 };
  function openPanel(){ const p = document.getElementById('partner-panel'); if(!p) return; p.classList.add('visible'); document.getElementById('partner-name').textContent = partner.name; document.getElementById('partner-text').textContent = `Prêt à analyser. Style : ${partner.style}`; }
  function closePanel(){ const p = document.getElementById('partner-panel'); if(!p) return; p.classList.remove('visible'); }
  function reactToChoice(choiceType){ // simple heuristics
    if(choiceType === 'empathy'){ partner.mood += 6; } else if(choiceType === 'logic'){ partner.mood -= 4; } else if(choiceType === 'shadow'){ partner.mood += 2; }
    partner.mood = Math.max(0,Math.min(100,partner.mood)); openPanel(); setTimeout(closePanel,1500);
  }
  return { partner, openPanel, reactToChoice };
})();

// Integration hooks
function initFeatures(){ // bind phone button (we add keyboard P too)
  const phoneBtn = document.getElementById('notebook-btn'); if(phoneBtn){ // shift-click opens phone instead of notebook
    phoneBtn.addEventListener('contextmenu', (e)=>{ e.preventDefault(); Phone.toggle(); });
  }
  // keyboard
  window.addEventListener('keydown', (e)=>{
    if(e.key === 'p' || e.key === 'P') { Phone.toggle(); }
    if(e.key === 'm' || e.key === 'M') { // open memories list (if any)
      // trigger check for memories
      Memories.checkAndTrigger(); }
    if(e.key === '1') changeScene('street'); if(e.key === '2') changeScene('cafe'); if(e.key === '3') changeScene('park');
  });

  // actions
  const compose = document.getElementById('phone-compose'); if(compose) compose.addEventListener('click', ()=>{ const text = prompt('Composer un message :'); if(text) Phone.addMessage('MOI', text); });
  const camera = document.getElementById('phone-camera'); if(camera) camera.addEventListener('click', ()=>{ const note = prompt('Note pour la photo :'); Phone.takePhoto(note); });

  // hook into dialogue choices to let partner react (override handleChoice)
  const originalHandle = window.handleChoice;
  if(originalHandle){ window.handleChoice = function(actionId){ const curNPC = gameState.currentNPC; originalHandle(actionId); // after handling, notify partner and memories
      Partner.reactToChoice(actionId === 'empathy_spider' ? 'empathy' : actionId === 'logic' ? 'logic' : (actionId.indexOf('empathy')===0?'empathy':'shadow'));
      Memories.checkAndTrigger();
  }; }

  // expose for debugging
  window.Phone = Phone; window.Memories = Memories; window.Partner = Partner;
}

initFeatures();
