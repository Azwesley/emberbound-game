(() => {
'use strict';
const $=id=>document.getElementById(id), C=window.EmberCards, Engine=window.EmberEngine;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=(key,fallback)=>{try{const v=localStorage.getItem('ember-'+key);return v===null?fallback:JSON.parse(v);}catch{return fallback;}};
const put=(key,value)=>{try{localStorage.setItem('ember-'+key,JSON.stringify(value));}catch{/* Playing does not require storage. */}};
const query=new URLSearchParams(location.search), querySeed=query.get('seed');
let challenge=querySeed!==null&&/^\d{1,10}$/.test(querySeed)&&Number(querySeed)>0&&Number(querySeed)<=0xffffffff;
const classes=Object.keys(C.classes), catalog=C.all.map(c=>c.id), levels={easy:'轻松',normal:'标准',hard:'进阶'};
const hasLevel=id=>Object.hasOwn(levels,id);
const icon={ember:'✹',grove:'❦',forge:'⬡'};
const labels={taunt:'盾',shield:'圣',rush:'冲',lifesteal:'吸'};
let faction=classes.includes(query.get('hero'))?query.get('hero'):challenge?'ember':get('hero','ember');if(!classes.includes(faction))faction='ember';
let game=null,options=null,selected=null,mulliganSet=new Set(),draft=[],draftFaction='ember';
let generation=0,aiTimer=null,lastEventId=0,toastTimer=null,lastDamage={},sound=!!get('sound',false),audio=null,attackPair=null;
let records=get('records',{wins:0,losses:0,draws:0}),openBefore=null,returnFocus=null,matchSaved=null;
let currentFocusModal=null;
const localDeck=id=>{const list=get('deck-'+id,null);return new Engine.Game({faction:id}).validDeck(list,id);};
const sharedDeck=()=>{const value=query.get('deck');if(!value||value.length>79)return null;const codes=value.split('.');if(codes.length!==20||codes.some(n=>!/^[0-9a-z]{1,2}$/i.test(n)||!catalog[parseInt(n,36)]))return null;const ids=codes.map(n=>catalog[parseInt(n,36)]);const valid=new Engine.Game({faction}).validDeck(ids,faction);return ids.every((id,i)=>id===valid[i])?valid:null;};
const friendRounds=()=>{const n=Number(query.get('beat'));return query.get('won')==='1'&&Number.isInteger(n)&&n>0&&n<=1000?n:0;};
function leaveChallenge(){if(!challenge)return;challenge=false;$('challenge-banner').hidden=true;const url=new URL(location.href);url.search='';history.replaceState(null,'',url.href);showToast('已更改对局设置，下一局将使用新的随机发牌。');}
function randomSeed(){try{return crypto.getRandomValues(new Uint32Array(1))[0]||1;}catch{return(Date.now()>>>0)||1;}}
function showToast(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2400);}
function playSound(type){
 if(!sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio||=new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});const patterns={play:[[295,0,.12],[440,.06,.16]],attack:[[105,0,.16],[160,.02,.09]],spell:[[540,0,.11],[810,.07,.21]],turn:[[330,0,.1],[495,.1,.18]],win:[[392,0,.2],[494,.15,.25],[588,.3,.5]],lose:[[230,0,.23],[174,.18,.4]],select:[[470,0,.055]],heal:[[660,0,.12],[820,.06,.16]]};
  for(const[freq,delay,duration]of patterns[type]||patterns.select){const o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;o.type=type==='attack'?'triangle':'sine';o.frequency.value=freq;g.gain.setValueAtTime(.001,now+delay);g.gain.exponentialRampToValueAtTime(type==='attack'?.065:.038,now+delay+.014);g.gain.exponentialRampToValueAtTime(.001,now+delay+duration);o.connect(g);g.connect(audio.destination);o.start(now+delay);o.stop(now+delay+duration);}
 }catch{/* Audio is optional. */}
}
function cardHTML(id,extra='',index=null,instance=null){const c=C.cards[id];if(!c)return'';const type=c.type==='minion'?'随从':'法术';const costClass=game&&game.state.phase==='playing'&&game.state.active===0&&!extra.includes('preview')?(c.cost<=game.state.players[0].mana&&(c.type!=='minion'||game.state.players[0].board.length<5)&&(!c.target||game.targets(0,c.target).length)?'playable':'unaffordable'):'';
 return `<button type="button" class="card ${c.rarity==='epic'?'epic':''} ${costClass} ${extra}" ${index!==null?`data-card="${index}"`:''} ${instance?`data-hand-uid="${instance.uid}"`:''} data-id="${c.id}" aria-label="${esc(c.name)}，${c.cost} 费${type}，${c.type==='minion'?c.atk+' 攻击 '+c.hp+' 生命，':''}${esc(c.text)}" ${extra.includes('preview')?'tabindex="-1"':''}><span class="card-cost">${c.cost}</span><img class="card-art" src="assets/${c.art}.svg" alt="" draggable="false"><span class="card-name">${c.name}</span><span class="card-text"><span>${c.text.replace(/(嘲讽|圣盾|突袭|亡语|战吼|吸血)/g,'<b>$1</b>')}</span></span><span class="card-type">${type}</span>${c.type==='minion'?`<span class="stat attack-stat">${c.atk}</span><span class="stat health-stat">${c.hp}</span>`:''}</button>`;
}
function renderHeroes(){
 $('heroes').innerHTML=classes.map(id=>{const h=C.classes[id];return `<button type="button" class="hero-option" style="--class-color:${h.color}" data-hero="${id}" aria-pressed="${faction===id}" aria-label="${h.name} ${h.hero}，${h.tag}"><div class="hero-illustration"><img src="assets/hero-${id}.svg" alt="${h.name}的原创插画" draggable="false"><span class="hero-choice-mark">✓</span></div><div class="hero-copy"><div class="hero-card-kicker"><span>${h.hero}</span><span>${h.tag}</span></div><h3>${h.name}</h3><p>${h.intro}</p><div class="hero-deck-meta"><span><strong>${icon[id]}</strong> ${h.power}</span><span>20 张卡牌</span></div></div></button>`;}).join('');
 const custom=get('deck-'+faction,null);$('builder-button').innerHTML=(challenge?'查看挑战牌组':custom?'编辑牌组':'查看牌组')+' <span>↗</span>';
 $('record').textContent='本机战绩 '+(records.wins||0)+' 胜 / '+(records.losses||0)+' 负';
}
function openModal(id){returnFocus=document.activeElement;currentFocusModal=id;$(id).hidden=false;requestAnimationFrame(()=>{const element=$(id).querySelector('button:not([disabled]),input,select');element?.focus({preventScroll:true});});}
function closeModal(id){$(id).hidden=true;if(currentFocusModal===id)currentFocusModal=null;returnFocus?.focus?.({preventScroll:true});}
function detail(id,help=''){const c=C.cards[id];if(!c)return;openBefore=currentFocusModal;$('detail-card').innerHTML=cardHTML(id,'preview');$('detail-type').textContent=(c.faction==='neutral'?'中立':C.classes[c.faction]?.name||'')+' · '+(c.type==='minion'?'随从':'法术');$('detail-title').textContent=c.name;$('detail-text').textContent=c.text||'可靠的战场伙伴。';const keywords=c.keywords.concat(c.passive?[c.passive]:[]);$('detail-keywords').innerHTML=keywords.map(k=>C.keywords[k]?`<p class="keyword-explain"><b>${C.keywords[k].name}</b> ${C.keywords[k].text}</p>`:'').join('');$('detail-help').textContent=help;openModal('card-detail');}
function closeDetail(){closeModal('card-detail');currentFocusModal=openBefore;openBefore=null;}
function begin(rematch=false){
 generation++;clearTimeout(aiTimer);selected=null;mulliganSet.clear();lastEventId=0;elapsedAI=0;attackPair=null;
 const difficulty=hasLevel($('difficulty').value)?$('difficulty').value:'normal';
 if(!rematch||!options){options={seed:challenge?Number(querySeed):randomSeed(),faction,difficulty:challenge&&hasLevel(query.get('level'))?query.get('level'):difficulty,deck:challenge?(sharedDeck()||C.starter(faction)):localDeck(faction)};if(challenge&&classes.includes(query.get('foe')))options.enemy=query.get('foe');}
 else if(!challenge)options={...options,seed:randomSeed()};
 game=new Engine.Game(options);options.deck=game.validDeck(options.deck,options.faction);options.seed=game.state.seed;options.enemy=game.state.players[1].faction;
 $('lobby').hidden=true;$('match').hidden=false;document.body.classList.add('battling');$('result').hidden=true;$('match-label').textContent=levels[options.difficulty]+'对局 · '+C.classes[options.faction].name+' 对 '+C.classes[options.enemy].name;
 $('journal-art').src='assets/hero-'+options.enemy+'.svg';$('journal-hero-name').textContent=C.classes[options.enemy].hero+' · '+C.classes[options.enemy].name;
 render();renderMulligan();openModal('mulligan');playSound('select');window.scrollTo({top:0,behavior:'instant'});
}
function renderMulligan(){const hand=game.state.players[0].hand;$('mulligan-cards').innerHTML=hand.map((v,i)=>cardHTML(v.id,mulliganSet.has(i)?'mulligan-replace':'',i)).join('');$('confirm-mulligan').innerHTML=(mulliganSet.size?'替换 '+mulliganSet.size+' 张，开始对决':'保留手牌，开始对决')+' <span>→</span>';}
function confirmMulligan(){if(!game||game.state.phase!=='mulligan')return;game.mulligan([...mulliganSet]);closeModal('mulligan');render();animateEvents();saveMatch();showToast(game.legalActions(0).some(a=>a.type==='play')?'点亮起的手牌，选择目标或打出卡牌。':'这一手没有 1 费牌，点“结束回合”积攒法力。');playSound('turn');}
function refsForSelection(){if(!game||game.state.phase!=='playing'||game.state.active!==0||!selected)return[];
 if(selected.type==='attack')return game.attackTargets(0,selected.uid);
 if(selected.type==='card'){const item=game.state.players[0].hand[selected.index];if(!item)return[];const c=C.cards[item.id];if(c.cost>game.state.players[0].mana||(c.type==='minion'&&game.state.players[0].board.length>=5))return[];return c.target?game.targets(0,c.target):[];}
 if(selected.type==='power'){const h=C.classes[faction];return h.powerTarget?game.targets(0,h.powerTarget):[];}
 return[];
}
function isTarget(side,uid=null){return refsForSelection().some(r=>r.side===side&&(uid?!r.hero&&r.uid===uid:r.hero));}
function heroHTML(side){const p=game.state.players[side],h=C.classes[p.faction],enemy=side===1,ready=!enemy&&game.state.active===0&&game.state.phase==='playing'&&p.mana>=2&&!p.powerUsed&&!(h.powerEffect.summonWeak&&p.board.length>=5);const avatar=`<button class="hero-avatar ${isTarget(side)?'targetable':''}" data-target-side="${side}" data-target-hero="true" aria-label="${enemy?'敌方':'你的'}英雄 ${h.hero}，生命 ${Math.max(0,p.hp)}，护甲 ${p.armor}"><img src="assets/hero-${p.faction}.svg" alt=""><span class="hero-health ${p.hp<12?'hurt':''}">${Math.max(0,p.hp)}</span>${p.armor?`<span class="hero-armor">${p.armor}</span>`:''}</button>`;
 const info=`<div class="hero-side-info ${enemy?'enemy-info':''}"><strong>${h.hero}</strong><small>${h.name} · ${enemy?'对手':'你'}</small><div class="mana-crystals" aria-label="${p.mana} / ${p.maxMana} 法力">${Array.from({length:p.maxMana},(_,i)=>`<i class="mana-gem ${i>=p.mana?'empty':''}"></i>`).join('')||'<span style="font-size:8px;opacity:.5">等待开局</span>'}</div></div>`;
 const power=`<button type="button" class="hero-power ${enemy?'enemy-power':''} ${ready?'ready':''} ${selected?.type==='power'&&!enemy?'selected':''}" ${enemy?'disabled':'id="hero-power"'} aria-label="${h.power}，${h.powerText}${p.powerUsed?'本回合已使用。':''}" ${!enemy&&!ready?'aria-disabled="true"':''}><span class="power-cost">2</span>${icon[p.faction]}<small class="power-name">${p.powerUsed?'已使用':h.power}</small></button>`;
 const status=`<div class="hero-status"><span>牌库 <strong>${p.deck.length}</strong></span><span>手牌 <strong>${p.hand.length}</strong></span></div>`;
 return enemy?`${status}${info}${avatar}${power}`:`${info}${avatar}${power}${status}`;
}
function minionHTML(m,side){const c=C.cards[m.id],ready=game.state.active===side&&game.state.phase==='playing'&&game.attackTargets(side,m.uid).length>0;
 return `<button type="button" class="minion ${m.taunt?'taunt':''} ${m.shield?'shield':''} ${m.frozen?'frozen':''} ${m.sick&&!m.rush?'sleeping':''} ${ready&&side===0?'can-attack':''} ${selected?.type==='attack'&&selected.uid===m.uid?'selected':''} ${isTarget(side,m.uid)?'targetable':''}" data-target-side="${side}" data-uid="${m.uid}" data-minion-id="${m.id}" aria-label="${side===0?'己方':'敌方'} ${c.name}，${m.atk} 攻击，${m.hp} 生命${m.taunt?'，嘲讽':''}${m.shield?'，圣盾':''}${m.lifesteal?'，吸血':''}${m.frozen?'，冻结':''}${ready?'，可攻击':''}"><img class="minion-art" src="assets/${c.art}.svg" alt="" draggable="false"><span class="keyword-chips">${['taunt','shield','rush','lifesteal'].filter(k=>m[k]).map(k=>`<span class="keyword-chip">${labels[k]}</span>`).join('')}${m.frozen?'<span class="keyword-chip">冻</span>':''}</span>${m.sick&&!m.rush?'<span class="sleep-label">zZ</span>':''}<span class="minion-name">${c.name}</span><span class="stat attack-stat">${m.atk}</span><span class="stat health-stat ${m.hp<m.maxHp?'damaged':''}">${m.hp}</span></button>`;
}
function render(){if(!game)return;const s=game.state,p=s.players[0],e=s.players[1],own=s.active===0&&s.phase==='playing';
 const oldScroll=$('hand').scrollLeft;
 $('opponent-hero').innerHTML=heroHTML(1);$('player-hero').innerHTML=heroHTML(0);
 $('enemy-hand').innerHTML=e.hand.map(()=>'<span class="cardback">✦</span>').join('');$('enemy-hand').setAttribute('aria-label','对手有 '+e.hand.length+' 张手牌');
 $('enemy-board').innerHTML=e.board.map(m=>minionHTML(m,1)).join('')||'<span class="empty-board">对手的战场</span>';
 $('own-board').innerHTML=p.board.map(m=>minionHTML(m,0)).join('')||'<span class="empty-board">你的随从将在这里作战</span>';
 $('hand').innerHTML=p.hand.map((v,i)=>cardHTML(v.id,selected?.type==='card'&&selected.index===i?'selected':'',i,v)).join('');$('hand').scrollLeft=oldScroll;
 $('hand-count').textContent=p.hand.length+' / 8';$('mana-text').textContent=p.mana+' / '+p.maxMana+' 法力';$('deck-count').textContent='牌库 '+p.deck.length;$('hand-notice').textContent=p.fatigue?'疲劳 '+p.fatigue:$('hand').scrollWidth>$('hand').clientWidth+1?'左右滑动看牌 ↔':'';
 $('turn-indicator').textContent=s.phase==='mulligan'?'准备起手牌':s.phase==='finished'?'对局结束':own?'你的回合 · '+s.round:'对手思考中';$('turn-indicator').parentElement.classList.toggle('ai-turn',!own);
 let hint=own?'选择手牌，或点击随从攻击':s.phase==='playing'?'对手正在选择出牌与交换':' ';let canPlay=false;
 if(selected?.type==='card'){const c=C.cards[p.hand[selected.index]?.id];if(c){hint=c.cost>p.mana?'法力不足，还差 '+(c.cost-p.mana)+' 点':c.type==='minion'&&p.board.length>=5?'战场已满，最多 5 个随从':c.target?(game.targets(0,c.target).length?'选择发光的目标':'场上没有这张牌的可选目标'):'已选中「'+c.name+'」';canPlay=c.cost<=p.mana&&!c.target&&!(c.type==='minion'&&p.board.length>=5);}}
 if(selected?.type==='attack')hint='点击发光的敌方目标';if(selected?.type==='power')hint=C.classes[faction].powerTarget?'选择技能目标':'使用英雄技能';
 $('selection-hint').textContent=hint;$('cancel-select').hidden=!selected;$('inspect-selected').hidden=!selected||selected.type==='power';$('play-selected').hidden=!canPlay;$('play-selected').disabled=!own;
 $('end-turn').disabled=!own;$('end-turn').innerHTML=own?'结束回合 <span>→</span>':'对手回合 <span>⋯</span>';
 const legal=game.legalActions(0),actions=legal.filter(a=>a.type!=='end');$('remaining-actions').textContent=own&&!actions.length?'已无可用行动':'';if(own&&!actions.length&&!selected)$('selection-hint').textContent='行动完毕，可以结束回合';
 renderJournal();
}
function renderJournal(){const list=game.state.events.filter(e=>!['damage','heal','shield','armor','draw','death'].includes(e.type));$('log-count').textContent=list.length;
 $('battle-log').innerHTML=list.slice(-30).map(e=>`<li class="${e.type==='turn'?'turn-log':e.side===0?'player-log':''}">${esc(e.text)}</li>`).join('');$('battle-log').scrollTop=$('battle-log').scrollHeight;
}
function point(ref,old=false){if(!ref)return null;const selector=ref.hero?`[data-target-side="${ref.side}"][data-target-hero]`:`[data-uid="${ref.uid}"]`;const target=$('battlefield').querySelector(selector);if(target){const a=target.getBoundingClientRect(),b=$('battlefield').getBoundingClientRect();return{x:a.left+a.width/2-b.left,y:a.top+a.height/2-b.top};}return lastDamage[ref.uid]||null;}
function float(ref,value,type){const p=point(ref);if(!p)return;const v=document.createElement('span');v.className='float-number '+type;v.style.left=p.x+'px';v.style.top=p.y+'px';v.textContent=(type==='damage'?'−':'+')+value;$('battle-effect').append(v);setTimeout(()=>v.remove(),900);}
function beam(a,b){if(!a||!b)return;const l=document.createElement('i');l.className='attack-beam';l.style.left=a.x+'px';l.style.top=a.y+'px';l.style.width=Math.hypot(b.x-a.x,b.y-a.y)+'px';l.style.transform='rotate('+Math.atan2(b.y-a.y,b.x-a.x)+'rad)';$('battle-effect').append(l);setTimeout(()=>l.remove(),500);}
function animateEvents(){const fresh=game.state.events.filter(e=>e.eid>lastEventId);lastEventId=game.state.eventId;
 for(const e of fresh){if(['damage','heal','armor'].includes(e.type))float(e,e.value,e.type);if(e.type==='attack'){const a=attackPair?.from||point({side:e.side,uid:e.uid}),b=attackPair?.to||point(e.target);beam(a,b);}if(e.type==='turn'&&e.side===0){const banner=document.createElement('div');banner.className='turn-banner';banner.textContent='你的回合';$('battle-effect').append(banner);setTimeout(()=>banner.remove(),1100);}}
 attackPair=null;
}
function rememberLocations(){lastDamage={};for(const side of[0,1])for(const m of game.state.players[side].board)lastDamage[m.uid]=point({side,uid:m.uid});}
function act(action){if(!game||game.state.active!==0||game.state.phase!=='playing')return;rememberLocations();if(action.type==='attack')attackPair={from:point({side:0,uid:action.uid}),to:point(action.target)};
 if(!game.perform(action,0)){showToast('这个操作现在无法执行。请检查费用、目标或嘲讽随从。');return;}
 selected=null;playSound(action.type==='attack'?'attack':action.type==='end'?'turn':action.type==='power'?'spell':'play');render();animateEvents();saveMatch();if(game.state.phase==='finished')finish();else if(game.state.active===1)scheduleAI();
}
function targetClick(ref){if(!selected||!isTarget(ref.side,ref.hero?null:ref.uid))return false;
 const action=selected.type==='card'?{type:'play',index:selected.index,target:ref}:selected.type==='attack'?{type:'attack',uid:selected.uid,target:ref}:{type:'power',target:ref};act(action);return true;
}
let elapsedAI=0;
function scheduleAI(){clearTimeout(aiTimer);const gen=generation;elapsedAI=0;const step=()=>{
 if(gen!==generation||!game||game.state.phase!=='playing'||game.state.active!==1)return;
 if([...document.querySelectorAll('.overlay:not([hidden])')].some(m=>m.id!=='card-detail')){aiTimer=setTimeout(step,350);return;}
 const a=elapsedAI++>50?{type:'end'}:game.chooseAction(1,options.difficulty);rememberLocations();if(a.type==='attack')attackPair={from:point({side:1,uid:a.uid}),to:point(a.target)};const played=a.type==='play'?C.cards[game.state.players[1].hand[a.index].id]:null;
 if(!game.perform(a,1)){game.perform({type:'end'},1);}
 render();animateEvents();saveMatch();if(a.type!=='end')playSound(a.type==='attack'?'attack':played?.type==='spell'?'spell':'play');
 if(played)showToast('对手打出「'+played.name+'」'+(played.type==='spell'?' · '+played.text:''));
 if(game.state.phase==='finished'){finish();return;}
 if(game.state.active===1)aiTimer=setTimeout(step,played?720:a.type==='attack'?580:490);else{playSound('turn');}
 };aiTimer=setTimeout(step,700);
}
function finish(){generation++;clearTimeout(aiTimer);selected=null;const win=game.state.winner===0,draw=game.state.winner===-1;
 records=get('records',{wins:0,losses:0,draws:0});records[draw?'draws':win?'wins':'losses']=(records[draw?'draws':win?'wins':'losses']||0)+1;put('records',records);put('match',null);
 $('result-symbol').textContent=draw?'◇':win?'✦':'❧';$('result-eyebrow').textContent=draw?'A TABLE SHARED':win?'A HAND WELL PLAYED':'EVERY HAND TEACHES';$('result-title').textContent=draw?'棋逢对手。':win?'漂亮的一局。':'再想一步，就不一样。';
 const beat=friendRounds();$('result-description').textContent=win?(challenge&&beat?(game.state.round<=beat?'你用 '+game.state.round+' 回合获胜，追平或超过了朋友 '+beat+' 回合的成绩。':'赢下来了！朋友用了 '+beat+' 回合，你用了 '+game.state.round+' 回合。'):'你的随从与法术，完成了最后的配合。'):draw?'两个英雄同时倒下。下一局再分胜负。':'试试保留更低费的起手牌，优先处理威胁随从。';
 const p=game.state.players[0];$('result-stats').innerHTML=`<div><b>${game.state.round}</b><small>交锋回合</small></div><div><b>${Math.max(0,p.hp)}</b><small>剩余生命</small></div><div><b>${levels[options.difficulty]}</b><small>对手强度</small></div>`;
 $('share-feedback').textContent='';$('share-fallback').hidden=true;playSound(win?'win':'lose');const gen=generation;setTimeout(()=>{if(gen===generation)openModal('result');},650);
 $('rematch').innerHTML=(challenge?'重试同局':'再战一局')+' <span>→</span>';
}
function saveMatch(){if(!game||game.state.phase==='finished')return;put('match',{version:1,state:game.getState(),options});}
function backLobby(){generation++;clearTimeout(aiTimer);currentFocusModal=null;document.querySelectorAll('.overlay').forEach(el=>el.hidden=true);$('match').hidden=true;$('lobby').hidden=false;document.body.classList.remove('battling');$('journal').classList.remove('open');selected=null;matchSaved=null;put('match',null);if(!challenge)$('challenge-banner').hidden=true;$('toast').classList.remove('visible');renderHeroes();window.scrollTo({top:0,behavior:'instant'});$('start-button').focus({preventScroll:true});}
function inspectSelected(){if(!selected)return;if(selected.type==='card'){const c=game.state.players[0].hand[selected.index];if(c)detail(c.id);}else if(selected.type==='attack'){const m=game.state.players[0].board.find(m=>m.uid===selected.uid);if(m)detail(m.id,'当前战场属性为 '+m.atk+' 攻击 / '+m.hp+' 生命。');}}
function showBuilder(){draftFaction=faction;draft=(challenge?(sharedDeck()||C.starter(faction)):localDeck(faction)).slice();renderBuilder();openModal('builder');}
function renderBuilder(){const counts={};draft.forEach(id=>counts[id]=(counts[id]||0)+1);const list=C.all.filter(c=>c.faction==='neutral'||c.faction===draftFaction).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'zh-CN'));
 $('builder-title').textContent=C.classes[draftFaction].name+' · 组牌';$('builder-count').textContent=draft.length+' / 20';$('deck-title').textContent=C.classes[draftFaction].hero+'的牌组';$('save-deck').disabled=draft.length!==20;
 $('card-library').innerHTML=list.map(c=>`<button class="library-card" data-library="${c.id}" ${counts[c.id]>=2||draft.length>=20?'disabled':''} aria-label="加入${c.name}，${c.cost}费，已有${counts[c.id]||0}张"><img src="assets/${c.art}.svg" alt=""><span class="library-cost">${c.cost}</span><span class="library-count">${counts[c.id]||0}/2</span><strong>${c.name}</strong><small>${c.type==='minion'?c.atk+'/'+c.hp+' · ':''}${c.text}</small></button>`).join('');
 $('deck-list').innerHTML=list.filter(c=>counts[c.id]).map(c=>`<button class="deck-entry" data-remove="${c.id}" aria-label="移除一张${c.name}"><strong>${c.cost}</strong><span>${c.name}</span><b>×${counts[c.id]}</b></button>`).join('')||'<p style="font-size:10px;color:#a8b8a7;line-height:1.7">从左侧选择卡牌。<br>先考虑 1～3 费的随从。</p>';
 const curve=Array(7).fill(0);draft.forEach(id=>curve[Math.min(6,C.cards[id].cost-1<0?0:C.cards[id].cost-1)]++);const max=Math.max(1,...curve);$('mana-curve').innerHTML=curve.map((n,i)=>`<div class="curve-bar" style="height:${Math.max(2,n/max*34)}px" aria-label="${i+1}${i===6?'费及以上':'费'}，${n}张"><span>${i===6?'7+':i+1}</span></div>`).join('');
 $('builder-message').textContent=draft.length===20?'牌组已满。点击右侧卡牌减去后，可再加入新牌。':'还需要 '+(20-draft.length)+' 张卡牌。';
}
function shareLink(){const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('seed',options.seed);url.searchParams.set('hero',options.faction);url.searchParams.set('foe',options.enemy);url.searchParams.set('level',options.difficulty);url.searchParams.set('deck',options.deck.map(id=>catalog.indexOf(id).toString(36)).join('.'));if(game.state.winner===0)url.searchParams.set('beat',game.state.round);url.searchParams.set('won',game.state.winner===0?'1':'0');return url.href;}
async function share(){const link=shareLink();$('share-input').value=link;$('share-fallback').hidden=false;let done=false;try{await navigator.clipboard.writeText(link);done=true;}catch{/* The visible link below works without Clipboard API. */}
 if(!done){$('share-input').focus();$('share-input').select();$('share-input').setSelectionRange(0,link.length);try{done=document.execCommand('copy');}catch{}}
 $('share-feedback').textContent=done?'挑战已复制。也可长按下方链接复制。朋友会使用相同英雄、卡组和初始发牌。':'已选中挑战链接，可长按复制。';
}
// Events are delegated so a freshly drawn card has the same touch and keyboard behavior.
$('heroes').addEventListener('click',e=>{const b=e.target.closest('[data-hero]');if(!b)return;if(faction!==b.dataset.hero)leaveChallenge();faction=b.dataset.hero;put('hero',faction);renderHeroes();playSound('select');});
$('start-button').addEventListener('click',()=>begin());$('rematch').addEventListener('click',()=>{$('result').hidden=true;begin(true);});$('back-lobby').addEventListener('click',backLobby);
$('mulligan-cards').addEventListener('click',e=>{const c=e.target.closest('[data-card]');if(!c)return;const i=Number(c.dataset.card);mulliganSet.has(i)?mulliganSet.delete(i):mulliganSet.add(i);renderMulligan();});$('confirm-mulligan').addEventListener('click',confirmMulligan);
$('hand').addEventListener('click',e=>{const c=e.target.closest('[data-card]');if(!c||!game)return;if(game.state.active!==0||game.state.phase!=='playing'){detail(c.dataset.id,'等待对手回合结束后出牌。');return;}const index=Number(c.dataset.card);selected=selected?.type==='card'&&selected.index===index?null:{type:'card',index};playSound('select');render();});
$('battlefield').addEventListener('click',e=>{
 const b=e.target.closest('[data-target-side]');if(b){const ref={side:Number(b.dataset.targetSide),...(b.dataset.targetHero?{hero:true}:{uid:b.dataset.uid})};if(targetClick(ref))return;
  if(ref.hero){if(selected)showToast('这个英雄不是当前可选目标。嘲讽可能保护了它。');return;}
  const m=game.state.players[ref.side].board.find(m=>m.uid===ref.uid);if(!m)return;
  if(ref.side===0&&game.state.active===0&&game.state.phase==='playing'){
   const targets=game.attackTargets(0,m.uid);if(targets.length){selected=selected?.type==='attack'&&selected.uid===m.uid?null:{type:'attack',uid:m.uid};playSound('select');render();}else detail(m.id,m.frozen?'此随从已冻结，将错过下一次攻击机会。':m.attacked?'本回合已经攻击过了。':m.sick?'新上场的随从需要等到下回合。':!m.atk?'攻击力为 0，无法攻击。':'暂时没有可攻击目标。');
  }else detail(m.id,'战场属性 '+m.atk+' 攻击 / '+m.hp+' 生命。');
  return;
 }
 if(e.target.closest('#hero-power')){
  const p=game.state.players[0],h=C.classes[p.faction];if(game.state.active!==0||game.state.phase!=='playing'){showToast(h.powerText);return;}if(p.powerUsed){showToast('本回合已经使用过英雄技能。');return;}if(p.mana<2){showToast('英雄技能需要 2 点法力。'+h.powerText);return;}if(h.powerEffect.summonWeak&&p.board.length>=5){showToast('战场已满，无法召唤树苗。');return;}
  if(h.powerTarget){selected=selected?.type==='power'?null:{type:'power'};render();}else act({type:'power'});
 }
});
$('play-selected').addEventListener('click',()=>{if(selected?.type==='card')act({type:'play',index:selected.index});});$('cancel-select').addEventListener('click',()=>{selected=null;render();});$('inspect-selected').addEventListener('click',inspectSelected);$('end-turn').addEventListener('click',()=>act({type:'end'}));
$('battlefield').addEventListener('contextmenu',e=>{const c=e.target.closest('[data-id],[data-minion-id]');if(c){e.preventDefault();detail(c.dataset.id||c.dataset.minionId);}});
$('builder-button').addEventListener('click',showBuilder);$('close-builder').addEventListener('click',()=>closeModal('builder'));
$('card-library').addEventListener('click',e=>{const b=e.target.closest('[data-library]');if(!b||b.disabled)return;const id=b.dataset.library;if(draft.length<20&&draft.filter(x=>x===id).length<2){draft.push(id);renderBuilder();playSound('select');}});
$('deck-list').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;const i=draft.indexOf(b.dataset.remove);if(i>=0)draft.splice(i,1);renderBuilder();});$('preset-deck').addEventListener('click',()=>{draft=C.starter(draftFaction);renderBuilder();});$('clear-deck').addEventListener('click',()=>{draft=[];renderBuilder();});$('save-deck').addEventListener('click',()=>{if(draft.length!==20)return;leaveChallenge();put('deck-'+draftFaction,draft);closeModal('builder');renderHeroes();showToast('20 张牌已保存，下次对局使用这副牌组。');});
$('share-input').addEventListener('click',e=>e.currentTarget.select());$('share-challenge').addEventListener('click',share);$('close-detail').addEventListener('click',closeDetail);$('rules-button').addEventListener('click',()=>openModal('rules'));$('close-rules').addEventListener('click',()=>closeModal('rules'));$('understood').addEventListener('click',()=>closeModal('rules'));
$('leave-button').addEventListener('click',()=>openModal('confirm-leave'));$('stay-button').addEventListener('click',()=>closeModal('confirm-leave'));$('confirm-leave-button').addEventListener('click',backLobby);
$('battle-log-button').addEventListener('click',()=>$('journal').classList.toggle('open'));$('close-log').addEventListener('click',()=>$('journal').classList.remove('open'));
$('sound').addEventListener('click',()=>{sound=!sound;put('sound',sound);$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');if(sound)playSound('select');});
$('difficulty').value=challenge?(hasLevel(query.get('level'))?query.get('level'):'normal'):hasLevel(get('difficulty','normal'))?get('difficulty','normal'):'normal';$('difficulty').addEventListener('change',()=>{leaveChallenge();put('difficulty',$('difficulty').value);renderHeroes();});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(!$('card-detail').hidden){closeDetail();return;}for(const id of['rules','builder','confirm-leave'])if(!$(id).hidden){closeModal(id);return;}if(selected){selected=null;render();return;}$('journal').classList.remove('open');
 }
 if(e.key==='Tab'&&currentFocusModal&&!$(currentFocusModal).hidden){const list=[...$(currentFocusModal).querySelectorAll('button:not([disabled]):not([tabindex="-1"]),input:not([hidden]),select')].filter(el=>el.getClientRects().length);if(!list.length)return;if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus();}}
});
for(const id of['rules','builder','card-detail','confirm-leave'])$(id).addEventListener('click',e=>{if(e.target!==$(id))return;if(id==='card-detail')closeDetail();else closeModal(id);});
$('rules-keywords').innerHTML=Object.values(C.keywords).map(k=>`<div><b>${k.name}</b>${k.text}</div>`).join('');
$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');renderHeroes();
if(challenge){$('challenge-banner').hidden=false;const beat=friendRounds();$('challenge-banner').textContent='收到同局挑战 · '+C.classes[faction].name+' 对 '+(classes.includes(query.get('foe'))?C.classes[query.get('foe')].name:'AI')+'。'+(beat?'朋友在 '+beat+' 回合获胜。':'用相同初始发牌挑战对手。')+' 换牌与操作会改变战况。修改英雄、强度或保存牌组后，将开始新的随机对局。';}
// A saved local game can resume after a mobile tab is reloaded.
matchSaved=get('match',null);
if(!challenge&&matchSaved?.version===1&&matchSaved.state?.phase==='playing'&&matchSaved.options){
 const banner=$('challenge-banner');banner.hidden=false;banner.innerHTML='你有一局尚未结束的对决。 <button class="text-button" id="resume-match">继续对局 →</button>';
 $('resume-match').addEventListener('click',()=>{try{options=matchSaved.options;faction=options.faction;game=new Engine.Game(options);game.state=matchSaved.state;if(!C.classes[faction]||!Array.isArray(game.state.players)||game.state.players.length!==2)throw Error();generation++;selected=null;lastEventId=game.state.eventId;$('lobby').hidden=true;$('match').hidden=false;document.body.classList.add('battling');$('match-label').textContent=levels[options.difficulty]+'对局 · 已恢复';$('journal-art').src='assets/hero-'+game.state.players[1].faction+'.svg';$('journal-hero-name').textContent=game.name(1);render();if(game.state.active===1)scheduleAI();}catch{put('match',null);showToast('存档不可用，请开始一场新对局。');}});
}
window.addEventListener('resize',()=>{if(!game||$('match').hidden||game.state.players[0].fatigue)return;$('hand-notice').textContent=$('hand').scrollWidth>$('hand').clientWidth+1?'左右滑动看牌 ↔':'';});
window.EmberApp={get game(){return game;},get options(){return options;},get selected(){return selected;},start:begin,render,act,finish,shareLink};
})();
