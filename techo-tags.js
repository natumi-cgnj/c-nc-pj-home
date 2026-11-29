/* The small selectable tags shared by the three Techo pages. */
(function (global) {
  'use strict';
  const $=id=>document.getElementById(id);
  const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  function sync(field) {
    const input=$(field),group=$(field+'Tags');
    if(!input||!group)return;
    group.querySelectorAll('[data-techo-tag-for]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.techoTagValue===String(input.value)));
    });
  }
  function render(field,choices,value) {
    const input=$(field),group=$(field+'Tags');
    if(!input||!group)return;
    input.value=String(value??'');
    group.innerHTML=choices.map(choice=>{
      const value=String(choice.value??'');
      return '<button type="button" class="techo-tag" data-techo-tag-for="'+e(field)+'" data-techo-tag-value="'+e(value)+'" aria-pressed="'+String(value===input.value)+'"'+(choice.disabled?' disabled':'')+'>'+e(choice.label)+'</button>';
    }).join('');
  }
  function choose(event){
    const button=event.target.closest?.('[data-techo-tag-for]');
    if(!button||button.disabled)return;
    const field=button.dataset.techoTagFor,input=$(field),group=$(field+'Tags');
    if(!input||!group||!group.contains(button))return;
    input.value=button.dataset.techoTagValue;
    sync(field);
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  document.addEventListener('click',choose);
  document.addEventListener('input',event=>{if(event.target.id&&$(event.target.id+'Tags'))sync(event.target.id);});
  document.addEventListener('change',event=>{if(event.target.id&&$(event.target.id+'Tags'))sync(event.target.id);});
  global.TechoTags=Object.freeze({render,sync});
})(window);
