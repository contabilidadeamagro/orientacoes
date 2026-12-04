const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('#site-nav');
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open)});
for(const a of document.querySelectorAll('#site-nav a'))if(new URL(a.getAttribute('href'),location.href).pathname===location.pathname)a.setAttribute('aria-current','page');
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
document.querySelector('#topic-search')?.addEventListener('input',e=>{const q=normalize(e.target.value);let n=0;for(const c of document.querySelectorAll('#topics .topic-card')){c.hidden=!normalize(c.textContent).includes(q);if(!c.hidden)n++}document.querySelector('#topic-empty').hidden=n>0});
document.querySelector('#reforma-example')?.addEventListener('submit',e=>{e.preventDefault();const received=+document.querySelector('#received').value, outstanding=+document.querySelector('#outstanding').value,rate=+document.querySelector('#rate').value;const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});document.querySelector('#tax-result').textContent=`Base: ${money(received+outstanding)} · DAS ilustrativo: ${money((received+outstanding)*rate/100)} · Diferença do exemplo: ${money(outstanding*rate/100)}`});
document.querySelector('#contact-form')?.addEventListener('submit',e=>{e.preventDefault();const data=new FormData(e.target);const text=`Olá, AM Agro! Sou ${data.get('name')}. Perfil: ${data.get('profile')}. ${data.get('message')}`;const a=document.querySelector('#contact-review');a.href='https://wa.me/5554984145817?text='+encodeURIComponent(text);a.hidden=false;document.querySelector('#contact-status').textContent='Mensagem preparada. Abra o WhatsApp para revisar e enviar.';a.focus()});
// Submenus: native keyboard/touch disclosure, plus hover on desktop pointers.
const dropdowns=[...document.querySelectorAll('.nav-dropdown')];
function closeMenus(except){for(const d of dropdowns)if(d!==except)d.open=false;}
const desktopMenu=()=>matchMedia('(hover:hover) and (min-width:1001px)').matches;
const menuTimers=new WeakMap();
for(const d of dropdowns){
 const cancelClose=()=>clearTimeout(menuTimers.get(d));
 const enter=()=>{cancelClose();if(desktopMenu()){closeMenus(d);d.open=true}};
 const leave=()=>{if(desktopMenu()){cancelClose();menuTimers.set(d,setTimeout(()=>{if(!d.matches(':hover')&&!d.matches(':focus-within'))d.open=false},400))}};
 d.addEventListener('toggle',()=>{if(d.open)closeMenus(d)});
 d.addEventListener('pointerenter',enter);d.addEventListener('pointerleave',leave);
 const panel=d.querySelector('.mega-panel');panel?.addEventListener('pointerenter',enter);panel?.addEventListener('pointerleave',leave);
 d.addEventListener('focusin',cancelClose);d.addEventListener('focusout',()=>{setTimeout(()=>{if(!d.matches(':focus-within')&&!d.matches(':hover'))d.open=false},0)});
}
document.addEventListener('click',e=>{if(!e.target.closest('.nav-dropdown'))closeMenus()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){const d=dropdowns.find(x=>x.open);if(d){d.open=false;d.querySelector('summary').focus()}}});
for(const d of dropdowns)d.querySelector('summary').addEventListener('click',e=>{if(e.detail>0&&matchMedia('(hover:hover) and (min-width:1001px)').matches){e.preventDefault();closeMenus(d);d.open=true}});
