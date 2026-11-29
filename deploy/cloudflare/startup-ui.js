// Startup milestones: no timers or artificial minimum splash duration.
(()=>{
 const root=document.getElementById('lg-startup');if(!root)return;
 window.lotigestStartupProgress=(value,label)=>{
  const bar=root.querySelector('progress'),number=root.querySelector('[data-startup-percent]');
  value=Math.max(Number(bar.value),Math.min(100,value));bar.value=value;number.textContent=value+'%';
  root.querySelector('[data-startup-label]').textContent=label;
 };
 function ready(){
  if(!document.querySelector('#login-form,.lotigest-shell'))return;
  window.lotigestStartupProgress(100,'Listo');
  // Remove as soon as the real form is usable, independently of network/session checks.
  observer.disconnect();requestAnimationFrame(()=>root.remove());
 }
 const observer=new MutationObserver(ready);observer.observe(document.getElementById('app'),{childList:true,subtree:true});
 ready();
})();
