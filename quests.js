/**
 * quests.js — Quest & Questline definitions for TW Clone
 * Quest data sourced from official InnoGames support pages.
 */

const QUESTLINES = [
  {
    id: 'construction', name: 'Construction',
    unlock: { type: 'always' },
    questline_reward: { type: 'item', name: 'Privilege' },
    quests: [
      { id:'con_01', title:"Let's get started", description:"Build a Timber camp to start production.", goals:[{type:'building',building:'wood',level:1}], rewards:[] },
      { id:'con_02', title:'Basic Production', description:"Construct your Clay pit and Iron mine.", goals:[{type:'building',building:'stone',level:1},{type:'building',building:'iron',level:1}], rewards:[] },
      { id:'con_03', title:'Improving production', description:"Upgrade your Timber camp and Clay pit to level 2.", goals:[{type:'building',building:'wood',level:2},{type:'building',building:'stone',level:2}], rewards:[] },
      { id:'con_04', title:'New and Improved', description:"Expand your Headquarters to level 2.", goals:[{type:'building',building:'main',level:2}], rewards:[] },
      { id:'con_05', title:'The Fruits of Labor', description:"Claim a reward from the Rewards tab.", goals:[{type:'claim_reward',count:1}], rewards:[] },
      { id:'con_06', title:'Getting up to speed', description:"Expand your Timber camp and Clay pit to level 3.", goals:[{type:'building',building:'wood',level:3},{type:'building',building:'stone',level:3}], rewards:[] },
      { id:'con_07', title:'Military infrastructure', description:"Expand HQ to level 3 and construct your Barracks.", goals:[{type:'building',building:'main',level:3},{type:'building',building:'barracks',level:1}], rewards:[] },
      { id:'con_08', title:'More capacity', description:"Expand your Warehouse to level 2 and Farm to level 2.", goals:[{type:'building',building:'storage',level:2},{type:'building',building:'farm',level:2}], rewards:[] },
      { id:'con_09', title:'Keep it going', description:"Expand Timber camp and Clay pit to level 4.", goals:[{type:'building',building:'wood',level:4},{type:'building',building:'stone',level:4}], rewards:[{type:'item',name:'Construction Booster (10%)'}] },
      { id:'con_10', title:'Raising Production', description:"Expand Timber camp and Clay pit to level 5, Iron mine to level 3.", goals:[{type:'building',building:'wood',level:5},{type:'building',building:'stone',level:5},{type:'building',building:'iron',level:3}], rewards:[] },
      { id:'con_11', title:'Knowledge is power', description:"Expand HQ to level 5 and construct your Smithy.", goals:[{type:'building',building:'main',level:5},{type:'building',building:'smith',level:1}], rewards:[{type:'item',name:'Flag',level:1}] },
      { id:'con_12', title:'Securing the borders', description:"Construct your Wall.", goals:[{type:'building',building:'wall',level:1}], rewards:[] },
      { id:'con_13', title:'Conducting trade', description:"Construct your Market.", goals:[{type:'building',building:'market',level:1}], rewards:[] },
      { id:'con_14', title:'Command structures', description:"Expand HQ to 7, Barracks to 5, Wall to 5.", goals:[{type:'building',building:'main',level:7},{type:'building',building:'barracks',level:5},{type:'building',building:'wall',level:5}], rewards:[{type:'item',name:'Flag',level:1}] },
      { id:'con_15', title:'Information Warfare', description:"Expand HQ to 10, Smithy to 5, and construct a Stable.", goals:[{type:'building',building:'main',level:10},{type:'building',building:'smith',level:5},{type:'building',building:'stable',level:1}], rewards:[{type:'units',unit:'spy',amount:10}] },
      { id:'con_16', title:'Building a capital I', description:"Expand Timber camp and Clay pit to 10, Iron mine to 8.", goals:[{type:'building',building:'wood',level:10},{type:'building',building:'stone',level:10},{type:'building',building:'iron',level:8}], rewards:[] },
      { id:'con_17', title:'Building a capital II', description:"Expand HQ to 12 and Wall to 10.", goals:[{type:'building',building:'main',level:12},{type:'building',building:'wall',level:10}], rewards:[] },
      { id:'con_18', title:'Building a capital III', description:"Expand Timber camp and Clay pit to 16, Iron mine to 15.", goals:[{type:'building',building:'wood',level:16},{type:'building',building:'stone',level:16},{type:'building',building:'iron',level:15}], rewards:[] },
      { id:'con_19', title:'Building a capital IV', description:"Expand your Headquarters to level 15.", goals:[{type:'building',building:'main',level:15}], rewards:[] },
      { id:'con_20', title:'The path of conquest I', description:"Expand Timber camp, Clay pit, and Iron mine to level 20.", goals:[{type:'building',building:'wood',level:20},{type:'building',building:'stone',level:20},{type:'building',building:'iron',level:20}], rewards:[] },
      { id:'con_21', title:'The path of conquest II', description:"Expand your Smithy to level 10.", goals:[{type:'building',building:'smith',level:10}], rewards:[] },
      { id:'con_22', title:'The path of conquest III', description:"Expand HQ to level 20 and Smithy to level 15.", goals:[{type:'building',building:'main',level:20},{type:'building',building:'smith',level:15}], rewards:[] },
      { id:'con_23', title:'The path of conquest IV', description:"Expand your Wall to level 20.", goals:[{type:'building',building:'wall',level:20}], rewards:[] },
      { id:'con_24', title:'The path of conquest V', description:"Construct your Academy to unlock Noble units.", goals:[{type:'building',building:'snob',level:1}], rewards:[] }
    ]
  },
  {
    id: 'looting', name: 'Looting',
    unlock: { type: 'building', building: 'barracks', level: 1 },
    questline_reward: { type: 'item', name: 'Resource Package (10%)' },
    quests: [
      { id:'loot_01', title:'Prepare to pillage', description:"Expand your Barracks to level 2.", goals:[{type:'building',building:'barracks',level:2}], rewards:[{type:'units',unit:'spear',amount:10},{type:'units',unit:'sword',amount:10}] },
      { id:'loot_02', title:'At your command!', description:"Recruit infantry units in the Barracks.", goals:[{type:'recruit_any',min:1}], rewards:[] },
      { id:'loot_03', title:'Building an army', description:"Expand your Barracks to level 3.", goals:[{type:'building',building:'barracks',level:3}], rewards:[] },
      { id:'loot_04', title:'Additional income', description:"Attack a nearby barbarian village with all of your troops.", goals:[{type:'attack',count:1}], rewards:[] },
      { id:'loot_05', title:'The beginning of an army', description:"Recruit another unit. You can queue several at a time.", goals:[{type:'recruit_any',min:1}], rewards:[{type:'units',unit:'spear',amount:10},{type:'units',unit:'sword',amount:10}] },
      { id:'loot_06', title:'Mobilisation', description:"Recruit units until you reach a population total of 40.", goals:[{type:'population',min:40}], rewards:[] },
      { id:'loot_07', title:'Reviewing Progress', description:"Read one of your battle reports.", goals:[{type:'read_report',count:1}], rewards:[] },
      { id:'loot_08', title:'To arms', description:"Go to your Farm building to establish the Militia.", goals:[{type:'use_feature',feature:'militia'}], rewards:[] },
      { id:'loot_09', title:'A second attack', description:"Attack another barbarian village.", goals:[{type:'attack',count:1}], rewards:[] },
      { id:'loot_10', title:'Two attacks', description:"Attack and plunder 2 villages.", goals:[{type:'plunder',total:2}], rewards:[] },
      { id:'loot_11', title:'Burning and looting', description:"Attack and plunder 5 villages.", goals:[{type:'plunder',total:5}], rewards:[{type:'item',name:'Loot Assistant (3 days)'}] },
      { id:'loot_12', title:'Looting made easy', description:"Create a template in the Loot Assistant and use it to attack a barbarian village.", goals:[{type:'use_feature',feature:'loot_assistant'}], rewards:[] },
      { id:'loot_13', title:'Increase the pillaging', description:"Attack and plunder 20 villages.", goals:[{type:'plunder',total:20}], rewards:[] }
    ]
  },
  {
    id: 'paladin_training', name: 'Paladin Training',
    unlock: { type: 'building', building: 'main', level: 4 },
    questline_reward: { type: 'item', name: 'Weapon Master' },
    quests: [
      { id:'pal_01', title:'A worthy monument', description:"Construct your Statue.", goals:[{type:'building',building:'statue',level:1}], rewards:[] },
      { id:'pal_02', title:'The strongest warrior', description:"Recruit a Paladin from your Statue.", goals:[{type:'recruit_paladin',count:1}], rewards:[{type:'items',name:'Flag',amount:3}] },
      { id:'pal_03', title:'Beginning of a journey', description:"Gain enough experience to reach paladin level 2.", goals:[{type:'paladin_level',level:2}], rewards:[] },
      { id:'pal_04', title:'New kind of knowledge', description:"Use a Skill Book to teach your paladin a new skill.", goals:[{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_05', title:'Growing stronger', description:"Gain enough experience to reach paladin level 5.", goals:[{type:'paladin_level',level:5}], rewards:[] },
      { id:'pal_06', title:'Advanced training', description:"Reach paladin level 8 and use a second-tier Skill Book.", goals:[{type:'paladin_level',level:8},{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_07', title:'Journeyman', description:"Use Skill Books to improve your paladin's known skills.", goals:[{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_08', title:'Expert studies', description:"Reach paladin level 16 and use a third-tier Skill Book.", goals:[{type:'paladin_level',level:16},{type:'use_skill_book',count:1}], rewards:[] }
    ]
  },
  {
    id: 'paladin_revival', name: 'Paladin Revival',
    unlock: { type: 'event', event: 'paladin_died' },
    questline_reward: { type: 'item', name: 'Instant Paladin Revive' },
    quests: [
      { id:'prev_01', title:'Second chance', description:"Your Paladin was defeated. Revive them at the Statue — experience and skills remain!", goals:[{type:'revive_paladin',count:1}], rewards:[] }
    ]
  },
  {
    id: 'another_paladin', name: 'Another Paladin',
    unlock: { type: 'village_count', min: 3 },
    questline_reward: { type: 'item', name: 'Instant Paladin Recruit' },
    quests: [
      { id:'apal_01', title:'Second Paladin', description:"Recruit your second Paladin now that you have your third village.", goals:[{type:'paladin_count',min:2}], rewards:[] }
    ]
  },
  {
    id: 'resources', name: 'Resources',
    unlock: { type: 'building', building: 'market', level: 1 },
    questline_reward: { type: 'item', name: 'War Effort' },
    quests: [
      { id:'res_01', title:'Wheeling and dealing', description:"Create a resource trade offer in the Market.", goals:[{type:'create_trade_offer',count:1}], rewards:[{type:'item',name:'Flag',amount:1}] },
      { id:'res_02', title:'The Merchant', description:"Expand your Market to level 5.", goals:[{type:'building',building:'market',level:5}], rewards:[] },
      { id:'res_03', title:'Salesman', description:"Visit the Premium Exchange screen.", goals:[{type:'visit_screen',screen:'premium_exchange'}], rewards:[] },
      { id:'res_04', title:'Flying the colours', description:"Assign a flag to your village from the overview.", goals:[{type:'use_feature',feature:'assign_flag'}], rewards:[{type:'item',name:'Flag',amount:1}] }
    ]
  },
  {
    id: 'diplomacy', name: 'Diplomacy',
    unlock: { type: 'points', min: 170 },
    questline_reward: { type: 'item', name: 'Academy Edict' },
    quests: [
      { id:'dip_01', title:'A worthy name', description:"Change the name of your village in the Headquarters.", goals:[{type:'rename_village'}], rewards:[] },
      { id:'dip_02', title:'Looks matter', description:"Update your personal profile text.", goals:[{type:'update_profile'}], rewards:[] },
      { id:'dip_03', title:'Create your account', description:"Fully register your account.", goals:[{type:'registered_account'}], rewards:[] },
      { id:'dip_04', title:'Wisdom of the ancients', description:"Visit the mentoring system.", goals:[{type:'visit_screen',screen:'mentoring'}], rewards:[] },
      { id:'dip_05', title:'Wisdom of the ancients (Veteran)', description:"As a veteran, decide if you want to mentor new players.", goals:[{type:'visit_screen',screen:'mentoring'}], rewards:[] },
      { id:'dip_06', title:'Making contacts', description:"Write a message to another player.", goals:[{type:'send_message',count:1}], rewards:[] },
      { id:'dip_07', title:'Evacuation', description:"Send your troops as Support to another village.", goals:[{type:'send_support',count:1}], rewards:[] },
      { id:'dip_08', title:'Home Alone', description:"Visit the tribe screen.", goals:[{type:'visit_screen',screen:'tribe'}], rewards:[] },
      { id:'dip_09', title:'To the top', description:"Check the Ranking Screen.", goals:[{type:'visit_screen',screen:'ranking'}], rewards:[] },
      { id:'dip_10', title:'Part of the Community', description:"Visit the official community forum.", goals:[{type:'visit_screen',screen:'forum'}], rewards:[] },
      { id:'dip_11', title:'Shape the future', description:"Visit the endgame screen in the ranking menu.", goals:[{type:'visit_screen',screen:'endgame'}], rewards:[] }
    ]
  },
  {
    id: 'tribe', name: 'Tribe',
    unlock: { type: 'event', event: 'joined_tribe' },
    questline_reward: { type: 'item', name: 'Sigil of Distress' },
    quests: [
      { id:'tribe_01', title:'Power of the tribes', description:"Become a member of a tribe.", goals:[{type:'join_tribe'}], rewards:[] },
      { id:'tribe_02', title:'The meeting place', description:"Write a post in the tribal forum.", goals:[{type:'post_in_forum',count:1}], rewards:[] },
      { id:'tribe_03', title:'The embassy', description:"Check your diplomacy screen.", goals:[{type:'visit_screen',screen:'diplomacy'}], rewards:[] },
      { id:'tribe_04', title:'Tribe power', description:"Visit the tribe level screen and check tribe skills.", goals:[{type:'visit_screen',screen:'tribe_skills'}], rewards:[] }
    ]
  }
];

// Building key → your DB column name mapping
const BUILDING_KEY_MAP = {
  main:'main', barracks:'barracks', stable:'stable', garage:'garage',
  snob:'snob', smith:'smith', place:'place', statue:'statue',
  market:'market', wood:'wood', stone:'stone', iron:'iron',
  farm:'farm', storage:'storage', wall:'wall', church:'church'
};

function isQuestlineUnlocked(ql, gs) {
  const u = ql.unlock;
  switch (u.type) {
    case 'always': return true;
    case 'building': return ((gs.buildings||{})[BUILDING_KEY_MAP[u.building]||u.building]||0) >= u.level;
    case 'points':   return (gs.points||0) >= u.min;
    case 'event':    return (gs.events||[]).includes(u.event);
    case 'village_count': return (gs.village_count||1) >= u.min;
    default: return false;
  }
}

function checkGoal(goal, gs) {
  switch (goal.type) {
    case 'building':        return ((gs.buildings||{})[BUILDING_KEY_MAP[goal.building]||goal.building]||0) >= goal.level;
    case 'claim_reward':    return (gs.rewards_claimed||0) >= (goal.count||1);
    case 'attack':          return (gs.attacks_sent||0) >= (goal.count||1);
    case 'plunder':         return (gs.plunder_count||0) >= (goal.total||1);
    case 'population':      return (gs.population||0) >= (goal.min||1);
    case 'read_report':     return (gs.reports_read||0) >= (goal.count||1);
    case 'use_feature':     return (gs.features_used||[]).includes(goal.feature);
    case 'visit_screen':    return (gs.screens_visited||[]).includes(goal.screen);
    case 'send_message':    return (gs.messages_sent||0) >= (goal.count||1);
    case 'send_support':    return (gs.support_sent||0) >= (goal.count||1);
    case 'create_trade_offer': return (gs.trade_offers||0) >= (goal.count||1);
    case 'recruit_any':     return (gs.units_ever_recruited||0) >= (goal.min||1);
    case 'recruit_paladin': return (gs.paladins_recruited||0) >= (goal.count||1);
    case 'paladin_count':   return (gs.paladins_recruited||0) >= (goal.min||1);
    case 'revive_paladin':  return (gs.paladins_revived||0) >= (goal.count||1);
    case 'paladin_level':   return (gs.paladin?.level||0) >= goal.level;
    case 'use_skill_book':  return (gs.skill_books_used||0) >= (goal.count||1);
    case 'join_tribe':      return !!(gs.tribe?.id);
    case 'post_in_forum':   return (gs.forum_posts||0) >= (goal.count||1);
    case 'rename_village':  return !!(gs.village_renamed);
    case 'update_profile':  return !!(gs.profile_updated);
    case 'registered_account': return !!(gs.account_registered);
    default: return false;
  }
}

function computeQuestState(progress={}, gameState={}) {
  const state = {};
  for (const ql of QUESTLINES) {
    const unlocked = isQuestlineUnlocked(ql, gameState);
    let prevCompleted = true;
    const questsState = ql.quests.map(quest => {
      const alreadyDone = progress[quest.id]?.completed === true;
      const available = unlocked && prevCompleted;
      const goals = quest.goals.map(g => ({ ...g, done: alreadyDone || checkGoal(g, gameState) }));
      const allDone = goals.every(g => g.done);
      const completed = alreadyDone || (available && allDone);
      prevCompleted = completed;
      return { id:quest.id, title:quest.title, description:quest.description, available, completed, goals, rewards:quest.rewards };
    });
    const completedCount = questsState.filter(q=>q.completed).length;
    state[ql.id] = {
      id:ql.id, name:ql.name, unlocked,
      completed: completedCount === ql.quests.length,
      questline_reward: ql.questline_reward,
      quests: questsState,
      progress: `${completedCount}/${ql.quests.length}`
    };
  }
  return state;
}

const BUILDING_REWARD_TABLE = {
  main:     {2:{wood:80,stone:80,iron:30},3:{wood:150,stone:120,iron:60},5:{wood:400,stone:350,iron:180},7:{wood:900,stone:700,iron:350},10:{wood:2000,stone:1500,iron:800},12:{wood:3500,stone:2800,iron:1400},15:{wood:6000,stone:5000,iron:2500},20:{wood:15000,stone:12000,iron:6000}},
  barracks: {1:{wood:80,stone:60,iron:40},2:{wood:150,stone:100,iron:70},3:{wood:280,stone:180,iron:110},5:{wood:700,stone:500,iron:280}},
  wood:     {1:{wood:50,stone:0,iron:0},2:{wood:100,stone:0,iron:0},3:{wood:170,stone:0,iron:0},4:{wood:260,stone:0,iron:0},5:{wood:380,stone:0,iron:0},10:{wood:1100,stone:0,iron:0},16:{wood:3800,stone:0,iron:0},20:{wood:7500,stone:0,iron:0}},
  stone:    {1:{wood:0,stone:50,iron:0},2:{wood:0,stone:100,iron:0},3:{wood:0,stone:170,iron:0},4:{wood:0,stone:260,iron:0},5:{wood:0,stone:380,iron:0},10:{wood:0,stone:1100,iron:0},16:{wood:0,stone:3800,iron:0},20:{wood:0,stone:7500,iron:0}},
  iron:     {1:{wood:0,stone:0,iron:50},3:{wood:0,stone:0,iron:170},8:{wood:0,stone:0,iron:750},15:{wood:0,stone:0,iron:2800},20:{wood:0,stone:0,iron:6500}},
  farm:     {1:{wood:40,stone:30,iron:0},2:{wood:80,stone:60,iron:0}},
  storage:  {1:{wood:60,stone:60,iron:20},2:{wood:120,stone:120,iron:40}},
  wall:     {1:{wood:0,stone:100,iron:80},5:{wood:0,stone:500,iron:300},10:{wood:0,stone:2000,iron:1200},20:{wood:0,stone:8000,iron:5000}},
  smith:    {1:{wood:100,stone:80,iron:60},5:{wood:600,stone:500,iron:300},10:{wood:2000,stone:1600,iron:1000},15:{wood:5000,stone:4000,iron:2500}},
  stable:   {1:{wood:200,stone:150,iron:100}},
  market:   {1:{wood:100,stone:100,iron:50},5:{wood:600,stone:600,iron:300}},
  statue:   {1:{wood:150,stone:100,iron:80}},
  snob:     {1:{wood:1000,stone:800,iron:600}}
};

function getClaimableRewards(buildings={}, claimedIds=[]) {
  const out = [];
  for (const [building, levels] of Object.entries(BUILDING_REWARD_TABLE)) {
    const cur = buildings[BUILDING_KEY_MAP[building]||building] || 0;
    for (const [lvlStr, reward] of Object.entries(levels)) {
      const level = parseInt(lvlStr);
      const id = `${building}_${level}`;
      if (cur >= level && !claimedIds.includes(id)) out.push({id, building, level, reward});
    }
  }
  return out;
}

module.exports = { QUESTLINES, computeQuestState, getClaimableRewards, BUILDING_REWARD_TABLE, BUILDING_KEY_MAP };
