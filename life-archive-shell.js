'use strict';
const lifeAreas=Object.freeze(['home','closet','daily']);
const lifeScroll={home:0,closet:0,daily:0};
const lifeSelectionKey='life_active_area_v1';
let activeLifeArea=null;
function toast(msg,duration=2000){const el=document.getElementById('toast');el.textContent=msg;el.style.display='block';clearTimeout(el._t);el._t=setTimeout(()=>{el.style.display='none';},duration);}
function switchLifeTab(area){
  if(!lifeAreas.includes(area))return false;
  const previous=activeLifeArea;
  if(previous&&previous!==area)lifeScroll[previous]=Math.max(0,window.scrollY||0);
  if(!window.TechoInventoryPage?.setLifeArea(area))return false;
  activeLifeArea=area;window.LifeInventoryArea=area;
  document.querySelectorAll('.tab-bar button[data-life-area]').forEach(button=>{
    const selected=button.dataset.lifeArea===area;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-current',selected?'page':'false');
  });
  try{window.sessionStorage.setItem(lifeSelectionKey,area);}catch{}
  try{
    const url=new URL(window.location.href);url.searchParams.set('tab',area);
    window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }catch{}
  if(previous!==null&&previous!==area)window.scrollTo(0,lifeScroll[area]);
  return true;
}
(function initializeLife(){
  let remembered='';try{remembered=window.sessionStorage.getItem(lifeSelectionKey)||'';}catch{}
  const requested=new URLSearchParams(window.location.search).get('tab');
  const initial=lifeAreas.includes(requested)?requested:lifeAreas.includes(remembered)?remembered:'home';
  switchLifeTab(initial);
  window.TechoInventoryPage?.mount();
})();
