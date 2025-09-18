import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getDatabase, ref, onValue, get, set, push, query, orderByChild, limitToFirst, runTransaction, serverTimestamp, child } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";
import { firebaseConfig } from './firebaseConfig.js';

// Init
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// UI refs
const btnTirar = document.getElementById('btnTirar');
const ticketArea = document.getElementById('ticketArea');
const ticketNumberEl = document.getElementById('ticketNumber');
const ticketCreatedAt = document.getElementById('ticketCreatedAt');
const currentNumberEl = document.getElementById('currentNumber');
const lastUpdatedEl = document.getElementById('lastUpdated');
const userPositionEl = document.getElementById('userPosition');
const queueSizeEl = document.getElementById('queueSize');
const btnNotify = document.getElementById('btnNotify');
const notifyStatus = document.getElementById('notifyStatus');

// Persistir ticket do usuário
const STORAGE_KEY = 'beneditinos-ticket';
let myTicket = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');

function formatTime(ts){
  try{
    return new Date(ts).toLocaleString();
  }catch(e){ return ''; }
}

// Observa a senha atual chamada
onValue(ref(db, 'current'), snap => {
  const c = snap.val();
  if(c && c.number){
    currentNumberEl.textContent = c.number;
    lastUpdatedEl.textContent = c.updatedAt ? 'Atualizado: ' + formatTime(c.updatedAt) : '';
    if(myTicket && c.number === myTicket.number){
      // Minha vez!
      announceCall();
    }
  }else{
    currentNumberEl.textContent = '—';
    lastUpdatedEl.textContent = '';
  }
});

// Observa a fila para calcular posição do usuário
onValue(ref(db, 'queue'), snap => {
  const queueObj = snap.val() || {};
  const entries = Object.values(queueObj).sort((a,b)=> (a.ts||0)-(b.ts||0));
  queueSizeEl.textContent = 'Fila total: ' + entries.length;

  if(myTicket){
    const idx = entries.findIndex(e => e.number === myTicket.number);
    userPositionEl.textContent = idx >= 0 ? (idx+1) : '—';
  }else{
    userPositionEl.textContent = '—';
  }
});

// Tirar senha com transação para evitar duplicidade
async function tirarSenha(){
  btnTirar.disabled = true;
  try{
    const nextNumberRef = ref(db, 'counters/lastTicket');
    const nextNumber = await runTransaction(nextNumberRef, (current)=> (current||0)+1);
    const number = nextNumber.snapshot.val();

    const newEntryRef = push(ref(db,'queue'));
    const data = { number, ts: Date.now() };
    await set(newEntryRef, data);

    myTicket = data;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(myTicket));

    ticketNumberEl.textContent = number;
    ticketCreatedAt.textContent = 'Criado: ' + formatTime(data.ts);
    ticketArea.classList.remove('hidden');
  }catch(err){
    alert('Erro ao gerar senha: ' + err.message);
  }finally{
    btnTirar.disabled = false;
  }
}

// Notificar usuário quando for chamado
function announceCall(){
  // Visual
  document.body.style.animation = 'flash 0.2s linear 6';
  // Áudio simples usando Beep do WebAudio API
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type='sine'; o.frequency.value=880;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime+0.02);
    o.start();
    setTimeout(()=>{ g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+0.3); o.stop(ctx.currentTime+0.31); }, 280);
  }catch(e){}
  // Notificação
  if(Notification && Notification.permission==='granted'){
    navigator.serviceWorker.ready.then(reg=>{
      reg.showNotification('Sua vez!', {
        body: 'Sua senha foi chamada. Dirija-se ao atendimento.',
        icon: 'icons/icon-192.png',
        tag: 'call'
      });
    });
  }
}

btnNotify.addEventListener('click', async ()=>{
  if(!('Notification' in window)){
    notifyStatus.textContent = 'Seu navegador não suporta notificações.';
    return;
  }
  const perm = await Notification.requestPermission();
  if(perm==='granted'){
    notifyStatus.textContent = 'Notificações ativadas.';
  }else{
    notifyStatus.textContent = 'Notificações não autorizadas.';
  }
});

btnTirar.addEventListener('click', ()=>{
  if(myTicket){
    // Já tem ticket, apenas mostrar
    ticketNumberEl.textContent = myTicket.number;
    ticketCreatedAt.textContent = 'Criado: ' + formatTime(myTicket.ts);
    ticketArea.classList.remove('hidden');
  }else{
    tirarSenha();
  }
});

// Little css animation for call
const style = document.createElement('style');
style.textContent = `@keyframes flash{0%{background:#0b132b}50%{background:#17204a}100%{background:#0b132b}}`;
document.head.appendChild(style);
