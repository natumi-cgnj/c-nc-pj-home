/* Read-only migration planning for the former Activity projects.
   The current kitchen_db already contains the earlier activity_db import.
   Keep the source and its full catalog records intact until a destination schema is agreed. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ActivityArchivePlan=api;
})(globalThis,function(){
  'use strict';
  const text=value=>typeof value==='string'?value.trim():'';
  const count=value=>Math.max(0,Math.trunc(Number(value)||0));
  const otherCategories=new Set(['','その他','未分類','未分类','暂时未归类','暂时归类','日常','お寿司屋さん','うどん屋さん','Other','Etc.','Misc']);
  const types=new Set(['food','content','merch','shopping']);
  const physical=type=>type==='merch'||type==='shopping';

  // The old Subway project contains both ordinary menus and a Sanrio collaboration.
  // Use section evidence for this mixed project, not its whole-project Sanrio category.
  function targetFor(project,section){
    const category=text(project.category);
    if(/サブウェイ|\bsubway\b/i.test(text(project.name))){
      const label=[section?.name,section?.tagText,section?.ip,section?.ipName].map(text).join(' ');
      if(/はぴだんぶい|hapidanbui|サンリオ|sanrio|ハローキティ|hello\s*kitty|ポムポムプリン|布丁狗|シナモロール|クロミ|マイメロディ|キキララ|けろけろけろっぴ|バッドばつ丸|ハンギョドン|ポチャッコ/i.test(label)||/^(?:联名|聯名|コラボ|collab)$/i.test(text(section?.tagText)))return {module:'fandom',category:otherCategories.has(category)?'サンリオ':category};
      return {module:'etc',category:'Food'};
    }
    if(otherCategories.has(category))return {module:'etc',category:'Food'};
    return {module:'fandom',category};
  }
  function sectionType(section,offset){
    let end=0;
    for(const sub of section?.subsections||[]){
      end+=count(sub.count);
      if(offset<end)return sub.legacyType||sub.itemType;
    }
    return section?.itemType;
  }
  function typeOf(item,section,offset){
    return [item.legacyActivityItemType,item.itemType,sectionType(section,offset)].find(value=>types.has(value))||'unknown';
  }
  function emptyCounts(){return {slots:0,checkedSlots:0,checkins:0,records:0,stock:0,collection:0,disposed:0,reviewRecords:0};}
  function summarize(items,section){
    const totals=emptyCounts(),slots=[];
    items.forEach((item,offset)=>{
      if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('invalid-activity-item');
      const type=typeOf(item,section,offset),records=[],checkins=Array.isArray(item.checkinHistory)?item.checkinHistory:[];
      totals.slots++;
      if(item.collected===true)totals.checkedSlots++;
      totals.checkins+=checkins.length;
      for(const record of Array.isArray(item.records)?item.records:[]){
        totals.records++;
        let destination='reviewRecords';
        if(physical(type)){
          if(record?.status==='keeping'){
            if(record.processStatus==='processed')destination='collection';
            else if(record.processStatus==='pending')destination='stock';
          }else if(['gifted','sold','discarded','disposed'].includes(record?.status))destination='disposed';
        }
        totals[destination]++;
        records.push({record,destination});
      }
      // Never fabricate a visit, item, price, or image when the old record was incomplete.
      slots.push({item,type,checkins,records,needsReview:!text(item.name)||type==='unknown'||(physical(type)&&item.collected===true&&!records.length)});
    });
    return {slots,totals};
  }
  function addCounts(a,b){for(const key of Object.keys(a))a[key]+=b[key];}
  function plan(projects){
    if(!Array.isArray(projects))throw new Error('invalid-activity-source');
    const parts=[],totals=emptyCounts(),byModule={fandom:emptyCounts(),etc:emptyCounts()};
    projects.forEach((project,index)=>{
      if(!project||typeof project!=='object'||Array.isArray(project)||!Array.isArray(project.items)||
          (project.sections!==undefined&&!Array.isArray(project.sections)))throw new Error('invalid-activity-project');
      const sourceId=text(project.id)||'project_'+index,sections=project.sections||[];
      let offset=0;
      function part(section,sectionIndex,length){
        const items=project.items.slice(offset,offset+length),target=targetFor(project,section),summary=summarize(items,section);
        const needsReview=summary.slots.some(slot=>slot.needsReview)||summary.totals.reviewRecords>0||(!section&&sections.length>0);
        // Source pointers retain full titles, period text, cover, subsection labels,
        // item images, notes, visit histories and individual acquisition records.
        const entry={sourceId,sourceIndex:index,sectionIndex,offset,project,section:section||null,items,...target,...summary,needsReview,empty:items.length===0};
        parts.push(entry);
        addCounts(totals,summary.totals);addCounts(byModule[target.module],summary.totals);
        offset+=length;
      }
      for(let sectionIndex=0;sectionIndex<sections.length;sectionIndex++){
        const section=sections[sectionIndex];
        if(!section||typeof section!=='object')throw new Error('invalid-activity-section');
        part(section,sectionIndex,Math.min(count(section.count),project.items.length-offset));
      }
      if(!sections.length||offset<project.items.length)part(null,-1,project.items.length-offset);
    });
    return {source:'kitchen_db',parts,totals,byModule};
  }
  return Object.freeze({plan,targetFor});
});
