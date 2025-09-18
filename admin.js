import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getDatabase, ref, onValue, get, set, update, push, query, orderByChild, limitToFirst, remove } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";
import { firebaseConfig } from './firebaseConfig.js';

// Init
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// UI
const loginCard = document.getElementById('loginCard');
const adminCard = document.getElementById('adminCard');
const emailEl = document.getElementById('email');
const passEl = document.getElementById('password');
const btnLogin = document.getElementById('btnLogin');
const btnLogout = document.getElementById('btnLogout');
const btnProxima = document.getElementById('btnProxima');
const btnRepetir = document.getElementById('btnRepetir');
const btnLimpar = document.getElementById('btnLimpar');
const btnZerar = document.getElementById('btnZerar');
const admCurrent = document.getElementById('admCurrent');
const filaLista = document.getElementById('filaLista');

function showLogin(){ loginCard.classList.remove('hidden'); adminCard.classList.add('hidden'); }
function showAdmin(){ loginCard.classList.add('hidden'); adminCard.classList.remove('hidden'); }

onAuthStateChanged(auth, user=>{
  if(user){ showAdmin(); }
  else{ showLogin(); }
});

btnLogin.addEventListener('click', async ()=>{
  try{
    await signInWithEmailAndPassword(auth, emailEl.value.trim(), passEl.value.trim());
  }catch(e){
    document.getElementById('loginError').textContent = e.message;
  }
});

btnLogout.addEventListener('click', ()=> signOut(auth));

// Atualiza UI da fila
onValue(ref(db, 'current'), snap => {
  const c = snap.val();
  admCurrent.textContent = c && c.number ? c.number : '—';
});

onValue(ref(db, 'queue'), snap => {
  const queueObj = snap.val() || {};
  const entries = Object.values(queueObj).sort((a,b)=> (a.ts||0)-(b.ts||0));
  filaLista.innerHTML='';
  entries.forEach(e=>{
    const li = document.createElement('li');
    li.textContent = 'Senha ' + e.number;
    filaLista.appendChild(li);
  });
});

async function chamarProxima(){
  // pegar primeiro da fila por menor ts
  const q = query(ref(db,'queue'), orderByChild('ts'), limitToFirst(1));
  const snap = await get(q);
  if(!snap.exists()){
    alert('Fila vazia');
    return;
  }
  let key, item;
  snap.forEach(childSnap=>{ key = childSnap.key; item = childSnap.val(); });
  // atualizar current e remover da fila
  await set(ref(db,'current'), { number: item.number, updatedAt: Date.now() });
  await remove(ref(db,'queue/'+key));
  // tocar som
  const beep = document.getElementById('beep');
  if(beep){ try{ beep.currentTime=0; beep.play(); }catch(e){} }
}

btnProxima.addEventListener('click', chamarProxima);
btnRepetir.addEventListener('click', ()=>{
  const n = admCurrent.textContent;
  if(n && n !== '—'){
    set(ref(db,'current'), { number: Number(n), updatedAt: Date.now() });
    const beep = document.getElementById('beep');
    if(beep){ try{ beep.currentTime=0; beep.play(); }catch(e){} }
  }
});

btnLimpar.addEventListener('click', async ()=>{
  if(confirm('Tem certeza que deseja limpar toda a fila?')){
    await set(ref(db,'queue'), null);
  }
});

btnZerar.addEventListener('click', async ()=>{
  if(confirm('Zerar fila e contadores?')){
    await set(ref(db,'queue'), null);
    await set(ref(db,'current'), { number: 0, updatedAt: Date.now() });
    await set(ref(db,'counters/lastTicket'), 0);
  }
});
