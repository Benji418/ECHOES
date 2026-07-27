// js/main.js
// ECHOES - main bootstrap + modules consolidated for GitHub Pages (single-file modules)
// Commentaires en français pour maintenabilité

'use strict';

// -----------------------------
// AudioEngine (module audio)
// -----------------------------
class AudioEngine {
  constructor() { this.initialized = false; }
  init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain(); this.masterGain.gain.value = 0.5; this.masterGain.connect(this.ctx.destination);
      this.ambientGain = this.ctx.createGain(); this.ambientGain.gain.value = 0.3; this.ambientGain.connect(this.masterGain);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.6; this.sfxGain.connect(this.masterGain);
      this.initialized = true;
      this.startRain();
      this.startPiano();
    } catch (e) {
      console.warn('Audio non disponible', e);
    }
  }
  startRain() {
    if (!this.ctx) return;
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const rain = this.ctx.createBufferSource(); rain.buffer = noiseBuffer; rain.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600;
    const gain = this.ctx.createGain(); gain.gain.value = 0.15;
    rain.connect(filter); filter.connect(gain); gain.connect(this.ambientGain);
    rain.start();
  }
  startPiano() {
    if (!this.ctx) return;
    const notes = [261.63, 293.66, 329.63, 392.00, 440.00];
    setInterval(() => {
      if (Math.random() > 0.6 && this.initialized) this.playNote(notes[Math.floor(Math.random() * notes.length)]);
    }, 4000);
  }
  playNote(freq) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.08, this.ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 2.5);
    osc.connect(gain); gain.connect(this.ambientGain);
    osc.start(); osc.stop(this.ctx.currentTime + 2.5);
  }
  playSfx(type) {
    if (!this.initialized) return;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    if (type === 'click') {
      osc.type = 'sine'; osc.frequency.value = 800;
      gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    } else if (type === 'unlock') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(400, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(800, this.ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);
    } else if (type === 'shadow') {
      osc.type = 'triangle'; osc.frequency.setValueAtTime(300, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(150, this.ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
    } else if (type === 'door') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(200, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(100, this.ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
    }
    osc.connect(gain); gain.connect(this.sfxGain);
    osc.start(); osc.stop(this.ctx.currentTime + 0.6);
  }
}
const audio = new AudioEngine();

// -----------------------------
// Canvas & UI references
// -----------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth; canvas.height = window.innerHeight; ctx.imageSmoothingEnabled = false;
}
resize(); window.addEventListener('resize', resize);

// -----------------------------
// Monde (scenes) - inchangé mais complet
// -----------------------------
const SCENES = {
  street: { id: 'street', name: 'RUE PRINCIPALE', color: '#3a3a4a', bgColor: '#2a2a3a', floorColor: '#5a5a6a', exits: [ { x: 0.1, y: 0.5, target: 'cafe', label: '☕ CAFÉ' }, { x: 0.5, y: 0.1, target: 'emma_apt', label: '🏠 EMMA' }, { x: 0.9, y: 0.5, target: 'thomas_office', label: '🏢 THOMAS' }, { x: 0.5, y: 0.9, target: 'park', label: '🌳 PARC' } ], npcs: ['passerby'], objects: [ { id: 'mailbox', x: 0.3, y: 0.3, icon: '📮', hint: 'Une boîte aux lettres. Quelque chose dépasse...' } ], hiddenObjects: [ { id: 'ticket', x: 0.3, y: 0.3, radius: 20, evidenceId: 'ticket', hint: 'Un ticket dépasse de la boîte...' } ] },
  cafe: { id: 'cafe', name: 'CAFÉ "LE REFUGE"', color: '#8a5a3a', bgColor: '#2a1a10', floorColor: '#6b4a2a', exits: [ { x: 0.5, y: 0.95, target: 'street', label: '← RUE' } ], npcs: ['emma','thomas'], objects: [ { id: 'cup', x: 0.45, y: 0.5, icon: '☕', hint: 'Tasse brisée, café froid.' }, { id: 'phone', x: 0.55, y: 0.5, icon: '📱', hint: 'Téléphone retourné.' } ], hiddenObjects: [ { id: 'napkin', x: 0.5, y: 0.55, radius: 15, evidenceId: 'cup', hint: 'Serviette froissée sous la table...' } ] },
  emma_apt: { id: 'emma_apt', name: 'APPARTEMENT D\'EMMA', color: '#7a5a8a', bgColor: '#1a1020', floorColor: '#4a3a5a', exits: [ { x: 0.5, y: 0.95, target: 'street', label: '← RUE' } ], npcs: [], objects: [ { id: 'bed', x: 0.3, y: 0.4, icon: '🛏️', hint: 'Lit défait. Elle n\'a pas dormi.' }, { id: 'photos', x: 0.7, y: 0.3, icon: '🖼️', hint: 'Photos retournées contre le mur.' } ], hiddenObjects: [ { id: 'letter', x: 0.3, y: 0.45, radius: 18, evidenceId: 'letter', hint: 'Une lettre est glissée sous le matelas...' } ] },
  thomas_office: { id: 'thomas_office', name: 'BUREAU DE THOMAS', color: '#5a6a8a', bgColor: '#101a2a', floorColor: '#3a4a5a', exits: [ { x: 0.5, y: 0.95, target: 'street', label: '← RUE' } ], npcs: [], objects: [ { id: 'desk', x: 0.5, y: 0.4, icon: '🖥️', hint: 'Bureau en désordre. Documents éparpillés.' }, { id: 'calendar', x: 0.8, y: 0.3, icon: '📅', hint: 'Un rendez-vous est encerclé en rouge : "19h00".' } ], hiddenObjects: [] },
  park: { id: 'park', name: 'PARC MUNICIPAL', color: '#4a7a4a', bgColor: '#0a1a0a', floorColor: '#3a5a3a', exits: [ { x: 0.5, y: 0.05, target: 'street', label: '↑ RUE' } ], npcs: ['nora'], objects: [ { id: 'bench', x: 0.5, y: 0.5, icon: '🪑', hint: 'Un banc. Des mégots et un papier froissé.' } ], hiddenObjects: [] }
};

// -----------------------------
// Personnages (narrative module)
// -----------------------------
const CHARACTERS = {
  emma: { name: 'EMMA', color: '#7a5a8a', x: 0, y: 0, currentScene: 'cafe', schedule: {6:'emma_apt',9:'street',12:'cafe',18:'cafe',22:'emma_apt'}, trust:45, tension:30, emotion:{current:'neutral', intensity:0}, hiddenShadow:{id:'spider', revealed:false, trigger:'empathy_spider', text: "Elle frissonne soudainement, regardant un coin du plafond. 'Désolée... c'est stupide. Mais il y a une araignée là-bas. Je... je ne supporte pas ça depuis que je suis petite.'", effect:{trust:15,tension:-20,emotion:'relief',intensity:40}}, dialogues:{neutral:"Je... je ne sais pas. Je ne me souviens pas bien de ce matin.", relief:"C'est stupide, je sais. Mais parfois, les petites peurs sont plus fortes que le reste."} },
  thomas: { name: 'THOMAS', color: '#5a6a8a', x:0, y:0, currentScene:'cafe', schedule:{6:'thomas_office',9:'thomas_office',12:'cafe',18:'cafe',22:'thomas_office'}, trust:55, tension:25, emotion:{current:'neutral', intensity:0}, hiddenShadow:{id:'insomnia', revealed:false, trigger:'logic_insomnia', text: "Tu... tu remarques ça ? (Il baisse les yeux, ses épaules s'affaissent.) Oui. Je ne dors plus depuis des mois. Les cauchemars... Ce n'est pas à cause d'Emma. C'est à cause de moi. J'ai peur de m'endormir, peur des images. Je mens parce que j'ai honte.", effect:{trust:20,tension:-15,emotion:'shame',intensity:80}}, dialogues:{neutral:"Je vous l'ai dit, j'étais chez moi. Je ne me sens pas bien, c'est tout.", shame:"Je... je ne voulais pas que tu saches. C'est pathétique, je sais.", shadow_revealed:"Merci de ne pas me juger pour ça. Ça n'a rien à voir avec l'enquête, mais... ça me ronge."} },
  nora: { name:'NORA', color:'#4a8a6a', x:0, y:0, currentScene:'park', schedule:{6:'park',12:'street',18:'park',22:'emma_apt'}, trust:60, tension:20, emotion:{current:'neutral', intensity:0}, hiddenShadow:{id:'debt', revealed:false, trigger:'logic_debt', text: "(Elle serre son sac si fort que ses jointures blanchissent) Tu fouilles dans des choses qui ne te regardent pas. Mes dettes... c'est mon problème. Emma n'a rien à voir avec ça.", effect:{trust:-10,tension:40,emotion:'anger',intensity:70}}, dialogues:{neutral:"Emma était si heureuse ce matin... Je ne comprends pas.", anger:"QUI A OSÉ LUI FAIRE ÇA ?! (Sa voix monte, elle recule d'un pas)"} },
  passerby: { name:'PASSANT', color:'#6a6a6a', x:0, y:0, currentScene:'street', schedule:{0:'street'}, trust:50, tension:0, emotion:{current:'neutral', intensity:0}, hiddenShadow:null, dialogues:{neutral:"Désolé, je suis pressé. Je n'ai rien vu."} }
};

// -----------------------------
// CloudSystem (visual clouds)
// -----------------------------
class CloudSystem { constructor(){ this.clouds = []; } addCloud(data){ this.clouds.push({...data, x:data.x||100, y:data.y||100, opacity:0, targetOpacity:data.isHidden?0.3:0.9, links:data.links||[]}); } clear(){ this.clouds = []; } update(){ this.clouds.forEach(c=>{ if(c.opacity < c.targetOpacity) c.opacity += 0.02; c.y += Math.sin(Date.now()/800 + c.x)*0.15; }); } render(ctx){ this.clouds.forEach(c=>{ if(c.opacity <= 0.01) return; ctx.globalAlpha = c.opacity; ctx.fillStyle = c.color || '#2a2a3a'; ctx.strokeStyle = c.color ? '#fff' : '#888'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x, c.y, 18, 0, Math.PI*2); ctx.arc(c.x+12, c.y-4, 12, 0, Math.PI*2); ctx.arc(c.x-12, c.y-4, 12, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillText(c.icon||'💭', c.x, c.y+4); ctx.globalAlpha = 1; }); }}

// -----------------------------
// Notebook system (carnet)
// -----------------------------
const notebook = {
  indices: { cup:false, letter:false, phone:false, ticket:false },
  questions: { 'q-stressed': null },
  hypotheses: { 'hyp-nora': false },
  toggleIndice(id){
    this.indices[id] = !this.indices[id];
    const chk = document.getElementById(`chk-${id}`); if (chk) chk.textContent = this.indices[id] ? '✓' : '';
    const idx = document.getElementById(`idx-${id}`); if (idx) idx.classList.toggle('checked', this.indices[id]);
    audio.playSfx('click'); this.save();
    if (id === 'cup' && this.indices.cup){ setTimeout(()=>{ const q = document.getElementById('q-stressed'); if(q) q.style.display = 'block'; showFlash('NOUVELLE QUESTION DÉBLOQUÉE','flash-success'); audio.playSfx('unlock'); },500); }
  },
  answerQuestion(qId, answer){
    this.questions[qId] = answer;
    const el = document.getElementById(qId);
    if (el) el.innerHTML = `<span class="nb-item-title">✅ Emma était-elle stressée ?</span><div style="margin-top:4px; color:var(--success); font-weight:bold;">Réponse : ${answer ? 'Oui' : 'Non'}</div>`;
    audio.playSfx('unlock'); this.save();
    if (qId === 'q-stressed' && answer){ setTimeout(()=>{ const p = document.getElementById('idx-phone'); if(p) p.style.display = 'block'; const h = document.getElementById('hyp-nora'); if(h) h.style.display = 'block'; showFlash('LIEN ÉTABLI : Le message anonyme','flash-shadow'); audio.playSfx('shadow'); },800); }
  },
  validateHypothesis(id){
    if (this.hypotheses[id]) return;
    this.hypotheses[id] = true;
    const chk = document.getElementById(`chk-${id}`); if (chk) chk.textContent = '✓';
    const hypEl = document.getElementById(`hyp-${id.split('-')[1]}`); if (hypEl) hypEl.classList.add('checked');
    audio.playSfx('unlock'); showFlash('HYPOTHÈSE VALIDÉE','flash-shadow'); this.save();
    if (Object.values(this.hypotheses).filter(v=>v).length >= 1){ const fh = document.getElementById('final-hint'); if (fh) fh.classList.add('visible'); }
  },
  save(){ try{ localStorage.setItem('echoes_notebook', JSON.stringify({indices:this.indices,questions:this.questions,hypotheses:this.hypotheses})); }catch(e){}
  },
  load(){ try{ const raw = localStorage.getItem('echoes_notebook'); if(!raw) return; const data = JSON.parse(raw); this.indices = Object.assign(this.indices, data.indices||{}); this.questions = Object.assign(this.questions, data.questions||{}); this.hypotheses = Object.assign(this.hypotheses, data.hypotheses||{}); // reflect in DOM
    Object.keys(this.indices).forEach(id=>{ const chk = document.getElementById(`chk-${id}`); if (chk) chk.textContent = this.indices[id] ? '✓' : ''; const idx = document.getElementById(`idx-${id}`); if (idx) idx.classList.toggle('checked', this.indices[id]); if (this.indices[id]){ const el = document.getElementById(`idx-${id}`); if(el) el.style.display = 'block'; }});
    Object.keys(this.questions).forEach(q=>{ if(this.questions[q] !== null){ const el = document.getElementById(q); if(el) el.style.display = 'block'; const btns = el.querySelectorAll('.choice-btn'); /* keep as-is */ }});
    Object.keys(this.hypotheses).forEach(h=>{ if(this.hypotheses[h]){ const chk = document.getElementById(`chk-${h}`); if (chk) chk.textContent = '✓'; const hypEl = document.getElementById(`hyp-${h.split('-')[1]}`); if (hypEl) hypEl.classList.add('checked'); }});
  }catch(e){}
  }
};
window.notebook = notebook; // exposer globalement pour les onclick HTML

// -----------------------------
// Etat global
// -----------------------------
const gameState = { dialogueActive:false, observerMode:false, notebookOpen:false, currentNPC:null, currentScene:'street', clouds:new CloudSystem(), gameStarted:false, introActive:false, gameTime:18*60, transitioning:false };
const clouds = gameState.clouds; const player = { x:0,y:0 };

// -----------------------------
// Temps & PNJ
// -----------------------------
function updateGameTime(){ if(!gameState.gameStarted || gameState.introActive) return; gameState.gameTime += 0.5; if(gameState.gameTime >= 24*60) gameState.gameTime = 0; const hours = Math.floor(gameState.gameTime/60); const minutes = Math.floor(gameState.gameTime%60); const td = document.getElementById('time-display'); if(td) td.textContent = `${hours.toString().padStart(2,'0')}:${minutes.toString().padStart(2,'0')}`; Object.values(CHARACTERS).forEach(npc=>{ if(!npc.schedule) return; const scheduleKeys = Object.keys(npc.schedule).map(Number).sort((a,b)=>a-b); let targetScene = npc.schedule[scheduleKeys[0]] || npc.currentScene; for(const hour of scheduleKeys){ if(hours >= hour) targetScene = npc.schedule[hour]; } npc.currentScene = targetScene; }); }

function updateNPCPositions(){ const scene = SCENES[gameState.currentScene]; const npcsInScene = Object.entries(CHARACTERS).filter(([id,npc])=> npc.currentScene === gameState.currentScene); npcsInScene.forEach(([id,npc], index)=>{ const spacing = 1/(npcsInScene.length+1); npc.x = canvas.width*(spacing*(index+1)); npc.y = canvas.height*0.5; }); }

// -----------------------------
// Changement de scène
// -----------------------------
function changeScene(sceneId){ if(gameState.transitioning) return; gameState.transitioning = true; const overlay = document.getElementById('transition-overlay'); if(overlay) overlay.classList.add('active'); audio.playSfx('door'); setTimeout(()=>{ gameState.currentScene = sceneId; const scene = SCENES[sceneId]; const ln = document.getElementById('location-name'); if(ln) ln.textContent = scene.name; player.x = canvas.width/2; player.y = canvas.height*0.75; clouds.clear(); updateNPCPositions(); updateMinimap(); setTimeout(()=>{ if(overlay) overlay.classList.remove('active'); gameState.transitioning = false; },500); },500); }
window.changeScene = changeScene;

// -----------------------------
// Mini-map
// -----------------------------
function updateMinimap(){ try{ minimapCtx.fillStyle = '#0a0808'; minimapCtx.fillRect(0,0,100,100); const positions = { street:{x:50,y:50}, cafe:{x:20,y:50}, emma_apt:{x:50,y:20}, thomas_office:{x:80,y:50}, park:{x:50,y:80} }; minimapCtx.strokeStyle = '#4a3828'; minimapCtx.lineWidth = 1; Object.entries(SCENES).forEach(([id,scene])=>{ scene.exits.forEach(exit=>{ minimapCtx.beginPath(); minimapCtx.moveTo(positions[id].x,positions[id].y); minimapCtx.lineTo(positions[exit.target].x,positions[exit.target].y); minimapCtx.stroke(); }); }); Object.entries(positions).forEach(([id,pos])=>{ minimapCtx.fillStyle = id === gameState.currentScene ? '#d4a574' : SCENES[id].color; minimapCtx.fillRect(pos.x-6,pos.y-6,12,12); minimapCtx.strokeStyle = '#000'; minimapCtx.lineWidth = 1; minimapCtx.strokeRect(pos.x-6,pos.y-6,12,12); }); if(Math.floor(Date.now()/500)%2 === 0){ minimapCtx.fillStyle = '#ff4a4a'; const pos = positions[gameState.currentScene]; minimapCtx.fillRect(pos.x-2,pos.y-2,4,4); } }catch(e){ console.warn(e); } }

// -----------------------------
// Intro & typewriter
// -----------------------------
function startGame(){ audio.init(); const title = document.getElementById('title-screen'); if(title) title.classList.add('hidden'); setTimeout(()=> showIntro(), 1000); }
window.startGame = startGame;

function showIntro(){ gameState.introActive = true; const overlay = document.getElementById('intro-overlay'); if(overlay) overlay.classList.add('active'); const text = "Les humains mentent rarement sans raison.\n\nVotre rôle n'est pas de juger, mais de comprendre.\n\nAffaire : Le Café à 19h.\nQuartier : Une petite ville, un mardi pluvieux.\n\nVous êtes invité à écouter des âmes. Parfois la vérité factuelle est simple ; parfois elle est un tissu de peurs, d'amour, de dette et d'erreurs.\n\nCommencez par parler aux personnes présentes au café. Observez. Ne présumez pas.\n\n(La pluie tombe toujours.)"; typeWriter(text,'typewriter-text', ()=>{}); }

function skipIntro(){ if(!gameState.introActive) return; gameState.introActive = false; gameState.gameStarted = true; const overlay = document.getElementById('intro-overlay'); if(overlay) overlay.classList.remove('active'); const elems = ['location-bar','status-panel','mode-indicator','notebook-btn','minimap']; elems.forEach(id=>{ const e = document.getElementById(id); if(e) e.classList.add('visible'); }); updateNPCPositions(); updateMinimap(); notebook.load(); if(!window.gameLoopRunning){ window.gameLoopRunning = true; setInterval(updateGameTime,1000); setInterval(updateMinimap,1000); loop(); } }
window.skipIntro = skipIntro;

function typeWriter(text, elementId, callback){ const el = document.getElementById(elementId); if(!el) { if(callback) callback(); return; } el.innerHTML = ''; let i=0; function type(){ if(i < text.length){ if(text.charAt(i) === '\n') el.innerHTML += '<br>'; else el.innerHTML += text.charAt(i); i++; setTimeout(type,30); } else if(callback) callback(); } type(); }

// Bind A button to skip intro / interact
const btnA = document.getElementById('btn-a'); const btnB = document.getElementById('btn-b'); if(btnA){ btnA.addEventListener('click', ()=>{ if(gameState.introActive) skipIntro(); else if(gameState.dialogueActive) closeDialogue(); else { /* primary action placeholder */ } }); }
if(btnB){ btnB.addEventListener('click', ()=>{ /* secondary action placeholder */ }); }

// Notebook open/close
const notebookBtn = document.getElementById('notebook-btn'); const notebookOverlay = document.getElementById('notebook-overlay'); const nbClose = document.getElementById('nb-close'); if(notebookBtn){ notebookBtn.addEventListener('click', ()=>{ gameState.notebookOpen = !gameState.notebookOpen; if(gameState.notebookOpen){ notebookOverlay.classList.add('active'); } else { notebookOverlay.classList.remove('active'); } }); }
if(nbClose){ nbClose.addEventListener('click', ()=>{ gameState.notebookOpen = false; notebookOverlay.classList.remove('active'); audio.playSfx('click'); }); }

// Tabs inside notebook
document.querySelectorAll('.nb-tab').forEach(tab=>{ tab.addEventListener('click', (e)=>{ document.querySelectorAll('.nb-tab').forEach(t=>t.classList.remove('active')); document.querySelectorAll('.nb-panel').forEach(p=>p.classList.remove('active')); tab.classList.add('active'); const panel = document.getElementById('panel-'+tab.dataset.tab); if(panel) panel.classList.add('active'); audio.playSfx('click'); }); });

// -----------------------------
// Dialogue system
// -----------------------------
function startDialogue(npcId){ if(gameState.introActive){ skipIntro(); return; } gameState.dialogueActive = true; gameState.currentNPC = npcId; const dialog = document.getElementById('dialogue-box'); if(dialog) dialog.classList.add('active'); const status = document.getElementById('status-name'); if(status) status.textContent = CHARACTERS[npcId].name; updateMeters(); renderDialogue(); }
window.startDialogue = startDialogue;

function closeDialogue(){ gameState.dialogueActive = false; gameState.currentNPC = null; const dialog = document.getElementById('dialogue-box'); if(dialog) dialog.classList.remove('active'); }
window.closeDialogue = closeDialogue;

function renderDialogue(){ const npc = CHARACTERS[gameState.currentNPC]; if(!npc) return; const textEl = document.getElementById('dialogue-text'); const choicesEl = document.getElementById('choices'); document.getElementById('npc-name').textContent = npc.name; let text = ''; if(gameState.currentNPC === 'thomas'){ if(npc.hiddenShadow.revealed) text = npc.dialogues.shadow_revealed || npc.dialogues.shadow_revealed || npc.dialogues.neutral; else if(npc.emotion.current === 'shame') text = npc.dialogues.shame; else text = npc.dialogues.neutral; } else if(gameState.currentNPC === 'emma'){ text = npc.hiddenShadow.revealed ? npc.dialogues.relief : npc.dialogues.neutral; } else if(gameState.currentNPC === 'nora'){ text = npc.emotion.current === 'anger' ? npc.dialogues.anger : npc.dialogues.neutral; } else text = npc.dialogues.neutral; const effects = npc.emotion.current === 'shame' ? {maxWords:6} : {maxWords:20}; const words = text.split(' '); if(words.length > effects.maxWords) text = words.slice(0,effects.maxWords).join(' ') + '...'; if(textEl) textEl.textContent = text; choicesEl.innerHTML = ''; if(gameState.currentNPC === 'thomas'){ if(!npc.hiddenShadow.revealed){ addChoice('🧠 LOGIQUE','tag-logic','Votre alibi ne tient pas.','logic'); addChoice('🔍 OBSERVATION','tag-shadow','Vous avez les yeux cernés. Vous ne dormez pas ?','logic_insomnia'); } else { addChoice('🤝 EMPATHIE','tag-empathy','Ce n\'est pas pathétique.','empathy_support'); addChoice('✅ PARTIR','tag-logic','Je vous laisse.','leave'); } } else if(gameState.currentNPC === 'emma'){ if(!npc.hiddenShadow.revealed){ addChoice('🧠 LOGIQUE','tag-logic','Pourquoi cette tasse ?','logic'); addChoice('🤝 EMPATHIE','tag-shadow','Il y a une araignée, n\'est-ce pas ?','empathy_spider'); } else { addChoice('✅ PARTIR','tag-logic','Je comprends.','leave'); } } else if(gameState.currentNPC === 'nora'){ if(notebook.hypotheses['hyp-nora']){ addChoice('🔍 CONFRONTATION','tag-shadow','Je sais pour tes dettes.','logic_debt'); } addChoice('🤝 EMPATHIE','tag-empathy','Je suis là pour écouter.','empathy'); addChoice('✅ PARTIR','tag-logic','Je reviendrai.','leave'); } else { addChoice('✅ PARTIR','tag-logic','Désolé de vous avoir dérangé.','leave'); } }

function addChoice(icon, tagClass, text, actionId){ const btn = document.createElement('button'); btn.className = 'choice-btn' + (tagClass === 'tag-shadow' ? ' unlocked' : ''); btn.innerHTML = `<span class="tag ${tagClass}">${icon}</span> ${text}`; btn.onclick = ()=> handleChoice(actionId); document.getElementById('choices').appendChild(btn); }

function handleChoice(actionId){ const npc = CHARACTERS[gameState.currentNPC]; let flashText = '', flashClass = 'flash-success'; if(actionId === 'logic'){ npc.emotion.current = 'anger'; npc.emotion.intensity = 70; npc.tension += 30; npc.trust -= 10; flashText = 'IL SE BRAQUE'; flashClass = 'flash-fail'; audio.playSfx('click'); } else if(actionId === 'logic_insomnia' && !npc.hiddenShadow.revealed){ npc.hiddenShadow.revealed = true; npc.emotion.current = npc.hiddenShadow.effect.emotion; npc.emotion.intensity = npc.hiddenShadow.effect.intensity; npc.trust += npc.hiddenShadow.effect.trust; npc.tension += npc.hiddenShadow.effect.tension; flashText = "ZONE D'OMBRE RÉVÉLÉE"; flashClass = 'flash-shadow'; audio.playSfx('shadow'); } else if(actionId === 'empathy_spider' && !CHARACTERS.emma.hiddenShadow.revealed){ CHARACTERS.emma.hiddenShadow.revealed = true; CHARACTERS.emma.emotion.current = 'relief'; CHARACTERS.emma.trust += 15; CHARACTERS.emma.tension = Math.max(0, CHARACTERS.emma.tension - 20); flashText = "PETITE CONFIDENCE"; flashClass = 'flash-success'; audio.playSfx('unlock'); } else if(actionId === 'empathy_support'){ npc.trust += 10; npc.tension = Math.max(0, npc.tension - 15); flashText = 'RAPPEL D\'HUMANITÉ'; flashClass = 'flash-success'; audio.playSfx('unlock'); } else if(actionId === 'logic_debt'){ npc.hiddenShadow.revealed = true; npc.emotion.current = npc.hiddenShadow.effect.emotion; npc.emotion.intensity = npc.hiddenShadow.effect.intensity; npc.trust += npc.hiddenShadow.effect.trust; npc.tension += npc.hiddenShadow.effect.tension; flashText = 'CONFRONTATION'; flashClass = 'flash-shadow'; audio.playSfx('shadow'); } else if(actionId === 'empathy'){ npc.trust += 8; npc.tension = Math.max(0, npc.tension - 10); flashText = 'ÉCOUTE'; flashClass = 'flash-success'; audio.playSfx('unlock'); } else if(actionId === 'leave'){ closeDialogue(); return; }
  updateMeters(); showFlash(flashText, flashClass); renderDialogue(); }

// -----------------------------
// Meters, feedback
// -----------------------------
function updateMeters(){ const npcId = gameState.currentNPC; if(!npcId) return; const npc = CHARACTERS[npcId]; const trustBar = document.getElementById('trust-bar'); const tensionBar = document.getElementById('tension-bar'); if(trustBar) trustBar.style.width = Math.max(0, Math.min(100, npc.trust)) + '%'; if(tensionBar) tensionBar.style.width = Math.max(0, Math.min(100, npc.tension)) + '%'; }

function showFlash(text, style){ const flash = document.getElementById('feedback-flash'); if(!flash) return; flash.textContent = text; flash.className = ''; flash.classList.add(style); flash.style.opacity = '1'; setTimeout(()=>{ flash.style.opacity = '0'; flash.className = ''; }, 2000); }

// -----------------------------
// Simple render loop (placeholder pixel art rendering)
// -----------------------------
function loop(){ // game loop
  // update
  clouds.update();
  // render
  ctx.fillStyle = SCENES[gameState.currentScene].bgColor || '#1a1410';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  // floor rectangle to emulate scene
  ctx.fillStyle = SCENES[gameState.currentScene].floorColor || '#3a3a3a';
  ctx.fillRect(0, canvas.height*0.6, canvas.width, canvas.height*0.4);

  // draw NPCs
  Object.entries(CHARACTERS).forEach(([id,npc])=>{
    if(npc.currentScene !== gameState.currentScene) return;
    ctx.fillStyle = npc.color || '#fff';
    const radius = 20;
    ctx.beginPath(); ctx.arc(npc.x || canvas.width/2, npc.y || canvas.height*0.5, radius, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText(npc.name, npc.x || canvas.width/2, (npc.y||canvas.height*0.5)+radius+14);
  });

  // clouds
  clouds.render(ctx);

  // player placeholder
  ctx.fillStyle = '#ffd700'; ctx.fillRect(player.x-6 || canvas.width/2-6, player.y-12 || canvas.height*0.75-12, 12, 18);

  requestAnimationFrame(loop);
}

// -----------------------------
// Initialization
// -----------------------------
(function init(){ // set default player position
  player.x = canvas.width/2; player.y = canvas.height*0.75; // basic clouds for current scene
  clouds.addCloud({x: canvas.width*0.3, y: canvas.height*0.25, icon:'💭', color:'#3a3a3a'});
  clouds.addCloud({x: canvas.width*0.6, y: canvas.height*0.2, icon:'💬', color:'#4a4a5a', isHidden:true});
  // bind simple click on canvas to open dialogue with first NPC in scene
  canvas.addEventListener('click', (e)=>{
    if(gameState.introActive) return;
    // pick first NPC in scene
    const npcEntry = Object.entries(CHARACTERS).find(([id,npc])=> npc.currentScene === gameState.currentScene);
    if(npcEntry) startDialogue(npcEntry[0]);
  });
  // load notebook state
  notebook.load();
  // make sure minimap draws once
  updateMinimap();
})();

// expose some debug helpers
window.Scenes = SCENES; window.Characters = CHARACTERS; window.GameState = gameState; window.audio = audio;
