(function (root) {
  'use strict';
  const cards = [
    {id:'scout',name:'暮色斥候',cost:1,type:'minion',atk:1,hp:2,faction:'neutral',art:'raven',text:'战吼：抽一张牌。',battlecry:{draw:1}},
    {id:'squire',name:'银灯侍从',cost:1,type:'minion',atk:1,hp:1,faction:'neutral',art:'knight',keywords:['shield'],text:'圣盾。'},
    {id:'wolf',name:'灰鬃猎狼',cost:2,type:'minion',atk:3,hp:2,faction:'neutral',art:'wolf',keywords:['rush'],text:'突袭。'},
    {id:'guardian',name:'古道守卫',cost:2,type:'minion',atk:2,hp:3,faction:'neutral',art:'knight',keywords:['taunt'],text:'嘲讽。'},
    {id:'scholar',name:'流星学者',cost:3,type:'minion',atk:2,hp:3,faction:'neutral',art:'mage',text:'战吼：抽两张牌。',battlecry:{draw:2}},
    {id:'medic',name:'月泉医师',cost:3,type:'minion',atk:3,hp:3,faction:'neutral',art:'priest',text:'战吼：为你的英雄恢复 4 点生命。',battlecry:{healHero:4}},
    {id:'sentinel',name:'白塔哨兵',cost:4,type:'minion',atk:3,hp:5,faction:'neutral',art:'tower',keywords:['taunt'],text:'嘲讽。'},
    {id:'phoenix',name:'不死火羽',cost:4,type:'minion',atk:4,hp:3,faction:'neutral',art:'phoenix',text:'亡语：召唤一只 2/2 的小火鸟。',deathrattle:{summon:['sparkbird']}},
    {id:'knight',name:'破晓骑士',cost:6,type:'minion',atk:4,hp:5,faction:'neutral',art:'knight',keywords:['shield','taunt'],text:'嘲讽，圣盾。'},
    {id:'giant',name:'远古山岭',cost:7,type:'minion',atk:7,hp:8,faction:'neutral',art:'golem',keywords:['taunt'],text:'嘲讽。'},
    {id:'insight',name:'星图启示',cost:2,type:'spell',faction:'neutral',art:'rune',effect:{draw:2},text:'抽两张牌。'},
    {id:'provisions',name:'旅途补给',cost:2,type:'spell',faction:'neutral',art:'crystal',effect:{healHero:5,draw:1},text:'为你的英雄恢复 5 点生命。抽一张牌。'},

    {id:'firebolt',name:'余烬箭',cost:1,type:'spell',faction:'ember',art:'fire',target:'enemy',effect:{damage:2},text:'造成 2 点伤害。'},
    {id:'apprentice',name:'引火学徒',cost:2,type:'minion',atk:2,hp:3,faction:'ember',art:'mage',passive:'spellPower',text:'你的伤害法术多造成 1 点伤害。'},
    {id:'cinderfox',name:'炭尾灵狐',cost:2,type:'minion',atk:3,hp:2,faction:'ember',art:'fox',text:'战吼：对敌方英雄造成 1 点伤害。',battlecry:{enemyHeroDamage:1}},
    {id:'fireball',name:'烈焰陨星',cost:4,type:'spell',faction:'ember',art:'meteor',target:'enemy',effect:{damage:6},text:'造成 6 点伤害。'},
    {id:'inferno',name:'焚风横扫',cost:6,type:'spell',faction:'ember',art:'fire',effect:{aoeEnemy:3},text:'对所有敌方随从造成 3 点伤害。'},
    {id:'pyromancer',name:'赤焰术士',cost:4,type:'minion',atk:4,hp:4,faction:'ember',art:'mage',target:'enemy',battlecry:{damage:2},text:'战吼：造成 2 点伤害。'},
    {id:'phoenixlord',name:'烬翼之王',cost:6,type:'minion',atk:6,hp:5,faction:'ember',art:'dragon',rarity:'epic',keywords:['rush'],deathrattle:{enemyHeroDamage:3},text:'突袭。亡语：对敌方英雄造成 3 点伤害。'},
    {id:'comet',name:'星火连击',cost:3,type:'spell',faction:'ember',art:'meteor',effect:{enemyHeroDamage:3,draw:1},text:'对敌方英雄造成 3 点伤害。抽一张牌。'},

    {id:'seedling',name:'荆棘幼苗',cost:1,type:'minion',atk:2,hp:3,faction:'grove',art:'sprout',text:'亡语：为你的英雄恢复 2 点生命。',deathrattle:{healHero:2}},
    {id:'bloom',name:'野性生长',cost:2,type:'spell',faction:'grove',art:'forest',effect:{summon:['sapling','sapling']},text:'召唤两只 2/2 的树苗。'},
    {id:'barkskin',name:'古木之拥',cost:2,type:'spell',faction:'grove',art:'rune',target:'friendlyMinion',effect:{buff:{atk:1,hp:3},taunt:true},text:'使一个友方随从获得 +1/+3 和嘲讽。'},
    {id:'dryad',name:'月影树灵',cost:3,type:'minion',atk:3,hp:4,faction:'grove',art:'priest',keywords:['lifesteal'],text:'吸血。'},
    {id:'roots',name:'缠根刺',cost:3,type:'spell',faction:'grove',art:'vines',target:'enemyMinion',effect:{damage:4,freeze:true},text:'对一个敌方随从造成 4 点伤害并使其冻结。'},
    {id:'wildcall',name:'林海呼唤',cost:4,type:'spell',faction:'grove',art:'forest',effect:{buffAll:{atk:1,hp:1},healHero:3},text:'使所有友方随从获得 +1/+1。为你的英雄恢复 3 点生命。'},
    {id:'ancient',name:'万年树王',cost:6,type:'minion',atk:6,hp:7,faction:'grove',art:'treant',keywords:['taunt'],battlecry:{summon:['sapling']},text:'嘲讽。战吼：召唤一只 2/2 的树苗。'},
    {id:'lifesong',name:'春之咏叹',cost:5,type:'spell',faction:'grove',art:'forest',effect:{healAll:4,draw:2},text:'为所有友方角色恢复 4 点生命。抽两张牌。'},

    {id:'automaton',name:'微光机仆',cost:1,type:'minion',atk:1,hp:2,faction:'forge',art:'robot',battlecry:{armor:1},text:'战吼：获得 1 点护甲。'},
    {id:'steelguard',name:'钢铸守卫',cost:2,type:'minion',atk:2,hp:3,faction:'forge',art:'robot',keywords:['taunt'],deathrattle:{armor:1},text:'嘲讽。亡语：获得 1 点护甲。'},
    {id:'hammer',name:'雷鸣之锤',cost:3,type:'spell',faction:'forge',art:'hammer',target:'enemy',effect:{damage:3,armor:2},text:'造成 3 点伤害。获得 2 点护甲。'},
    {id:'upgrade',name:'超载改装',cost:3,type:'spell',faction:'forge',art:'gear',target:'friendlyMinion',effect:{buff:{atk:2,hp:1},shield:true},text:'使一个友方随从获得 +2/+1 和圣盾。'},
    {id:'forgemaster',name:'星炉工匠',cost:4,type:'minion',atk:3,hp:5,faction:'forge',art:'dwarf',battlecry:{armor:3},text:'战吼：获得 3 点护甲。'},
    {id:'whirlwind',name:'熔炉震荡',cost:4,type:'spell',faction:'forge',art:'storm',effect:{aoeEnemy:2,armor:4},text:'对所有敌方随从造成 2 点伤害。获得 4 点护甲。'},
    {id:'titan',name:'苍穹巨像',cost:7,type:'minion',atk:5,hp:7,faction:'forge',art:'golem',rarity:'epic',keywords:['taunt','shield'],text:'嘲讽，圣盾。'},
    {id:'assembly',name:'紧急装配',cost:3,type:'spell',faction:'forge',art:'gear',effect:{summon:['drone','drone'],armor:2},text:'召唤两只 2/1 的机械飞鸟。获得 2 点护甲。'},

    {id:'sparkbird',name:'小火鸟',cost:1,type:'minion',atk:2,hp:2,faction:'ember',art:'phoenix',token:true,text:''},
    {id:'sapling',name:'树苗',cost:1,type:'minion',atk:2,hp:2,faction:'grove',art:'sprout',token:true,text:''},
    {id:'drone',name:'机械飞鸟',cost:1,type:'minion',atk:2,hp:1,faction:'forge',art:'robot',token:true,text:''},
    {id:'coin',name:'灵光硬币',cost:0,type:'spell',faction:'neutral',art:'crystal',token:true,effect:{mana:1},text:'在本回合获得一个临时法力水晶。'}
  ];
  const classes = {
    ember:{id:'ember',name:'焰术师',hero:'莱雅',title:'焰术师',tag:'法术爆发',color:'#ef9164',intro:'用低费法术夺取节奏，以烈焰终结对手。',power:'火花',powerText:'2 费，对一个敌方角色造成 1 点伤害。',powerTarget:'enemy',powerEffect:{damage:1},art:'mage',deck:['scout','guardian','scholar','firebolt','apprentice','cinderfox','fireball','inferno','pyromancer','phoenixlord']},
    grove:{id:'grove',name:'林地守卫',hero:'希芙',title:'林地守卫',tag:'铺场成长',color:'#9cbd72',intro:'召唤树苗守住战场，让每个随从一起成长。',power:'萌芽',powerText:'2 费，召唤一只 1/1 的树苗。',powerEffect:{summonWeak:true},art:'priest',deck:['scout','wolf','scholar','seedling','bloom','barkskin','dryad','roots','wildcall','ancient']},
    forge:{id:'forge',name:'星铸师',hero:'奥伦',title:'星铸师',tag:'护甲控制',color:'#7fa8cf',intro:'叠加护甲与圣盾，在坚固防线后积蓄力量。',power:'铸甲',powerText:'2 费，获得 2 点护甲。',powerEffect:{armor:2},art:'dwarf',deck:['squire','wolf','guardian','scholar','automaton','steelguard','hammer','upgrade','forgemaster','titan']}
  };
  const keywords={taunt:{name:'嘲讽',text:'存在嘲讽随从时，敌人必须先攻击它。法术可以绕过嘲讽。'},shield:{name:'圣盾',text:'抵挡下一次受到的伤害。'},rush:{name:'突袭',text:'入场回合即可攻击随从，下回合才可攻击英雄。'},lifesteal:{name:'吸血',text:'造成的伤害会恢复己方英雄的生命。'},freeze:{name:'冻结',text:'跳过下一次攻击机会。'},spellPower:{name:'法术增效',text:'你的伤害法术额外造成 1 点伤害，可叠加。'}};
  const api={cards:Object.fromEntries(cards.map(c=>[c.id,{...c,keywords:c.keywords||[],rarity:c.rarity||'common'}])),classes,keywords,all:cards.filter(c=>!c.token),starter:id=>classes[id].deck.flatMap(x=>[x,x])};
  root.EmberCards=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
