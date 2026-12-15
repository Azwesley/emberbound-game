(function(root){
'use strict';
const C=typeof module==='object'&&module.exports?require('./cards.js'):root.EmberCards;
const MAX_BOARD=5, MAX_HAND=8, HEALTH=26;
const copy=v=>JSON.parse(JSON.stringify(v));
class Game{
 constructor(options={}){
  const seed=Number(options.seed)>>>0||20261215;
  const factions=Object.keys(C.classes), own=options.faction in C.classes?options.faction:'ember';
  const enemy=options.enemy in C.classes?options.enemy:factions.filter(v=>v!==own)[seed%2];
  this.state={seed,rng:seed,phase:'mulligan',active:0,round:0,serial:1,winner:null,events:[],eventId:0,difficulty:options.difficulty||'normal',players:[own,enemy].map((faction,side)=>({side,faction,hp:HEALTH,maxHp:HEALTH,armor:0,mana:0,maxMana:0,powerUsed:false,hand:[],board:[],deck:[],fatigue:0,turns:0,graveyard:0}))};
  this.state.players.forEach((p,i)=>{p.deck=this.shuffle(this.validDeck(options[i===0?'deck':'enemyDeck'],p.faction));for(let j=0;j<(i===0?3:4);j++)this.draw(i,true);});
  this.state.players[1].hand.push(this.instance('coin'));
 }
 validDeck(ids,faction){
  if(!Array.isArray(ids)||ids.length!==20)return C.starter(faction);
  const counts={};
  if(ids.some(id=>{const c=C.cards[id];counts[id]=(counts[id]||0)+1;return !c||c.token||(c.faction!=='neutral'&&c.faction!==faction)||counts[id]>2;}))return C.starter(faction);
  return ids.slice();
 }
 random(){let t=this.state.rng+=0x6D2B79F5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);this.state.rng>>>=0;return((t^(t>>>14))>>>0)/4294967296;}
 shuffle(arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 instance(id){return {id,uid:'u'+this.state.serial++};}
 event(type,text,extra={}){this.state.events.push({eid:++this.state.eventId,type,text,...extra});if(this.state.events.length>100)this.state.events.shift();}
 clone(){const g=Object.create(Game.prototype);g.state=copy(this.state);return g;}
 getState(){return copy(this.state);}
 draw(side,initial=false){const p=this.state.players[side];if(!p.deck.length){p.fatigue++;this.damage({side,hero:true},p.fatigue);this.event('fatigue',this.name(side)+'受到 '+p.fatigue+' 点疲劳伤害',{side,value:p.fatigue});return;}const id=p.deck.shift();if(p.hand.length>=MAX_HAND){p.graveyard++;this.event('burn',C.cards[id].name+'因手牌已满被弃置',{side,id});return;}p.hand.push(this.instance(id));if(!initial)this.event('draw',this.name(side)+'抽了一张牌',{side});}
 name(side){return C.classes[this.state.players[side].faction].hero;}
 mulligan(indices=[]){
  if(this.state.phase!=='mulligan')return false;
  for(let side=0;side<2;side++){
   const p=this.state.players[side];const pick=side===0?Array.from(new Set(indices.filter(i=>Number.isInteger(i)&&i>=0&&i<3))):p.hand.map((v,i)=>C.cards[v.id].cost>3?i:-1).filter(i=>i>=0);
   const removed=pick.map(i=>p.hand[i].id);
   pick.forEach(i=>{p.hand[i]=this.instance(p.deck.shift());});p.deck=this.shuffle(p.deck.concat(removed));
  }
  this.state.phase='playing';this.event('start','牌局开始');this.beginTurn(0);return true;
 }
 beginTurn(side){const s=this.state,p=s.players[side];s.active=side;p.turns++;s.round=Math.max(s.players[0].turns,s.players[1].turns);p.maxMana=Math.min(10,p.maxMana+1);p.mana=p.maxMana;p.powerUsed=false;p.board.forEach(m=>{m.sick=false;m.attacked=false;});this.event('turn',this.name(side)+'的回合 · '+p.maxMana+' 费',{side});this.draw(side);this.settle();}
 target(ref){if(!ref||!(ref.side===0||ref.side===1))return null;const p=this.state.players[ref.side];if(ref.hero)return p;return p.board.find(m=>m.uid===ref.uid)||null;}
 targets(side,kind){const friend=side,enemy=1-side;const refs=who=>[{side:who,hero:true},...this.state.players[who].board.map(m=>({side:who,uid:m.uid}))];if(kind==='enemy')return refs(enemy);if(kind==='enemyMinion')return refs(enemy).filter(r=>!r.hero);if(kind==='friendly')return refs(friend);if(kind==='friendlyMinion')return refs(friend).filter(r=>!r.hero);return[];}
 targetAllowed(side,kind,ref){if(!kind)return !ref;return this.targets(side,kind).some(r=>r.side===ref?.side&&(r.hero?!!ref.hero:!ref.hero&&r.uid===ref.uid));}
 spellPower(side){return this.state.players[side].board.reduce((n,m)=>n+(C.cards[m.id].passive==='spellPower'?1:0),0);}
 damage(ref,amount){const t=this.target(ref);if(!t||amount<=0)return 0;if(!ref.hero&&t.shield){t.shield=false;this.event('shield','圣盾抵挡了伤害',{...ref,value:0});return 0;}let received=amount;if(ref.hero){const blocked=Math.min(t.armor,amount);t.armor-=blocked;received-=blocked;}const actual=Math.min(Math.max(0,t.hp),received);t.hp-=received;this.event('damage','受到 '+amount+' 点伤害',{...ref,value:amount});return actual;}
 heal(ref,amount){const t=this.target(ref);if(!t)return;const old=t.hp;t.hp=Math.min(t.maxHp,t.hp+amount);if(t.hp>old)this.event('heal','恢复 '+(t.hp-old)+' 点生命',{...ref,value:t.hp-old});}
 summon(side,id,weak=false){const p=this.state.players[side];if(p.board.length>=MAX_BOARD)return null;const c=C.cards[id],m={...this.instance(id),atk:c.atk,hp:c.hp,maxHp:c.hp,taunt:c.keywords.includes('taunt'),shield:c.keywords.includes('shield'),rush:c.keywords.includes('rush'),lifesteal:c.keywords.includes('lifesteal'),sick:true,attacked:false,frozen:0};if(weak)m.atk=m.hp=m.maxHp=1;p.board.push(m);this.event('summon',this.name(side)+'召唤了'+c.name,{side,uid:m.uid,id});return m;}
 effect(side,e,ref=null,spell=false){
  if(!e)return;const p=this.state.players[side],other=1-side,bonus=spell?this.spellPower(side):0;
  if(e.damage)this.damage(ref,e.damage+bonus);
  if(e.enemyHeroDamage)this.damage({side:other,hero:true},e.enemyHeroDamage+bonus);
  if(e.aoeEnemy)this.state.players[other].board.slice().forEach(m=>this.damage({side:other,uid:m.uid},e.aoeEnemy+bonus));
  if(e.healHero)this.heal({side,hero:true},e.healHero);
  if(e.healAll){this.heal({side,hero:true},e.healAll);p.board.forEach(m=>this.heal({side,uid:m.uid},e.healAll));}
  if(e.buff){const m=this.target(ref);if(m&&!ref.hero){m.atk+=e.buff.atk;m.hp+=e.buff.hp;m.maxHp+=e.buff.hp;}}
  if(e.buffAll)p.board.forEach(m=>{m.atk+=e.buffAll.atk;m.hp+=e.buffAll.hp;m.maxHp+=e.buffAll.hp;});
  if(e.taunt){const m=this.target(ref);if(m)m.taunt=true;}
  if(e.shield){const m=this.target(ref);if(m)m.shield=true;}
  if(e.freeze){const m=this.target(ref);if(m&&!ref.hero)m.frozen=Math.max(1,m.frozen);}
  if(e.armor){p.armor+=e.armor;this.event('armor','获得 '+e.armor+' 点护甲',{side,value:e.armor});}
  if(e.mana)p.mana=Math.min(10,p.mana+e.mana);
  if(e.summon)e.summon.forEach(id=>this.summon(side,id));
  if(e.summonWeak)this.summon(side,'sapling',true);
  if(e.draw)for(let i=0;i<e.draw;i++)this.draw(side);
 }
 settle(){
  const s=this.state;let rounds=0;
  while(rounds++<20){const dead=[];s.players.forEach((p,side)=>{p.board=p.board.filter(m=>{if(m.hp<=0){dead.push({m,side});p.graveyard++;return false;}return true;});});if(!dead.length)break;dead.forEach(({m,side})=>{this.event('death',C.cards[m.id].name+'离开战场',{side,uid:m.uid,id:m.id});this.effect(side,C.cards[m.id].deathrattle);});}
  const dead=s.players.map(p=>p.hp<=0);if(dead[0]||dead[1]){s.phase='finished';s.winner=dead[0]&&dead[1]?-1:dead[0]?1:0;this.event('end',s.winner===-1?'本局平局':this.name(s.winner)+'获胜',{winner:s.winner});}
 }
 attackTargets(side,uid){const m=this.state.players[side].board.find(v=>v.uid===uid);if(!m||m.attacked||m.frozen||m.atk<=0||(m.sick&&!m.rush))return[];const enemies=this.state.players[1-side].board,taunts=enemies.filter(v=>v.taunt);const list=(taunts.length?taunts:enemies).map(v=>({side:1-side,uid:v.uid}));if(!taunts.length&&!m.sick)list.unshift({side:1-side,hero:true});return list;}
 legalActions(side=this.state.active){
  const s=this.state;if(s.phase!=='playing'||s.active!==side)return[];const p=s.players[side],actions=[];
  p.hand.forEach((v,index)=>{const c=C.cards[v.id];if(c.cost>p.mana||(c.type==='minion'&&p.board.length>=MAX_BOARD))return;const targets=c.target?this.targets(side,c.target):[null];targets.forEach(target=>actions.push({type:'play',index,...(target?{target}:{})}));});
  p.board.forEach(m=>this.attackTargets(side,m.uid).forEach(target=>actions.push({type:'attack',uid:m.uid,target})));
  const hero=C.classes[p.faction];if(p.mana>=2&&!p.powerUsed&&!(hero.powerEffect.summonWeak&&p.board.length>=MAX_BOARD)){(hero.powerTarget?this.targets(side,hero.powerTarget):[null]).forEach(target=>actions.push({type:'power',...(target?{target}:{})}));}
  actions.push({type:'end'});return actions;
 }
 perform(action,side=this.state.active){
  const s=this.state;if(s.phase!=='playing'||s.active!==side||!action)return false;
  const p=s.players[side];
  if(action.type==='play'){
   if(!Number.isInteger(action.index))return false;const item=p.hand[action.index];if(!item)return false;const c=C.cards[item.id];
   if(c.cost>p.mana||(c.type==='minion'&&p.board.length>=MAX_BOARD)||!this.targetAllowed(side,c.target,action.target))return false;
   p.hand.splice(action.index,1);p.mana-=c.cost;this.event('play',this.name(side)+'使用了'+c.name,{side,id:c.id,cost:c.cost});
   if(c.type==='minion'){this.summon(side,c.id);this.effect(side,c.battlecry,action.target);}else{p.graveyard++;this.effect(side,c.effect,action.target,true);}
   this.settle();return true;
  }
  if(action.type==='attack'){
   const targets=this.attackTargets(side,action.uid);if(!targets.some(t=>t.side===action.target?.side&&(t.hero?!!action.target.hero:!action.target.hero&&t.uid===action.target.uid)))return false;
   const m=p.board.find(v=>v.uid===action.uid),t=this.target(action.target);m.attacked=true;const ma=m.atk,ta=action.target.hero?0:t.atk;
   this.event('attack',C.cards[m.id].name+'发起攻击',{side,uid:m.uid,target:copy(action.target)});
   const actual=this.damage(action.target,ma);if(m.lifesteal)this.heal({side,hero:true},actual);
   if(!action.target.hero){const retaliation=this.damage({side,uid:m.uid},ta);if(t.lifesteal)this.heal({side:1-side,hero:true},retaliation);}
   this.settle();return true;
  }
  if(action.type==='power'){
   const hero=C.classes[p.faction];if(p.mana<2||p.powerUsed||!this.targetAllowed(side,hero.powerTarget,action.target)||(hero.powerEffect.summonWeak&&p.board.length>=MAX_BOARD))return false;
   p.mana-=2;p.powerUsed=true;this.event('power',this.name(side)+'使用了'+hero.power,{side});this.effect(side,hero.powerEffect,action.target);this.settle();return true;
  }
  if(action.type==='end'){
   p.board.forEach(m=>{if(m.frozen>0)m.frozen--;});this.event('endTurn',this.name(side)+'结束回合',{side});this.beginTurn(1-side);return true;
  }
  return false;
 }
 score(side){
  const s=this.state;if(s.phase==='finished')return s.winner===side?1e6:s.winner===-1?0:-1e6;
  const values=p=>{
   const hp=Math.max(0,p.hp);let value=hp*.58+Math.sqrt(hp)*2+p.armor*.42+p.hand.length*1.35+p.deck.length*.025;
   if(hp<10)value-=(10-hp)*1.7;
   for(const m of p.board)value+=m.atk*1.9+m.hp*1.15+(m.shield?2.1:0)+(m.taunt?1.2:0)+(m.lifesteal?1.5:0)+(C.cards[m.id].deathrattle?1.5:0)+(C.cards[m.id].passive?1.6:0)+(m.frozen?-1.3:0);
   return value;
  };
  return values(s.players[side])-values(s.players[1-side]);
 }
 chooseAction(side=this.state.active,difficulty=this.state.difficulty){
  const legal=this.legalActions(side);if(!legal.length)return null;
  let best={type:'end'},bestScore=-Infinity;const baseline=this.score(side);
  for(const a of legal){
   const g=this.clone();g.perform(a,side);let value=g.score(side);
   if(a.type==='end'){value-=.3;const threats=g.state.players[1-side].board.reduce((n,m)=>n+m.atk,0);if(threats>=g.state.players[side].hp+g.state.players[side].armor)value-=12;}
   if(a.type==='power'&&this.state.players[side].faction==='forge'&&this.state.players[side].hp<12)value+=1.5;
   if(a.type==='play'){const c=C.cards[this.state.players[side].hand[a.index].id];value+=c.cost*.035;if(c.id==='coin'&&g.state.players[side].hand.every(v=>C.cards[v.id].cost>g.state.players[side].mana))value-=1.5;}
   if(difficulty==='hard'&&a.type!=='end'&&g.state.phase==='playing'){
    const next=g.legalActions(side).filter(x=>x.type!=='end').slice(0,45);let second=-Infinity;
    for(const b of next){const h=g.clone();h.perform(b,side);second=Math.max(second,h.score(side));}
    if(second>-Infinity)value+=Math.max(0,second-g.score(side))*.8;
   }
   if(difficulty==='easy'){const token=(this.state.seed+(this.state.eventId+1)*71+legal.indexOf(a)*19)>>>0;value+=(Math.sin(token*3.17)+1)*2;}
   // Spend resources to develop the board. Trading remains a positional choice.
   if(a.type!=='end'&&value<baseline-2&&difficulty!=='easy')value-=1;
   if(value>bestScore){bestScore=value;best=a;}
  }
  return copy(best);
 }
}
const api={Game,MAX_BOARD,MAX_HAND,HEALTH};root.EmberEngine=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
