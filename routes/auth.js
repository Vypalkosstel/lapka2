
function calculateBattle(attackerUnits, defenderUnits, defenderBuildings) {
  // Špehové bojují jen proti špehům
  const attackerSpies = attackerUnits.spy || 0;
  const defenderSpies = defenderUnits.spy || 0;
  let attackerSpyLoss = 0, defenderSpyLoss = 0;
  if (attackerSpies > 0 && defenderSpies > 0) {
    const spyRatio = defenderSpies / (attackerSpies + defenderSpies);
    attackerSpyLoss = Math.min(attackerSpies, Math.round(attackerSpies * spyRatio));
    defenderSpyLoss = Math.min(defenderSpies, Math.round(defenderSpies * (1 - spyRatio)));
  } else if (attackerSpies > 0 && defenderSpies === 0) {
    attackerSpyLoss = 0; // bez obranných špehů útočníci přežijí
  }

  // Pouze špehové = průzkum
  const onlySpies = Object.keys(attackerUnits).every(t => t === 'spy' || (attackerUnits[t] || 0) === 0);
  if (onlySpies) {
    const survivingSpies = attackerSpies - attackerSpyLoss;
    return {
      attackerWins: survivingSpies > 0, luck: 0,
      totalAttack: 0, totalDefense: 0,
      attackerLosses: { spy: attackerSpyLoss },
      defenderLosses: { spy: defenderSpyLoss },
      wallDamage: 0, spySuccess: survivingSpies > 0,
      stolenResources: { _capacity: 0 }
    };
  }

  const combatTypes = Object.keys(UNITS).filter(t => t !== 'spy');

  // Luck: ±25% aplikované na útočnou sílu (z pohledu útočníka)
  const luck = (Math.random() * 0.5) - 0.25; // -0.25 až +0.25
  const luckMultiplier = 1 + luck;

  // Útočná síla
  let totalAttackBase = 0;
  combatTypes.forEach(type => {
    const amt = attackerUnits[type] || 0;
    const u = UNITS[type];
    if (u && amt > 0) totalAttackBase += u.attack * amt;
  });
  const totalAttack = Math.round(totalAttackBase * luckMultiplier);

  // Obrana jednotek - pěchota vs pěchota, kavalérie vs kavalérie
  let totalDefenseInf = 0, totalDefenseCav = 0;
  combatTypes.forEach(type => {
    const amt = defenderUnits[type] || 0;
    const u = UNITS[type];
    if (u && amt > 0) {
      totalDefenseInf += u.defense * amt;
      totalDefenseCav += (u.defense_cav || u.defense) * amt;
    }
  });

  // Rozděl útok na pěchotní a kavalérní část
  let infAttack = 0, cavAttack = 0;
  combatTypes.forEach(type => {
    const amt = attackerUnits[type] || 0;
    const u = UNITS[type];
    if (!u || amt === 0) return;
    const str = u.attack * amt * luckMultiplier;
    if (['light_cav','archer_cav','heavy_cav'].includes(type)) cavAttack += str;
    else infAttack += str;
  });
  const totalAttackForWall = infAttack + cavAttack;

  // Beranidla snižují efektivní level hradeb - vzorec: ramsNeeded = 2*1.09^wallLevel per level
  const wallBuilding = defenderBuildings.find(b => b.type === 'wall');
  const wallLevel = wallBuilding ? wallBuilding.level : 0;
  const rams = attackerUnits.ram || 0;
  let wallReduction = 0;
  if (rams > 0 && wallLevel > 0) {
    // Kolik levelů hradeb dokáží beranidla snížit
    for (let lvl = wallLevel; lvl > 0; lvl--) {
      const ramsNeeded = Math.ceil(2 * Math.pow(1.09, lvl));
      if (rams >= ramsNeeded * (wallReduction + 1)) wallReduction++;
      else break;
    }
    wallReduction = Math.min(wallLevel, wallReduction);
  }
  const effectiveWallLevel = wallLevel - wallReduction;

  // Hradební bonus: 1.037^wallLevel na obranu jednotek
  // + základní obrana hradeb: 20 + 50*wallLevel (rozdělena dle složení útoku)
  const wallMultiplier = effectiveWallLevel > 0 ? Math.pow(1.037, effectiveWallLevel) : 1;
  const wallBaseTotal = effectiveWallLevel > 0 ? (20 + 50 * effectiveWallLevel) : 0;

  // Základní obrana hradeb rozdělena dle složení útoku
  const wallBaseInf = totalAttackForWall > 0 ? wallBaseTotal * (infAttack / totalAttackForWall) : wallBaseTotal / 2;
  const wallBaseCav = totalAttackForWall > 0 ? wallBaseTotal * (cavAttack / totalAttackForWall) : wallBaseTotal / 2;

  const effectiveDefenseInf = Math.round(totalDefenseInf * wallMultiplier + wallBaseInf);
  const effectiveDefenseCav = Math.round(totalDefenseCav * wallMultiplier + wallBaseCav);

  // Celková efektivní obrana (vážený průměr dle složení útoku)
  let effectiveDefense;
  if (infAttack + cavAttack === 0) {
    effectiveDefense = Math.max(1, Math.round((effectiveDefenseInf + effectiveDefenseCav) / 2));
  } else {
    effectiveDefense = Math.max(1, Math.round(
      (effectiveDefenseInf * infAttack + effectiveDefenseCav * cavAttack) / (infAttack + cavAttack)
    ));
  }

  const attackerWins = totalAttack > effectiveDefense;

  // Ztráty - square root formula z originálního DK
  // winner_loss_ratio = (loser/winner)^0.5 / (winner/loser)
  let attackerLosses = {}, defenderLosses = {};
  if (attackerWins) {
    // Obránce ztrácí vše
    combatTypes.forEach(type => { defenderLosses[type] = defenderUnits[type] || 0; });
    // Útočník: winner_loss_ratio = (def/atk)^1.5
    const ratio = Math.pow(effectiveDefense / Math.max(1, totalAttack), 1.5);
    combatTypes.forEach(type => {
      const amt = attackerUnits[type] || 0;
      attackerLosses[type] = Math.min(amt, Math.round(amt * ratio));
    });
  } else {
    // Útočník ztrácí vše
    combatTypes.forEach(type => { attackerLosses[type] = attackerUnits[type] || 0; });
    // Obránce: winner_loss_ratio = (atk/def)^1.5
    const ratio = Math.pow(totalAttack / Math.max(1, effectiveDefense), 1.5);
    combatTypes.forEach(type => {
      const amt = defenderUnits[type] || 0;
      defenderLosses[type] = Math.min(amt, Math.round(amt * ratio));
    });
  }

  // Špehové ztráty
  attackerLosses.spy = attackerSpyLoss;
  // Špehy obránce zemřou všichni pokud útočník vyhrál, jinak jen spy vs spy ztráty
  defenderLosses.spy = attackerWins ? defenderSpies : defenderSpyLoss;

  // Poškození hradeb beranidly po boji
  const survivingRams = (attackerUnits.ram || 0) - (attackerLosses.ram || 0);
  let wallDamage = 0;
  if (wallLevel > 0 && survivingRams > 0) {
    // Vzorec: levels_downgraded = (rams - 2*1.09^wallLevel) / (4*1.09^wallLevel) + 1
    const ramsBase = 2 * Math.pow(1.09, wallLevel);
    if (attackerWins) {
      wallDamage = Math.max(0, Math.min(wallLevel, Math.floor((survivingRams - ramsBase) / (2 * ramsBase) + 1)));
    } else {
      // Při prohře - poměrné poškození
      const defLostRatio = effectiveDefense > 0 ? Math.min(1, totalAttack / effectiveDefense) : 0;
      const effectiveRams = Math.floor(survivingRams * defLostRatio);
      wallDamage = Math.max(0, Math.min(wallLevel, Math.floor((effectiveRams - ramsBase) / (2 * ramsBase) + 1)));
    }
  }

  // Kapacita rabování
  let carryCapacity = 0;
  combatTypes.forEach(type => {
    const surviving = (attackerUnits[type] || 0) - (attackerLosses[type] || 0);
    const u = UNITS[type];
    if (u && surviving > 0) carryCapacity += u.carry * surviving;
  });

  // Katapulty
  const survivingCatapults = (attackerUnits.catapult || 0) - (attackerLosses.catapult || 0);
  const catapultDamage = attackerWins ? Math.floor(survivingCatapults / 5) : 0;

  const survivingSpiesCombined = attackerSpies - attackerSpyLoss;
  return {
    attackerWins, luck: Math.round(luck * 100),
    totalAttack, totalDefense: effectiveDefense,
    attackerLosses, defenderLosses,
    wallDamage, catapultDamage,
    spySuccess: survivingSpiesCombined > 0,
    stolenResources: { _capacity: carryCapacity }
  };
}
const { computeQuestState, getClaimableRewards } = require('../quests');
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const Database = require('better-sqlite3');
const db = new Database('./game.sqlite');
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
db.exec('CREATE TABLE IF NOT EXISTS worlds (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, speed INTEGER DEFAULT 1, active INTEGER DEFAULT 1)');
db.exec('CREATE TABLE IF NOT EXISTS barbarian_attacks (id INTEGER PRIMARY KEY AUTOINCREMENT, attacker_village_id INTEGER, barb_village_id INTEGER, units_sent TEXT, arrive_time INTEGER, status TEXT DEFAULT \'traveling\', created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS villages (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, world_id INTEGER, name TEXT, x INTEGER, y INTEGER, last_updated INTEGER DEFAULT 0, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(world_id) REFERENCES worlds(id))');
db.exec('CREATE TABLE IF NOT EXISTS resources (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER UNIQUE, wood REAL DEFAULT 100, clay REAL DEFAULT 100, iron REAL DEFAULT 100, FOREIGN KEY(village_id) REFERENCES villages(id))');
db.exec('CREATE TABLE IF NOT EXISTS buildings (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER, type TEXT, level INTEGER DEFAULT 0, upgrade_finish INTEGER DEFAULT 0, FOREIGN KEY(village_id) REFERENCES villages(id))');
db.exec('CREATE TABLE IF NOT EXISTS units (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER UNIQUE, spear INTEGER DEFAULT 0, sword INTEGER DEFAULT 0, axe INTEGER DEFAULT 0, archer INTEGER DEFAULT 0, spy INTEGER DEFAULT 0, light_cav INTEGER DEFAULT 0, archer_cav INTEGER DEFAULT 0, heavy_cav INTEGER DEFAULT 0, ram INTEGER DEFAULT 0, catapult INTEGER DEFAULT 0, paladin INTEGER DEFAULT 0, noble INTEGER DEFAULT 0)');
db.exec('CREATE TABLE IF NOT EXISTS attacks (id INTEGER PRIMARY KEY AUTOINCREMENT, attacker_village_id INTEGER, defender_village_id INTEGER, units_sent TEXT, arrive_time INTEGER, status TEXT DEFAULT \'traveling\', created_at INTEGER, return_time INTEGER DEFAULT 0, catapult_target TEXT DEFAULT \'townhall\')');
db.exec('CREATE TABLE IF NOT EXISTS support (id INTEGER PRIMARY KEY AUTOINCREMENT, from_village_id INTEGER, to_village_id INTEGER, units TEXT, arrive_time INTEGER, status TEXT DEFAULT \'traveling\', created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, from_user_id INTEGER, to_user_id INTEGER, subject TEXT, body TEXT, read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
db.exec('CREATE TABLE IF NOT EXISTS battle_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, attacker_user_id INTEGER, defender_user_id INTEGER, attacker_village_id INTEGER, defender_village_id INTEGER, attacker_units_sent TEXT, attacker_losses TEXT, defender_losses TEXT, stolen_wood INTEGER DEFAULT 0, stolen_clay INTEGER DEFAULT 0, stolen_iron INTEGER DEFAULT 0, wall_before INTEGER DEFAULT 0, wall_after INTEGER DEFAULT 0, attacker_wins INTEGER DEFAULT 0, total_attack INTEGER DEFAULT 0, total_defense INTEGER DEFAULT 0, created_at INTEGER, spy_buildings TEXT, spy_units TEXT, spy_resources TEXT, read INTEGER DEFAULT 0)');
db.exec('CREATE TABLE IF NOT EXISTS build_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER, building_type TEXT, target_level INTEGER, finish_time INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS training_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER, unit_type TEXT, amount INTEGER, finish_time INTEGER, given INTEGER DEFAULT 0, created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS research (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER, unit_type TEXT, researched INTEGER DEFAULT 0)');
db.exec('CREATE TABLE IF NOT EXISTS research_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER, unit_type TEXT, finish_time INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS spy_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, attacker_user_id INTEGER, defender_village_id INTEGER, buildings TEXT, units TEXT, resources TEXT, created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS coins (id INTEGER PRIMARY KEY AUTOINCREMENT, village_id INTEGER UNIQUE, amount INTEGER DEFAULT 0)');
db.exec('CREATE TABLE IF NOT EXISTS player_nobles (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, world_id INTEGER, nobles_created INTEGER DEFAULT 0, UNIQUE(user_id, world_id))');
db.exec('CREATE TABLE IF NOT EXISTS tribes (id INTEGER PRIMARY KEY AUTOINCREMENT, world_id INTEGER, name TEXT, tag TEXT, leader_id INTEGER, description TEXT, created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS tribe_members (id INTEGER PRIMARY KEY AUTOINCREMENT, tribe_id INTEGER, user_id INTEGER, role TEXT DEFAULT \'member\', joined_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS tribe_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, tribe_id INTEGER, user_id INTEGER, message TEXT, created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS tribe_diplomacy (id INTEGER PRIMARY KEY AUTOINCREMENT, tribe1_id INTEGER, tribe2_id INTEGER, status TEXT, created_at INTEGER)');
db.exec('CREATE TABLE IF NOT EXISTS barbarian_villages (id INTEGER PRIMARY KEY AUTOINCREMENT, world_id INTEGER, name TEXT, x INTEGER, y INTEGER, points INTEGER DEFAULT 26, wall_level INTEGER DEFAULT 0, wood REAL DEFAULT 500, clay REAL DEFAULT 500, iron REAL DEFAULT 500, last_updated INTEGER DEFAULT 0, buildings TEXT, loyalty INTEGER DEFAULT 100)');
db.exec('CREATE TABLE IF NOT EXISTS player_items (id INTEGER PRIMARY KEY AUTOINCREMENT, player_id INTEGER NOT NULL, item_id TEXT NOT NULL, instance_id INTEGER DEFAULT 0, amount INTEGER DEFAULT 1, is_new INTEGER DEFAULT 1, expires_at INTEGER DEFAULT NULL, created_at INTEGER DEFAULT (strftime(\'%s\',\'now\')), FOREIGN KEY (player_id) REFERENCES users(id))');
db.exec('CREATE TABLE IF NOT EXISTS quest_progress (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, quest_id TEXT NOT NULL, completed_at INTEGER, UNIQUE(user_id, quest_id))');
db.exec('CREATE TABLE IF NOT EXISTS quest_rewards_claimed (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, reward_id TEXT NOT NULL, claimed_at INTEGER, UNIQUE(user_id, reward_id))');
const world = db.prepare('SELECT id FROM worlds WHERE slug = ?').get('s1');
if (!world) { db.prepare('INSERT INTO worlds (name, slug, speed) VALUES (?, ?, ?)').run('Svět 1', 's1', 1); }
function initVillage(villageId) {
  const res = db.prepare('SELECT id FROM resources WHERE village_id = ?').get(villageId);
  if (!res) { db.prepare('INSERT INTO resources (village_id, wood, clay, iron) VALUES (?, 800, 800, 800)').run(villageId); }
  const unitRow = db.prepare('SELECT id FROM units WHERE village_id = ?').get(villageId);
  if (!unitRow) { db.prepare('INSERT INTO units (village_id) VALUES (?)').run(villageId); }
  const buildings = ['townhall', 'barracks', 'smithy', 'stable', 'workshop', 'manor', 'statue', 'market', 'wood_camp', 'clay_pit', 'iron_mine', 'warehouse', 'farm', 'hiding_place', 'wall', 'courtyard'];
  buildings.forEach(type => {
    const b = db.prepare('SELECT id FROM buildings WHERE village_id = ? AND type = ?').get(villageId, type);
    const startLevel = ['townhall','warehouse','farm','courtyard','wood_camp','clay_pit','iron_mine'].includes(type) ? 1 : 0;
    if (!b) { db.prepare('INSERT INTO buildings (village_id, type, level) VALUES (?, ?, ?)').run(villageId, type, startLevel); }
    // Inicializuj coins pro vesnici
    const coinsRow = db.prepare('SELECT * FROM coins WHERE village_id = ?').get(villageId);
    if (!coinsRow) db.prepare('INSERT INTO coins (village_id, amount) VALUES (?, 0)').run(villageId);
  });
}
function getProduction(level) { return Math.round(30 * Math.pow(1.2, level)); }
function getFarmCapacity(level) {
  const caps = [0,240,281,329,386,452,530,622,729,854,1002,1174,1376,1613,1891,2216,2598,3045,3569,4183,4904,5748,6737,7896,9255,10848,12715,14904,17469,20476,24000];
  return caps[Math.min(level, caps.length-1)] || 182609;
}

function getUsedPopulation(villageId) {
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(villageId);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(villageId);
  let pop = 0;
  buildings.forEach(b => {
    if (b.level > 0) {
      pop += getTotalBuildingPop(b.type, b.level);
    }
  });
  // Jednotky ve vesnici
  if (units) Object.keys(UNITS).forEach(t => { pop += (units[t] || 0) * (UNITS[t]?.pop || 1); });
  // Jednotky ve výrobní frontě (jen nevyrobené - odečteme již vydané)
  const trainingQueue = db.prepare("SELECT unit_type, amount, given FROM training_queue WHERE village_id = ?").all(villageId);
  trainingQueue.forEach(q => { if(UNITS[q.unit_type]) pop += Math.max(0, (q.amount || 0) - (q.given || 0)) * (UNITS[q.unit_type].pop || 1); });
  // Budovy ve frontě stavby
  const buildQueue = db.prepare("SELECT building_type, target_level FROM build_queue WHERE village_id = ?").all(villageId);
  buildQueue.forEach(q => { pop += getBuildingPopCost(q.building_type, q.target_level); });
  // Cestující jednotky (útoky, barb útoky, podpory)
  const travelAttacks = db.prepare("SELECT units_sent FROM attacks WHERE attacker_village_id = ? AND status = 'traveling'").all(villageId);
  travelAttacks.forEach(a => { const u=JSON.parse(a.units_sent); Object.keys(u).forEach(t => { if(UNITS[t]) pop += (u[t]||0)*(UNITS[t].pop||1); }); });
  const travelBarb = db.prepare("SELECT units_sent FROM barbarian_attacks WHERE attacker_village_id = ? AND status IN ('traveling','processing')").all(villageId);
  travelBarb.forEach(a => { const u=JSON.parse(a.units_sent); Object.keys(u).forEach(t => { if(UNITS[t]) pop += (u[t]||0)*(UNITS[t].pop||1); }); });
  const travelSupport = db.prepare("SELECT units FROM support WHERE from_village_id = ? AND status IN ('traveling','active')").all(villageId);
  travelSupport.forEach(s => { const u=JSON.parse(s.units); Object.keys(u).forEach(t => { if(UNITS[t]) pop += (u[t]||0)*(UNITS[t].pop||1); }); });
  return pop;
}

function getCapacity(level) {
  if (level <= 0) return 0;
  const caps = [0,1000,1229,1512,1859,2285,2810,3454,4247,5222,6420,7893,9705,11932,14671,18040,22184,27284,33551,41263,50762,62442,76812,94491,116225,142983,175906,216350,266111,327226,400000];
  return caps[Math.min(level, caps.length-1)] || 400000;
}

function meetsRequirements(type, buildings) {
  const lvl = t => (buildings.find(b => b.type === t)?.level || 0);
  const reqs = {
    townhall:  [],
    wood_camp: [],
    clay_pit:  [],
    iron_mine: [],
    farm:      [],
    warehouse: [],
    market:    [],
    barracks:  [{ type: 'townhall', level: 3 }],
    smithy:    [{ type: 'barracks', level: 1 }, { type: 'townhall', level: 5 }],
    stable:    [{ type: 'barracks', level: 5 }, { type: 'smithy', level: 5 }, { type: 'townhall', level: 10 }],
    workshop:  [{ type: 'townhall', level: 12 }, { type: 'smithy', level: 10 }],
    manor:     [{ type: 'townhall', level: 20 }, { type: 'smithy', level: 20 }, { type: 'market', level: 10 }],
    hiding_place: [],
    wall:      [{ type: 'barracks', level: 1 }]
  };
  return (reqs[type] || []).every(r => lvl(r.type) >= r.level);
}


function getBuildingPoints(type, level) {
  if (level === 0) return 0;
  const pts = {
    townhall:  [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795,954,1145,1374,1648,1978],
    wood_camp: [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795],
    clay_pit:  [0,16,19,23,28,33,40,48,57,69,83,99,119,143,171,205,247,296,355,426,511,613,736,883,1060,1272],
    iron_mine: [0,20,24,29,35,41,50,60,72,86,103,124,149,178,214,257,308,370,444,532,639],
    farm:      [0,24,29,35,41,50,60,72,86,103,124,149,178,214,257,308],
    warehouse: [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319],
    market:    [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128],
    barracks:  [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795],
    smithy:    [0,42,50,60,72,87,105,125,150,181,217,260,312,374,449,539,647,777,932,1118,1342],
    stable:    [0,19,23,27,33,39,47,57,68,82,98,118,141,169,203,244,293,351,422,506,607],
    workshop:  [0,24,27,33,39,47,57,68,82,98,118,141,169,203,244,293,351,422,506,607],
    manor:     [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795],
    wall:      [0,6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187]
  };
  const arr = pts[type] || [];
  return arr[Math.min(level, arr.length-1)] || 0;
}

function getVillagePoints(villageId, db) {
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(villageId);
  return buildings.reduce((sum, b) => sum + getBuildingPoints(b.type, b.level), 0);
}


const UNITS = {
  spear:      { name: 'Kopiník',           icon: '🗡️',  wood: 50,  clay: 30,  iron: 10,  pop: 1,  attack: 10,  defense: 15, defense_cav: 45, speed: 18, carry: 25,  building: 'barracks', req_level: 1  },
  sword:      { name: 'Šermíř',            icon: '⚔️',  wood: 30,  clay: 30,  iron: 70,  pop: 1,  attack: 25,  defense: 50, defense_cav: 15, speed: 22, carry: 15,  building: 'barracks', req_level: 3  },
  axe:        { name: 'Sekerník',          icon: '🪓',  wood: 60,  clay: 30,  iron: 40,  pop: 1,  attack: 40,  defense: 10, defense_cav: 5,  speed: 18, carry: 10,  building: 'barracks', req_level: 5  },
  archer:     { name: 'Lučištník',         icon: '🏹',  wood: 100, clay: 30,  iron: 60,  pop: 1,  attack: 15,  defense: 50, defense_cav: 40, speed: 18, carry: 10,  building: 'barracks', req_level: 7,  smithy_req: 3 },
  spy:        { name: 'Špeh',              icon: '🕵️', wood: 50,  clay: 50,  iron: 20,  pop: 2,  attack: 0,   defense: 2,  defense_cav: 1,  speed: 9,  carry: 0,   building: 'stable',   req_level: 1  },
  light_cav:  { name: 'Lehká kavalérie',   icon: '🐴',  wood: 125, clay: 100, iron: 250, pop: 4,  attack: 130, defense: 30, defense_cav: 40, speed: 10, carry: 80,  building: 'stable',   req_level: 3  },
  archer_cav: { name: 'Lučištník na koni', icon: '🏇',  wood: 250, clay: 100, iron: 150, pop: 5,  attack: 120, defense: 40, defense_cav: 30, speed: 10, carry: 50,  building: 'stable',   req_level: 5  },
  heavy_cav:  { name: 'Těžká kavalérie',   icon: '🛡️', wood: 200, clay: 150, iron: 600, pop: 6,  attack: 150, defense: 200,defense_cav: 80, speed: 11, carry: 50,  building: 'stable',   req_level: 7  },
  ram:        { name: 'Beranidlo',         icon: '🔨',  wood: 300, clay: 200, iron: 200, pop: 5,  attack: 2,   defense: 20, defense_cav: 50, speed: 30, carry: 0,   building: 'workshop', req_level: 1  },
  catapult:   { name: 'Katapult',          icon: '💣',  wood: 320, clay: 400, iron: 100, pop: 8,  attack: 100, defense: 100,defense_cav: 50, speed: 30, carry: 0,   building: 'workshop', req_level: 3  },
  paladin:    { name: 'Paladin',           icon: '✨',  wood: 20,  clay: 20,  iron: 40,  pop: 10, attack: 150, defense: 250,defense_cav: 400,speed: 10, carry: 100, building: 'statue',   req_level: 1  },
  noble:      { name: 'Šlechtic',          icon: '👑',  wood: 40000,clay:50000,iron:50000,pop:100,attack: 30,  defense: 100,defense_cav: 50, speed: 35, carry: 0,   building: 'manor',    req_level: 1  }
};

function getTrainTime(unitType, barrackLevel, worldSpeed) {
  // Originální TW vzorec: čas = (2/3) * base_time * 1.06^(-level) / world_speed
  // Vrací float sekundy pro přesnost na speed 1000+
  const base = { spear:1020, sword:1500, axe:1320, archer:1800, spy:900, light_cav:1800, archer_cav:2700, heavy_cav:3600, ram:4800, catapult:7200, paladin:21600, noble:18000 };
  const t = base[unitType] || 960;
  const speed = worldSpeed || 1;
  const level = Math.max(1, barrackLevel || 1);
  const result = (2/3) * t * Math.pow(1.06, -level) / speed;
  return Math.max(0.1, result);
}


function processBuildQueue(villageId) {
  const now = Math.floor(Date.now() / 1000);
  const done = db.prepare('SELECT * FROM build_queue WHERE village_id = ? AND finish_time <= ? ORDER BY finish_time').all(villageId, now);
  done.forEach(q => {
    if (q.building_type.startsWith('research_')) {
      // Starý systém - ignoruj
      db.prepare('DELETE FROM build_queue WHERE id = ?').run(q.id);
      return;
      const unitType = q.building_type.replace('research_', '');
      db.prepare('UPDATE research SET researched = 1 WHERE village_id = ? AND unit_type = ?').run(villageId, unitType);
    } else {
      db.prepare('UPDATE buildings SET level = ?, upgrade_finish = 0 WHERE village_id = ? AND type = ?').run(q.target_level, villageId, q.building_type);
    }
    db.prepare('DELETE FROM build_queue WHERE id = ?').run(q.id);
  });
  // Spusť další v frontě pokud není aktivní
  const active = db.prepare('SELECT * FROM build_queue WHERE village_id = ? AND finish_time > ? ORDER BY finish_time LIMIT 1').get(villageId, now);
  return active;
}


const BUILDING_COSTS = {
  townhall:  { wood: 90,  clay: 80,  iron: 70,  wf: 1.26,  cf: 1.275, If: 1.26  },
  wood_camp: { wood: 50,  clay: 60,  iron: 40,  wf: 1.25,  cf: 1.275, If: 1.245 },
  clay_pit:  { wood: 65,  clay: 50,  iron: 40,  wf: 1.27,  cf: 1.265, If: 1.24  },
  iron_mine: { wood: 75,  clay: 65,  iron: 70,  wf: 1.252, cf: 1.275, If: 1.24  },
  farm:      { wood: 45,  clay: 40,  iron: 30,  wf: 1.3,   cf: 1.32,  If: 1.29  },
  warehouse: { wood: 60,  clay: 50,  iron: 40,  wf: 1.265, cf: 1.27,  If: 1.245 },
  market:    { wood: 100, clay: 100, iron: 100, wf: 1.26,  cf: 1.275, If: 1.26  },
  barracks:  { wood: 200, clay: 170, iron: 90,  wf: 1.26,  cf: 1.28,  If: 1.26  },
  smithy:    { wood: 220, clay: 180, iron: 240, wf: 1.26,  cf: 1.275, If: 1.26  },
  stable:    { wood: 270, clay: 240, iron: 260, wf: 1.26,  cf: 1.275, If: 1.26  },
  workshop:  { wood: 300, clay: 240, iron: 260, wf: 1.26,  cf: 1.275, If: 1.26  },
  statue:    { wood: 220, clay: 220, iron: 220, wf: 1.26,  cf: 1.275, If: 1.26  },
  courtyard: { wood: 10,  clay: 40,  iron: 30,  wf: 1.26,  cf: 1.275, If: 1.26  },
  hiding_place:{ wood: 50, clay: 60, iron: 50,  wf: 1.25,  cf: 1.25,  If: 1.25  },
  manor:     { wood: 15000, clay: 25000, iron: 18000, wf: 1.26, cf: 1.275, If: 1.26 },
  wall:      { wood: 50,  clay: 100, iron: 20,  wf: 1.26,  cf: 1.275, If: 1.26  }
};

function getBuildingCost(type, level) {
  const c = BUILDING_COSTS[type] || { wood: 50, clay: 50, iron: 30, wf: 1.26, cf: 1.26, If: 1.26 };
  return {
    wood:  Math.round(c.wood  * Math.pow(c.wf || 1.26, level - 1)),
    clay:  Math.round(c.clay  * Math.pow(c.cf || 1.26, level - 1)),
    iron:  Math.round(c.iron  * Math.pow(c.If || 1.26, level - 1)),
  };
}


function generateBarbarianVillages(worldId, count) {
  const existing = db.prepare('SELECT x, y FROM villages WHERE world_id = ?').all(worldId);
  const barbExisting = db.prepare('SELECT x, y FROM barbarian_villages WHERE world_id = ?').all(worldId);
  const occupied = new Set([...existing, ...barbExisting].map(v => v.x + ',' + v.y));
  const now = Math.floor(Date.now() / 1000);
  const names = ['Pustá vesnice','Opuštěná osada','Zapomenutá ves','Zničená vesnice','Tichá osada','Opuštěná tvrz','Prázdná osada','Starý tábor'];
  let added = 0;
  let attempts = 0;
  while (added < count && attempts < 500) {
    attempts++;
    const x = Math.floor(Math.random() * 24) + 1;
    const y = Math.floor(Math.random() * 24) + 1;
    const key = x + ',' + y;
    if (!occupied.has(key)) {
      const name = names[Math.floor(Math.random() * names.length)];
      db.prepare('INSERT INTO barbarian_villages (world_id, name, x, y, wood, clay, iron, wall_level, last_updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(worldId, name, x, y, 300, 300, 200, 0, now);
      occupied.add(key);
      added++;
    }
  }
  return added;
}

function getHidingCapacity(level) {
  // Hodnoty přesně jako v originálních Divokých kmenech
  const caps = [0, 100, 200, 400, 700, 1000, 1400, 1900, 2500, 3200, 4000];
  if (level <= 0) return 0;
  if (level >= caps.length) return caps[caps.length-1];
  return caps[level];
}


const RESEARCH = {
  // spear a sword nejsou v RESEARCH - jsou dostupné od začátku bez výzkumu
  axe:        { name: 'Sekera',            icon: '🪓',  wood: 700,  clay: 840,  iron: 820,  time: 3600,  smithy_req: 2,  stable_req: 0,  barracks_req: 0, workshop_req: 0 },
  archer:     { name: 'Lučištník',         icon: '🏹',  wood: 800,  clay: 800,  iron: 800,  time: 7200,  smithy_req: 5,  stable_req: 0,  barracks_req: 5, workshop_req: 0 },
  spy:        { name: 'Špeh',              icon: '🕵️', wood: 560,  clay: 480,  iron: 480,  time: 3600,  smithy_req: 0,  stable_req: 1,  barracks_req: 0, workshop_req: 0 },
  light_cav:  { name: 'Lehká kavalérie',   icon: '🐴',  wood: 2200, clay: 2400, iron: 2000, time: 10800, smithy_req: 0,  stable_req: 3,  barracks_req: 0, workshop_req: 0 },
  archer_cav: { name: 'Lučištník na koni', icon: '🏇',  wood: 2000, clay: 2000, iron: 2000, time: 18000, smithy_req: 0,  stable_req: 5,  barracks_req: 0, workshop_req: 0 },
  heavy_cav:  { name: 'Těžká kavalérie',   icon: '🛡️', wood: 3000, clay: 2400, iron: 2000, time: 21600, smithy_req: 15, stable_req: 10, barracks_req: 0, workshop_req: 0 },
  ram:        { name: 'Beranidlo',         icon: '🔨',  wood: 1200, clay: 1600, iron: 800,  time: 21600, smithy_req: 0,  stable_req: 0,  barracks_req: 0, workshop_req: 1 },
  catapult:   { name: 'Katapult',          icon: '💣',  wood: 1600, clay: 2000, iron: 1200, time: 28800, smithy_req: 12, stable_req: 0,  barracks_req: 0, workshop_req: 2 }
};


const MAX_BUILDING_LEVELS = {
  townhall: 30, barracks: 25, smithy: 20, stable: 20, workshop: 15,
  manor: 1, statue: 1, market: 25, wood_camp: 30, clay_pit: 30,
  iron_mine: 30, warehouse: 30, farm: 30, hiding_place: 10,
  wall: 20, courtyard: 1
};

const BUILDING_POP_PER_LEVEL = {
  townhall:     [5,1,1,1,1,2,2,2,3,3,3,5,5,5,7,8,9,10,12,15,17,19,23,27,31,37,43,51,59,69],
  barracks:     [7,7,8,8,8,9,9,9,11,12,14,16,18,22,26,31,36,42,49,57,67,79,92,107,126],
  smithy:       [8,8,8,8,8,9,9,9,10,12,14,16,20,22,26,31,36,42,49,57],
  stable:       [8,8,8,8,8,9,9,9,10,12,14,16,20,22,26,31,36,42,49,57],
  workshop:     [10,10,10,10,10,12,12,12,14,16,18,21,24,28,33],
  market:       [20,14,16,18,20,22,24,26,28,31,34,38,42,47,52,58,65,73,82,92],
  wood_camp:    [5,1,1,1,1,2,2,2,3,3,3,4,4,5,5,6,7,8,9,10,12,14,16,19,21,24,28,33,38,43],
  clay_pit:     [5,1,1,1,1,2,2,2,3,3,3,4,4,5,5,6,7,8,9,10,12,14,16,19,21,24,28,33,38,43],
  iron_mine:    [10,1,2,2,2,3,3,3,4,4,5,5,6,7,8,9,11,12,14,16,18,21,24,27,31,36,42,49,57,66],
  warehouse:    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  farm:         [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  hiding_place: [2,1,1,1,1,1,1,1,1,1],
  wall:         [5,1,1,2,2,2,3,3,4,4,5,5,6,7,8,9,10,11,13,15],
  courtyard:    [0],
  statue:       [10],
  manor:        [100]
};

function getBuildingPopCost(type, level) {
  const table = BUILDING_POP_PER_LEVEL[type];
  if (!table) return 5;
  return table[level - 1] || 0;
}

function getTotalBuildingPop(type, level) {
  const table = BUILDING_POP_PER_LEVEL[type];
  if (!table || level === 0) return 0;
  let total = 0;
  for (let i = 0; i < level && i < table.length; i++) total += table[i];
  return total;
}

const WALL_BASE_DEFENSE = [0,50,100,150,200,250,300,350,400,450,500,550,600,650,700,750,800,850,900,950,1000];

const BUILDING_POINTS = {
  townhall:     [10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795,954,1145,1374,1648,1978],
  barracks:     [16,19,23,28,33,40,48,57,69,83,99,119,143,171,205,247,296,355,426,511,613,736,883,1060,1272],
  smithy:       [20,24,29,35,41,50,60,72,86,103,124,149,178,214,257,308,370,444,532,639],
  stable:       [50,60,73,85,104,124,149,178,214,257,309,369,444,533,639],
  workshop:     [10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319],
  market:       [42,50,60,73,87,105,125,150,181,217,260,312,374,449,539,647,777,932,1118,1342],
  wood_camp:    [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  clay_pit:     [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  iron_mine:    [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  warehouse:    [1,2,2,2,3,3,4,5,6,7,8,10,11,14,17,20,24,29,35,41,50,60,71,86,103,123,148,178,213,256],
  farm:         [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  hiding_place: [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  wall:         [5,6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989],
  statue:       [20],
  courtyard:    [0],
  manor:        [500]
};

function getBuildingPoints(type, level) {
  const table = BUILDING_POINTS[type];
  if (!table || level <= 0) return 0;
  return table[Math.min(level, table.length) - 1] || 0;
}

function calcBarbPoints(buildings) {
  if (!buildings) return 26;
  const parsed = typeof buildings === 'string' ? JSON.parse(buildings) : buildings;
  return parsed.reduce((sum, b) => sum + getBuildingPoints(b.type, b.level), 0);
}

function generateBarbBuildings(points, wallLevel) {
  // Barbaři stavějí budovy náhodně podle bodů
  // 26 bodů = start (level 1 budovy), 12154 = plná vesnice
  const ratio = Math.min(1, Math.max(0, (points - 26) / (12154 - 26)));
  const rnd = () => 0.8 + Math.random() * 0.4;
  const lvl = (min, max) => Math.min(max, Math.max(min, Math.round(min + ratio * (max - min) * rnd())));
  return [
    { type: 'townhall',     level: lvl(1, 30) },
    { type: 'barracks',     level: lvl(1, 25) },
    { type: 'smithy',       level: lvl(1, 20) },
    { type: 'stable',       level: lvl(0, 20) },
    { type: 'workshop',     level: lvl(0, 15) },
    { type: 'market',       level: lvl(1, 25) },
    { type: 'wood_camp',    level: lvl(1, 30) },
    { type: 'clay_pit',     level: lvl(1, 30) },
    { type: 'iron_mine',    level: lvl(1, 30) },
    { type: 'warehouse',    level: lvl(1, 30) },
    { type: 'farm',         level: lvl(1, 30) },
    { type: 'hiding_place', level: lvl(0, 10) },
    { type: 'wall',         level: wallLevel || 0 }
  ];
}

function getBuildTime(level, townhallLevel) {
  // Originální TW vzorec: time = base * 1.18 * factor^exponent * 1.05^(-hq)
  // base=100, factor=1.26, exponent = level - 1 - 14/(level-1)
  const hq = Math.max(1, townhallLevel || 1);
  const exponent = Math.max(-13, (level - 1 - 14 / (level - 1)));
  const baseTime = Math.round(100 * 1.18 * Math.pow(1.26, exponent));
  return Math.max(1, Math.round(baseTime * Math.pow(1.05, -hq)));
}
function updateResources(villageId) {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ?').get(villageId);
  const res = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(villageId);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(villageId);
  const now = Math.floor(Date.now() / 1000);
  const last = village.last_updated || now;
  const elapsed = (now - last) / 3600;
  const speed = village.world_speed || 1;
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const newWood = Math.min(res.wood + getProduction(woodLevel) * elapsed * speed, cap);
  const newClay = Math.min(res.clay + getProduction(clayLevel) * elapsed * speed, cap);
  const newIron = Math.min(res.iron + getProduction(ironLevel) * elapsed * speed, cap);
  db.prepare('UPDATE resources SET wood = ?, clay = ?, iron = ? WHERE village_id = ?').run(newWood, newClay, newIron, villageId);
  db.prepare('UPDATE villages SET last_updated = ? WHERE id = ?').run(now, villageId);
  return { wood: newWood, clay: newClay, iron: newIron, cap };
}

// Globální middleware - předá data do všech views
router.use((req, res, next) => {
  try {
    const userId = req.session.userId;
    if (!userId) return next();
    
    // Najdi aktuální vesnici
    const worldId = req.session.worldId;
    let currentVillage = null;
    const urlVillageMatch = req.path.match(/^\/village\/(\d+)/);
    const mapVidMatch = req.path.match(/^\/world\/\d+\/map/) ? req.query.vid : null;
    const villageId = urlVillageMatch ? urlVillageMatch[1] : (mapVidMatch || req.session.villageId);
    if (villageId) {
      currentVillage = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(villageId, userId);
    }
    if (!currentVillage && worldId) {
      currentVillage = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? AND v.world_id = ? LIMIT 1').get(userId, worldId);
    }
    if (!currentVillage) {
      currentVillage = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? LIMIT 1').get(userId);
    }
    
    const playerWorlds = db.prepare('SELECT DISTINCT w.*, MIN(v.id) as village_id FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ? GROUP BY w.id').all(userId);
    const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(userId).c;
    
    let globalResources = null, globalCap = 1000, globalFarmCap = 240, globalUsedPop = 0;
    if (currentVillage) {
      updateResources(currentVillage.id);
      globalResources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(currentVillage.id);
      const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(currentVillage.id);
      const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
      const farmLevel = buildings.find(b => b.type === 'farm')?.level || 1;
      globalCap = getCapacity(warehouseLevel);
      globalFarmCap = getFarmCapacity(farmLevel);
      globalUsedPop = getUsedPopulation(currentVillage.id);
    }
    
    res.locals.globalVillage = currentVillage;
    if (currentVillage) {
      const allMyVills = db.prepare("SELECT id FROM villages WHERE user_id = ? AND world_id = ?").all(req.session.userId, currentVillage.world_id);
      let myTotalPts = 0;
      allMyVills.forEach(v => { myTotalPts += getVillagePoints(v.id, db); });
      res.locals.globalVillagePoints = myTotalPts;
      const rankVillages = db.prepare("SELECT v.user_id, v.id FROM villages v WHERE v.world_id = ?").all(currentVillage.world_id);
      const rankMap = {};
      rankVillages.forEach(v => { const pts = getVillagePoints(v.id, db); rankMap[v.user_id] = (rankMap[v.user_id] || 0) + pts; });
      const sorted = Object.entries(rankMap).sort((a,b) => b[1]-a[1]);
      const rankIdx = sorted.findIndex(([uid]) => parseInt(uid) === parseInt(req.session.userId));
      res.locals.globalPlayerRank = rankIdx >= 0 ? rankIdx + 1 : 0;
    } else {
      res.locals.globalVillagePoints = 0;
      res.locals.globalPlayerRank = 0;
    }
    const pathMatch = req.path.match(/\/village\/\d+(.*)/);
    res.locals.currentPath = pathMatch ? pathMatch[1] : '';
    res.locals.globalResources = globalResources;
    res.locals.globalCap = globalCap;
    res.locals.globalFarmCap = globalFarmCap;
    res.locals.globalUsedPop = globalUsedPop;
    res.locals.globalPlayerWorlds = playerWorlds;
    if (currentVillage) {
      const worldVillages = db.prepare('SELECT id, name, x, y FROM villages WHERE user_id = ? AND world_id = ? ORDER BY id').all(userId, currentVillage.world_id);
      res.locals.globalWorldVillages = worldVillages;
    } else {
      res.locals.globalWorldVillages = [];
    }
    res.locals.globalUnreadCount = unreadCount;
    const unreadNotif = db.prepare('SELECT COUNT(*) as c FROM battle_reports WHERE (defender_user_id = ? OR attacker_user_id = ?) AND read = 0').get(userId, userId).c;
    res.locals.globalUnreadNotif = unreadNotif;
    if (currentVillage) {
      const nextEvent = db.prepare("SELECT MIN(arrive_time) as t FROM attacks WHERE defender_village_id = ? AND status = 'traveling'").get(currentVillage.id);
      const nextReturn = db.prepare("SELECT MIN(return_time) as t FROM attacks WHERE attacker_village_id = ? AND status = 'returning'").get(currentVillage.id);
      const times = [nextEvent?.t, nextReturn?.t].filter(Boolean);
      res.locals.globalNextEvent = times.length ? Math.min(...times) : null;
    } else {
      res.locals.globalNextEvent = null;
    }
    res.locals.globalUsername = req.session.username;
    // Celkový počet příchozích útoků na všechny vesnice hráče
    if (currentVillage) {
      const allMyVillages = db.prepare('SELECT id FROM villages WHERE user_id = ? AND world_id = ?').all(userId, currentVillage.world_id).map(v => v.id);
      if (allMyVillages.length > 0) {
        const ph = allMyVillages.map(() => '?').join(',');
        res.locals.globalTotalIncoming = db.prepare("SELECT COUNT(*) as c FROM attacks WHERE defender_village_id IN (" + ph + ") AND status = 'traveling'").get(...allMyVillages).c;
      } else {
        res.locals.globalTotalIncoming = 0;
      }
    } else {
      res.locals.globalTotalIncoming = 0;
    }
  res.locals.globalUserId = req.session.userId;
    if (currentVillage) {
      const worldVillages = db.prepare("SELECT id, name FROM villages WHERE user_id = ? AND world_id = ? ORDER BY id").all(userId, currentVillage.world_id);
      res.locals.globalWorldVillages = worldVillages;
    } else {
      res.locals.globalWorldVillages = [];
    }
  } catch(e) {}
  next();
});

function requireLogin(req, res, next) { if (!req.session.userId) return res.redirect('/login'); next(); }
router.get('/', (req, res) => { if (req.session.userId) return res.redirect('/game'); res.redirect('/login'); });
router.get('/register', (req, res) => res.render('register', { error: null }));
router.post('/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.render('register', { error: 'Vyplň všechna pole!' });
  try {
    const hash = await bcrypt.hash(password, 10);
    db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);
    res.redirect('/login');
  } catch (e) { res.render('register', { error: 'Uživatelské jméno již existuje!' }); }
});
router.get('/login', (req, res) => res.render('login', { error: null }));
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !(await bcrypt.compare(password, user.password))) return res.render('login', { error: 'Špatné jméno nebo heslo!' });
  req.session.userId = user.id;
  req.session.username = user.username;
  const firstVillage = db.prepare('SELECT world_id FROM villages WHERE user_id = ? LIMIT 1').get(user.id);
  if (firstVillage) req.session.worldId = firstVillage.world_id;
  res.redirect('/game');
});
router.get('/game', requireLogin, (req, res) => {
  const villages = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ?').all(req.session.userId);
  const villagesWithPoints = villages.map(v => ({ ...v, points: getVillagePoints(v.id, db) }));
  const unreadCountG = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  res.render('game', { username: req.session.username, villages: villagesWithPoints, unreadCount: unreadCountG });
});
router.get('/village/:id', requireLogin, async (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  db.prepare('UPDATE buildings SET level = level + 1, upgrade_finish = 0 WHERE village_id = ? AND upgrade_finish > 0 AND upgrade_finish <= ?').run(village.id, now);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const isBuilding = buildings.some(b => b.upgrade_finish > now);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const cap = getCapacity(warehouseLevel);
  const farmLevel = db.prepare('SELECT level FROM buildings WHERE village_id = ? AND type = ?').get(village.id, 'farm')?.level || 1;
  const farmCap = getFarmCapacity(farmLevel);
  const usedPop = getUsedPopulation(village.id);
  const villagePoints = getVillagePoints(village.id, db);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const playerWorlds = db.prepare('SELECT DISTINCT w.*, MIN(v.id) as village_id FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ? GROUP BY w.id').all(req.session.userId);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  req.session.villageId = village.id;
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  const villageIncomingSupport = db.prepare("SELECT s.*, v.name as from_name FROM support s JOIN villages v ON s.from_village_id = v.id WHERE s.to_village_id = ? AND s.status IN ('traveling','active') ORDER BY s.arrive_time").all(village.id);
  const villageOutgoing = db.prepare("SELECT a.*, v.name as target_name, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  const villageOutgoingBarb = db.prepare("SELECT ba.*, COALESCE(bv.name,'Barbarská vesnice') as target_name, bv.x as tx, bv.y as ty FROM barbarian_attacks ba LEFT JOIN barbarian_villages bv ON ba.barb_village_id = bv.id WHERE ba.attacker_village_id = ? AND ba.status = 'traveling' ORDER BY ba.arrive_time").all(village.id);
  const villageIncoming = db.prepare("SELECT a.*, COALESCE(v.name, bv.name, 'Neznámý') as attacker_name, COALESCE(v.x, bv.x, 0) as ax, COALESCE(v.y, bv.y, 0) as ay FROM attacks a LEFT JOIN villages v ON a.attacker_village_id = v.id LEFT JOIN barbarian_villages bv ON a.attacker_village_id = bv.id WHERE a.defender_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  const villageReturning = db.prepare("SELECT a.*, v.name as target_name, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'returning' ORDER BY a.return_time").all(village.id);
  const villageReturningBarb = db.prepare("SELECT ba.*, COALESCE(bv.name,'Barbarská vesnice') as target_name, bv.x as tx, bv.y as ty FROM barbarian_attacks ba LEFT JOIN barbarian_villages bv ON ba.barb_village_id = bv.id WHERE ba.attacker_village_id = ? AND ba.status = 'returning' ORDER BY ba.return_time").all(village.id);
  const villageBuildQueue = db.prepare('SELECT * FROM build_queue WHERE village_id = ? ORDER BY finish_time').all(village.id);
  const villageOutgoingSupport = db.prepare("SELECT s.*, COALESCE(v.name, bv.name, 'Neznámá vesnice') as target_name FROM support s LEFT JOIN villages v ON (s.to_village_id > 0 AND s.to_village_id = v.id) LEFT JOIN barbarian_villages bv ON (s.to_barb_village_id > 0 AND s.to_barb_village_id = bv.id) WHERE s.from_village_id = ? AND s.status IN ('traveling','active') ORDER BY s.arrive_time").all(village.id);
  const villageTrainQueue = db.prepare('SELECT * FROM training_queue WHERE village_id = ? ORDER BY finish_time').all(village.id);
  const { getPlayerItems, CATEGORIES } = require('./inventoryRoutes');
  const inventoryItems = getPlayerItems(req.session.userId, db);
  const DB_TO_QUEST = {
    wood_camp: 'wood', clay_pit: 'stone', iron_mine: 'iron',
    townhall: 'main', hiding_place: 'hide', courtyard: 'place',
    warehouse: 'storage', smithy: 'smith'
  };
  const buildingsObj = {};
  buildings.forEach(b => {
    const key = DB_TO_QUEST[b.type] || b.type;
    buildingsObj[key] = b.level;
  });
  // Count total units ever in village (current + trained)
  const unitsRow = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const totalUnits = unitsRow ? (unitsRow.spear||0)+(unitsRow.sword||0)+(unitsRow.axe||0)+(unitsRow.archer||0)+(unitsRow.spy||0)+(unitsRow.light_cav||0)+(unitsRow.archer_cav||0)+(unitsRow.heavy_cav||0)+(unitsRow.ram||0)+(unitsRow.catapult||0)+(unitsRow.paladin||0)+(unitsRow.noble||0) : 0;
  const totalCavalry = unitsRow ? (unitsRow.light_cav||0)+(unitsRow.archer_cav||0)+(unitsRow.heavy_cav||0) : 0;
  const gameStateForClient = { 
    buildings: buildingsObj, 
    units_ever_recruited: totalUnits, 
    cavalry_recruited: totalCavalry,
    population: totalUnits
  };
  const questGameState = {
    buildings: buildingsObj,
    units_ever_recruited: totalUnits,
    cavalry_recruited: totalCavalry,
    paladins_recruited: unitsRow ? (unitsRow.paladin||0) : 0,
    population: totalUnits
  };
  const claimedRewardIds = db.prepare('SELECT reward_id FROM quest_rewards_claimed WHERE user_id = ?').all(req.session.userId).map(r => r.reward_id);
  const questProgress = db.prepare('SELECT quest_id FROM quest_progress WHERE user_id = ?').all(req.session.userId).reduce((acc, r) => { acc[r.quest_id] = { completed: true }; return acc; }, {});
  const questState = Object.values(computeQuestState(questProgress, questGameState));
  const claimableRewards = getClaimableRewards(buildingsObj, claimedRewardIds);
  res.render('village', { village, resources, buildings, production, cap, now, username: req.session.username, isBuilding, getBuildTime, getProduction, getCapacity, villagePoints, unreadCount, farmCap, usedPop, playerWorlds, units, villageOutgoing, villageOutgoingBarb, villageIncoming, villageReturning, villageReturningBarb, incomingSupport: villageIncomingSupport, villageBuildQueue, villageTrainQueue, villageOutgoingSupport, inventoryItems, inventoryCategories: CATEGORIES, questState, claimableRewards, gameState: gameStateForClient });
});
router.post('/village/:id/upgrade', requireLogin, (req, res) => {
  const { building_type } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  processBuildQueue(village.id);
  const now = Math.floor(Date.now() / 1000);
  // Max 5 ve frontě
  const queueCount = db.prepare('SELECT COUNT(*) as c FROM build_queue WHERE village_id = ?').get(village.id).c;
  if (queueCount >= 5) return res.redirect('/village/' + village.id + '/townhall');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const queue = db.prepare('SELECT * FROM build_queue WHERE village_id = ? ORDER BY finish_time').all(village.id);
  // Zjisti efektivní level (včetně fronty)
  const queuedLevels = {};
  queue.forEach(q => { queuedLevels[q.building_type] = q.target_level; });
  const building = buildings.find(b => b.type === building_type);
  const currentLevel = queuedLevels[building_type] || building?.level || 0;
  const nextLevel = currentLevel + 1;
  const cost = getBuildingCost(building_type, nextLevel);
  if (resources.wood < cost.wood || resources.clay < cost.clay || resources.iron < cost.iron) return res.redirect('/village/' + village.id + '/townhall');
  if (!meetsRequirements(building_type, buildings)) return res.redirect('/village/' + village.id + '/townhall');
  // Kontrola max úrovně budovy
  const maxLvl = MAX_BUILDING_LEVELS[building_type] || 30;
  if (nextLevel > maxLvl) return res.redirect('/village/' + village.id + '/townhall');
  // Kontrola populace - nelze stavět pokud je selák plný
  const farmLvlCheck = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCapCheck = getFarmCapacity(farmLvlCheck);
  const usedPopCheck = getUsedPopulation(village.id);
  const popCost = getBuildingPopCost(building_type, nextLevel);
  if (building_type !== 'farm' && usedPopCheck + popCost > farmCapCheck) return res.redirect('/village/' + village.id + '/townhall?error=population');
  // Zjisti čas dokončení - navazuje na poslední ve frontě
  const lastInQueue = db.prepare('SELECT MAX(finish_time) as last FROM build_queue WHERE village_id = ?').get(village.id);
  const startTime = Math.max(now, lastInQueue?.last || 0);
  const townhallLvl = db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'townhall'").get(village.id)?.level || 1;
  const buildTime = Math.round(getBuildTime(nextLevel, townhallLvl) / (village.world_speed || 1));
  const finishTime = startTime + buildTime;
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(cost.wood, cost.clay, cost.iron, village.id);
  db.prepare('INSERT INTO build_queue (village_id, building_type, target_level, finish_time) VALUES (?, ?, ?, ?)').run(village.id, building_type, nextLevel, finishTime);
  res.redirect('/village/' + village.id + '/townhall');
});
router.get('/join', requireLogin, (req, res) => {
  const worlds = db.prepare('SELECT * FROM worlds WHERE active = 1').all();
  res.render('join', { error: null, worlds });
});
router.post('/join', requireLogin, (req, res) => {
  const { world_id } = req.body;
  if (!world_id) { const worlds = db.prepare('SELECT * FROM worlds WHERE active = 1').all(); return res.render('join', { error: 'Vyber svět!', worlds }); }
  const existing = db.prepare('SELECT id FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, world_id);
  if (existing) { const worlds = db.prepare('SELECT * FROM worlds WHERE active = 1').all(); return res.render('join', { error: 'V tomto světě již hraješ!', worlds }); }
  const name = req.session.username + 'ova vesnice';
  const now = Math.floor(Date.now() / 1000);
  const v = db.prepare('INSERT INTO villages (user_id, world_id, name, x, y, last_updated) VALUES (?, ?, ?, ?, ?, ?)').run(req.session.userId, world_id, name, (() => {
    const existing2 = db.prepare('SELECT x, y FROM villages WHERE world_id = ?').all(world_id);
    const barbs2 = db.prepare('SELECT x, y FROM barbarian_villages WHERE world_id = ?').all(world_id);
    const occ2 = new Set([...existing2,...barbs2].map(v=>v.x+','+v.y));
    let px,py,attempts=0;
    do { px=Math.floor(Math.random()*25); py=Math.floor(Math.random()*25); attempts++; }
    while(occ2.has(px+','+py) && attempts<500);
    return px;
  })(), (() => {
    const existing2 = db.prepare('SELECT x, y FROM villages WHERE world_id = ?').all(world_id);
    const barbs2 = db.prepare('SELECT x, y FROM barbarian_villages WHERE world_id = ?').all(world_id);
    const occ2 = new Set([...existing2,...barbs2].map(v=>v.x+','+v.y));
    let px,py,attempts=0;
    do { px=Math.floor(Math.random()*25); py=Math.floor(Math.random()*25); attempts++; }
    while(occ2.has(px+','+py) && attempts<500);
    return py;
  })(), now);
  initVillage(v.lastInsertRowid);
  db.prepare('UPDATE resources SET wood = 800, clay = 800, iron = 800 WHERE village_id = ?').run(v.lastInsertRowid);
  req.session.worldId = world_id;
  generateBarbarianVillages(world_id, 10);
  res.redirect('/game');
});

router.get('/village/:id/townhall', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  db.prepare('UPDATE buildings SET level = level + 1, upgrade_finish = 0 WHERE village_id = ? AND upgrade_finish > 0 AND upgrade_finish <= ?').run(village.id, now);
  const resources = updateResources(village.id);
  const buildingOrder = ['townhall','barracks','stable','workshop','smithy','manor','statue','market','wood_camp','clay_pit','iron_mine','warehouse','farm','hiding_place','wall','courtyard'];
  const allB = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const buildings = buildingOrder.map(t => allB.find(b => b.type === t)).filter(Boolean);
  const isBuilding = buildings.some(b => b.upgrade_finish > now);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const cap = getCapacity(warehouseLevel);
  const buildQueue = db.prepare('SELECT * FROM build_queue WHERE village_id = ? ORDER BY finish_time').all(village.id);
  const farmLevelTH = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCapTH = getFarmCapacity(farmLevelTH);
  const usedPopTH = getUsedPopulation(village.id);
  const playerWorldsTH = db.prepare('SELECT w.*, v.id as village_id FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ?').all(req.session.userId);
  const unreadCountTH = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const queuedLevels = {};
  buildQueue.forEach(q => { queuedLevels[q.building_type] = q.target_level; });
  const DB_TO_QUEST_TH = {
    wood_camp:'wood', clay_pit:'stone', iron_mine:'iron',
    townhall:'main', hiding_place:'hide', courtyard:'place',
    warehouse:'storage', smithy:'smith'
  };
  const buildingsObjTH = {};
  buildings.forEach(b => { buildingsObjTH[DB_TO_QUEST_TH[b.type] || b.type] = b.level; });
  const unitsRowTH = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const totalUnitsTH = unitsRowTH ? (unitsRowTH.spear||0)+(unitsRowTH.sword||0)+(unitsRowTH.axe||0)+(unitsRowTH.archer||0)+(unitsRowTH.spy||0)+(unitsRowTH.light_cav||0)+(unitsRowTH.archer_cav||0)+(unitsRowTH.heavy_cav||0)+(unitsRowTH.ram||0)+(unitsRowTH.catapult||0)+(unitsRowTH.paladin||0)+(unitsRowTH.noble||0) : 0;
  const totalCavalryTH = unitsRowTH ? (unitsRowTH.light_cav||0)+(unitsRowTH.archer_cav||0)+(unitsRowTH.heavy_cav||0) : 0;
  const claimedRewardIdsTH = db.prepare('SELECT reward_id FROM quest_rewards_claimed WHERE user_id = ?').all(req.session.userId).map(r => r.reward_id);
  const questProgressTH = db.prepare('SELECT quest_id FROM quest_progress WHERE user_id = ?').all(req.session.userId).reduce((acc, r) => { acc[r.quest_id] = { completed: true }; return acc; }, {});
  const questGameStateTH = { buildings: buildingsObjTH, units_ever_recruited: totalUnitsTH, cavalry_recruited: totalCavalryTH, paladins_recruited: unitsRowTH ? (unitsRowTH.paladin||0) : 0, population: totalUnitsTH };
  const questStateTH = Object.values(computeQuestState(questProgressTH, questGameStateTH));
  const claimableRewardsTH = getClaimableRewards(buildingsObjTH, claimedRewardIdsTH);
  const gameStateTH = { buildings: buildingsObjTH, units_ever_recruited: totalUnitsTH, cavalry_recruited: totalCavalryTH, population: totalUnitsTH };
  res.render('townhall', { village, resources, buildings, buildQueue, production, cap, now, username: req.session.username, isBuilding, getBuildTime, meetsRequirements, unreadCount: unreadCountTH, queuedLevels, farmCap: farmCapTH, usedPop: usedPopTH, playerWorlds: playerWorldsTH, query: req.query, questState: questStateTH, claimableRewards: claimableRewardsTH, gameState: gameStateTH });
});

router.get('/world/:worldId/map', requireLogin, (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(req.params.worldId);
  if (!world) return res.redirect('/game');
  const villagesRaw = db.prepare(`SELECT v.*, u.username, t.id as tribe_id, t.tag as tribe_tag FROM villages v JOIN users u ON v.user_id = u.id LEFT JOIN tribe_members tm ON tm.user_id = u.id AND tm.tribe_id IN (SELECT id FROM tribes WHERE world_id = v.world_id) LEFT JOIN tribes t ON t.id = tm.tribe_id WHERE v.world_id = ?`).all(req.params.worldId);
  const villages = villagesRaw.map(v => ({ ...v, points: getVillagePoints(v.id, db) }));
  const barbVillages = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(req.params.worldId);
  const requestedVid = req.query.vid ? parseInt(req.query.vid) : null;
  const myVillage = requestedVid
    ? db.prepare('SELECT * FROM villages WHERE id = ? AND user_id = ? AND world_id = ?').get(requestedVid, req.session.userId, req.params.worldId)
    : db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, req.params.worldId);
  const myVillageIds = db.prepare('SELECT id FROM villages WHERE user_id = ? AND world_id = ?').all(req.session.userId, req.params.worldId).map(v => v.id);
  const unreadCountM = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const myVillageId = myVillage ? myVillage.id : null;
  // Zobraz útoky ze VŠECH vesnic hráče
  const myVids = myVillageIds.length > 0 ? myVillageIds : (myVillageId ? [myVillageId] : []);
  const ph = myVids.map(()=>'?').join(',') || '0';
  const outgoingAttacks = myVids.length > 0 ? db.prepare("SELECT a.*, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id IN (" + ph + ") AND a.status = 'traveling'").all(...myVids) : [];
  const outgoingBarbAttacks = myVids.length > 0 ? db.prepare("SELECT a.*, b.x as tx, b.y as ty FROM barbarian_attacks a JOIN barbarian_villages b ON a.barb_village_id = b.id WHERE a.attacker_village_id IN (" + ph + ") AND a.status = 'traveling'").all(...myVids) : [];
  const outgoingSupports = myVids.length > 0 ? db.prepare("SELECT s.*, v.x as tx, v.y as ty FROM support s JOIN villages v ON s.to_village_id = v.id WHERE s.from_village_id IN (" + ph + ") AND s.status = 'traveling'").all(...myVids) : [];
  res.render('map', { world, villages, barbVillages, myVillage, myVillageIds, username: req.session.username, unreadCount: unreadCountM, outgoingAttacks, outgoingBarbAttacks, outgoingSupports, currentPage: 'map', sessionWorldId: world.id });
});

router.get('/village/:id/building/:type', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  db.prepare('UPDATE buildings SET level = level + 1, upgrade_finish = 0 WHERE village_id = ? AND upgrade_finish > 0 AND upgrade_finish <= ?').run(village.id, now);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const building = buildings.find(b => b.type === req.params.type);
  if (!building) return res.redirect('/village/' + req.params.id + '/townhall');
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const isBuilding = buildings.some(b => b.upgrade_finish > now);
  const unreadCountB = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const MAX_LEVELS_B = {townhall:30,wood_camp:30,clay_pit:30,iron_mine:30,farm:30,warehouse:30,market:15,barracks:25,smithy:20,stable:20,workshop:15,statue:5,manor:1,hiding_place:10,wall:20};
  const maxLevel = MAX_LEVELS_B[building.type] || 30;
  res.render('building', { village, resources, buildings, building, production, cap, now, username: req.session.username, isBuilding, getBuildTime, getProduction, getCapacity, unreadCount: unreadCountB, maxLevel });
});

router.get('/world/:worldId/ranking', requireLogin, (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(req.params.worldId);
  if (!world) return res.redirect('/game');
  const villagesRaw = db.prepare('SELECT v.*, u.username, u.id as uid FROM villages v JOIN users u ON v.user_id = u.id WHERE v.world_id = ?').all(req.params.worldId);
  // Agreguj po hráčích
  const playerMap = {};
  villagesRaw.forEach(v => {
    const pts = getVillagePoints(v.id, db);
    if (!playerMap[v.uid]) playerMap[v.uid] = { userId: v.uid, username: v.username, totalPoints: 0, villageCount: 0 };
    playerMap[v.uid].totalPoints += pts;
    playerMap[v.uid].villageCount += 1;
  });
  const tribeMembers = db.prepare("SELECT tm.user_id, t.tag, t.name as tribe_name FROM tribe_members tm JOIN tribes t ON t.id = tm.tribe_id WHERE t.world_id = ?").all(req.params.worldId);
  const tribeLookup = {};
  tribeMembers.forEach(tm => { tribeLookup[tm.user_id] = { tag: tm.tag, name: tm.tribe_name }; });
  const ranking = Object.values(playerMap).map(p => ({
    ...p,
    avgPoints: Math.round(p.totalPoints / p.villageCount),
    tribe: tribeLookup[p.userId] || null
  })).sort((a,b) => b.totalPoints - a.totalPoints);
  const unreadCountR = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const tribeRanking = db.prepare(`
    SELECT t.*, u.username as leader_name,
    COUNT(DISTINCT tm.user_id) as member_count,
    COALESCE(SUM(bp.points),0) as total_points
    FROM tribes t
    JOIN users u ON t.leader_id = u.id
    LEFT JOIN tribe_members tm ON tm.tribe_id = t.id
    LEFT JOIN (
      SELECT v.user_id, SUM(b.level) as points
      FROM villages v
      JOIN buildings b ON b.village_id = v.id
      WHERE v.world_id = ?
      GROUP BY v.user_id
    ) bp ON bp.user_id = tm.user_id
    WHERE t.world_id = ?
    GROUP BY t.id
    ORDER BY total_points DESC
  `).all(req.params.worldId, req.params.worldId);
  res.render('ranking', { world, ranking, tribeRanking, username: req.session.username, myUserId: req.session.userId, unreadCount: unreadCountR, sessionWorldId: world.id });
});

router.get('/messages', requireLogin, (req, res) => {
  const worldId = req.session.worldId || 0;
  const inbox = db.prepare('SELECT m.*, u.username as from_name FROM messages m JOIN users u ON m.from_user_id = u.id WHERE m.to_user_id = ? AND m.world_id = ? ORDER BY m.created_at DESC').all(req.session.userId, worldId);
  const sent = db.prepare('SELECT m.*, u.username as to_name FROM messages m JOIN users u ON m.to_user_id = u.id WHERE m.from_user_id = ? AND m.world_id = ? ORDER BY m.created_at DESC').all(req.session.userId, worldId);
  const unreadCount = inbox.filter(m => !m.read).length;
  const users = db.prepare('SELECT id, username FROM users WHERE id != ?').all(req.session.userId);
  res.render('messages', { inbox, sent, users, username: req.session.username, unreadCount, currentPage: 'messages', sessionWorldId: req.session.worldId, newUserId: req.query.new || null });
});

router.post('/messages/send', requireLogin, (req, res) => {
  const { to_user_id, subject, body } = req.body;
  if (!to_user_id || !body) return res.redirect('/messages');
  const now = Math.floor(Date.now() / 1000);
  db.prepare('INSERT INTO messages (from_user_id, to_user_id, subject, body, created_at, world_id) VALUES (?, ?, ?, ?, ?, ?)').run(req.session.userId, to_user_id, subject || '(bez předmětu)', body, now, req.session.worldId || 0);
  res.redirect('/messages');
});

router.get('/messages/:id', requireLogin, (req, res) => {
  const msg = db.prepare('SELECT m.*, u.username as from_name FROM messages m JOIN users u ON m.from_user_id = u.id WHERE m.id = ? AND (m.to_user_id = ? OR m.from_user_id = ?)').get(req.params.id, req.session.userId, req.session.userId);
  if (!msg) return res.redirect('/messages');
  if (msg.to_user_id === req.session.userId && !msg.read) {
    db.prepare('UPDATE messages SET read = 1 WHERE id = ?').run(msg.id);
  }
  const users = db.prepare('SELECT id, username FROM users WHERE id != ?').all(req.session.userId);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  res.render('message_detail', { msg, username: req.session.username, unreadCount, users, currentPage: 'messages', sessionWorldId: req.session.worldId });
});

router.post('/notifications/mark-read', requireLogin, (req, res) => {
  // mark-read handled per report
  res.json({ ok: true });
});

router.get('/notifications', requireLogin, (req, res) => {
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const worldId = req.session.worldId;
  const village = worldId ? db.prepare("SELECT * FROM villages WHERE user_id = ? AND world_id = ?").get(req.session.userId, worldId) : null;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const perPage = 15;
  const offset = (page - 1) * perPage;
  let reports = [], outgoing = [], incoming = [], totalReports = 0;
  const userId = req.session.userId;
  const worldVillageIds = db.prepare("SELECT id FROM villages WHERE world_id = ?").all(worldId).map(v => v.id);
  const wvPlaceholders = worldVillageIds.length > 0 ? worldVillageIds.map(()=>'?').join(',') : '0';
  totalReports = worldVillageIds.length > 0 ? db.prepare("SELECT COUNT(*) as c FROM battle_reports r WHERE (r.attacker_user_id = ? OR r.defender_user_id = ?) AND (r.defender_village_id IN (" + wvPlaceholders + ") OR r.attacker_village_id IN (" + wvPlaceholders + "))").get(userId, userId, ...worldVillageIds, ...worldVillageIds).c : 0;
  reports = worldVillageIds.length > 0 ? db.prepare("SELECT r.*, COALESCE(av.name, bav.name, 'Barbarská vesnice') as attacker_village_name, COALESCE(dv.name, bdv.name, 'Barbarská vesnice') as defender_village_name, COALESCE(au.username,'Barbaři') as attacker_name, COALESCE(du.username,'Barbaři') as defender_name FROM battle_reports r LEFT JOIN villages av ON r.attacker_village_id = av.id LEFT JOIN barbarian_villages bav ON r.attacker_village_id = bav.id LEFT JOIN villages dv ON r.defender_village_id = dv.id LEFT JOIN barbarian_villages bdv ON r.defender_village_id = bdv.id LEFT JOIN users au ON r.attacker_user_id = au.id LEFT JOIN users du ON r.defender_user_id = du.id WHERE (r.attacker_user_id = ? OR r.defender_user_id = ?) AND (r.defender_village_id IN (" + wvPlaceholders + ") OR r.attacker_village_id IN (" + wvPlaceholders + ")) ORDER BY r.created_at DESC LIMIT ? OFFSET ?").all(userId, userId, ...worldVillageIds, ...worldVillageIds, perPage, offset) : [];
  if (village) {
    outgoing = db.prepare("SELECT a.*, v.name as target_name FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
    incoming = db.prepare("SELECT a.*, v.name as attacker_name FROM attacks a JOIN villages v ON a.attacker_village_id = v.id WHERE a.defender_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  }
  const totalPages = Math.ceil(totalReports / perPage);
  res.render("notifications", { username: req.session.username, unreadCount, currentPage: "notifications", sessionWorldId: worldId, village, reports, outgoing, incoming, page, totalPages, currentUserId: req.session.userId });
});

router.get('/inventory', requireLogin, (req, res) => {
  const { getPlayerItems, CATEGORIES } = require('./inventoryRoutes');
  const inventoryItems = getPlayerItems(req.session.userId, db);
  res.render('inventory_page', {
    inventoryItems,
    inventoryCategories: CATEGORIES,
    username: req.session.username,
    pageTitle: 'Inventář'
  });
});


router.get('/village/:id/barracks', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  db.prepare('UPDATE buildings SET level = level + 1, upgrade_finish = 0 WHERE village_id = ? AND upgrade_finish > 0 AND upgrade_finish <= ?').run(village.id, now);
  // Dokonči trénink
  const doneQueue = db.prepare('SELECT * FROM training_queue WHERE village_id = ? AND finish_time <= ?').all(village.id, now);
  doneQueue.forEach(q => {
    db.prepare('UPDATE units SET ' + q.unit_type + ' = ' + q.unit_type + ' + ? WHERE village_id = ?').run(q.amount, village.id);
    db.prepare('DELETE FROM training_queue WHERE id = ?').run(q.id);
  });
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const barrackTypes = ['spear','sword','axe','archer'];
  const stableTypes = ['spy','light_cav','archer_cav','heavy_cav'];
  const workshopTypes = ['ram','catapult'];
  const placeholders = barrackTypes.map(()=>'?').join(',');
  const queue = db.prepare('SELECT * FROM training_queue WHERE village_id = ? AND unit_type IN (' + placeholders + ') ORDER BY finish_time').all(village.id, ...barrackTypes);
  const queueStable = db.prepare('SELECT * FROM training_queue WHERE village_id = ? AND unit_type IN (?,?,?,?) ORDER BY finish_time').all(village.id, ...stableTypes);
  const queueWorkshop = db.prepare('SELECT * FROM training_queue WHERE village_id = ? AND unit_type IN (?,?) ORDER BY finish_time').all(village.id, ...workshopTypes);
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const farmLevelB = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCapB = getFarmCapacity(farmLevelB);
  const usedPopB = getUsedPopulation(village.id);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  const researchDone = db.prepare('SELECT unit_type FROM research WHERE village_id = ? AND researched = 1').all(village.id).map(r => r.unit_type);
  const barrackLvl = buildings.find(b => b.type === 'barracks')?.level || 1;
  const stableLvl = buildings.find(b => b.type === 'stable')?.level || 1;
  const workshopLvl = buildings.find(b => b.type === 'workshop')?.level || 1;
  res.render('barracks', { village, resources, buildings, units, queue, queueStable, queueWorkshop, production, cap, now, username: req.session.username, unreadCount, UNITS, getTrainTime, farmCap: farmCapB, usedPop: usedPopB, worldSpeed: village.world_speed || 1, researchDone, RESEARCH, barrackLvl, stableLvl, workshopLvl });
});

router.post('/village/:id/train', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  const worldSpeed = village.world_speed || 1;
  if (!village) return res.redirect('/game');
  const { unit_type, amount } = req.body;
  const amt = parseInt(amount) || 0;
  if (amt <= 0 || !UNITS[unit_type]) return res.redirect('/village/' + village.id + '/barracks');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  const unit = UNITS[unit_type];
  const totalWood = unit.wood * amt, totalClay = unit.clay * amt, totalIron = unit.iron * amt;
  if (resources.wood < totalWood || resources.clay < totalClay || resources.iron < totalIron) return res.redirect('/village/' + village.id + '/barracks');
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const bldg = buildings.find(b => b.type === unit.building);
  if (!bldg || bldg.level < unit.req_level) return res.redirect('/village/' + village.id + '/barracks');
  // Kontrola populace
  const farmLvlT = db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'farm'").get(village.id)?.level || 1;
  const farmCapT = getFarmCapacity(farmLvlT);
  const usedPopT = getUsedPopulation(village.id);
  const popNeeded = (unit.pop || 1) * amt;
  if (usedPopT + popNeeded > farmCapT) return res.redirect("/village/" + village.id + "/barracks?error=population");
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(totalWood, totalClay, totalIron, village.id);
  const now = Math.floor(Date.now() / 1000);
  // Každá budova má vlastní frontu
  const buildingType = unit.building;
  const sameBuilding = Object.keys(UNITS).filter(t => UNITS[t].building === buildingType);
  const placeholders2 = sameBuilding.map(()=>'?').join(',');
  const lastQueue = db.prepare('SELECT MAX(finish_time) as last FROM training_queue WHERE village_id = ? AND unit_type IN (' + placeholders2 + ')').get(village.id, ...sameBuilding);
  const startTime = Math.max(now, lastQueue?.last || 0);
  const trainTime = getTrainTime(unit_type, bldg.level, worldSpeed) * amt;
  const finishTime = startTime + trainTime;
  db.prepare('INSERT INTO training_queue (village_id, unit_type, amount, finish_time, given, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(village.id, unit_type, amt, finishTime, now);
  res.redirect('/village/' + village.id + '/barracks');
});


router.get('/village/:id/attack', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  // Cílová vesnice z URL
  const targetId = req.query.target;
  const targetVillage = targetId ? db.prepare('SELECT v.*, u.username as owner FROM villages v JOIN users u ON v.user_id = u.id WHERE v.id = ? AND v.world_id = ?').get(targetId, village.world_id) : null;
  // Všechny nepřátelské vesnice ve světě
  const targets = db.prepare('SELECT v.*, u.username as owner FROM villages v JOIN users u ON v.user_id = u.id WHERE v.world_id = ? AND v.user_id != ?').all(village.world_id, req.session.userId);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  res.render('attack', { village, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS, targets, targetVillage });
});

router.post('/village/:id/attack', requireLogin, (req, res) => {
  console.log('ATTACK POST received:', req.params.id, req.body);
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) { console.log('Village not found'); return res.redirect('/game'); }
  const { target_village_id, catapult_target, ...unitAmounts } = req.body;
  const targetVillage = db.prepare('SELECT * FROM villages WHERE id = ? AND world_id = ?').get(target_village_id, village.world_id);
  if (!targetVillage) return res.redirect('/village/' + village.id + '/attack');

  // Zpracuj odeslané jednotky
  const unitsSent = {};
  let hasUnits = false;
  Object.keys(UNITS).forEach(type => {
    const amt = parseInt(unitAmounts[type]) || 0;
    const available = db.prepare('SELECT ' + type + ' as cnt FROM units WHERE village_id = ?').get(village.id)?.cnt || 0;
    if (amt > 0 && amt <= available) { unitsSent[type] = amt; hasUnits = true; }
  });
  if (!hasUnits) return res.redirect('/village/' + village.id + '/attack');

  // Odečti jednotky
  Object.keys(unitsSent).forEach(type => {
    db.prepare('UPDATE units SET ' + type + ' = ' + type + ' - ? WHERE village_id = ?').run(unitsSent[type], village.id);
  });

  // Výpočet doby cesty - nejpomalejší jednotka
  const slowest = Math.max(...Object.keys(unitsSent).map(t => UNITS[t]?.speed || 18));
  const dx = Math.abs(village.x - targetVillage.x);
  const dy = Math.abs(village.y - targetVillage.y);
  const distance = Math.max(1, Math.sqrt(dx*dx + dy*dy));
  const travelTime = Math.round(distance * slowest * 60 / village.world_speed);
  const now = Math.floor(Date.now() / 1000);
  const arriveTime = now + travelTime;

  db.prepare('INSERT INTO attacks (attacker_village_id, defender_village_id, units_sent, arrive_time, status, created_at, catapult_target) VALUES (?, ?, ?, ?, ?, ?, ?)').run(village.id, targetVillage.id, JSON.stringify(unitsSent), arriveTime, 'traveling', now, catapult_target || 'townhall');
  res.redirect('/village/' + village.id + '/courtyard');
});

// Zpracuj příchozí útoky (voláno při načtení vesnice)
function processAttacks(villageId) {
  const now = Math.floor(Date.now() / 1000);
  // Označíme jako processing aby se nezpracovaly dvakrát
  db.prepare("UPDATE attacks SET status = 'processing' WHERE defender_village_id = ? AND arrive_time <= ? AND status = 'traveling'").run(villageId, now);
  const arrivedAttacks = db.prepare("SELECT * FROM attacks WHERE defender_village_id = ? AND status = 'processing'").all(villageId);
  
  arrivedAttacks.forEach(attack => {
    const attackerVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.attacker_village_id)
      || { id: attack.attacker_village_id, user_id: null, name: 'Barbaři', x: 0, y: 0 };
    const defenderVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(villageId);
    const unitsSent = JSON.parse(attack.units_sent);
    const defenderUnits = db.prepare('SELECT * FROM units WHERE village_id = ?').get(villageId) || {};
    const defenderBuildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(villageId);
    const defenderResources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(villageId);

    const result = calculateBattle(unitsSent, defenderUnits, defenderBuildings);

    // Ukradené suroviny
    let stolenWood = 0, stolenClay = 0, stolenIron = 0;
    if (result.attackerWins && result.stolenResources._capacity > 0) {
      const hidingBuilding = defenderBuildings.find(b => b.type === 'hiding_place');
      const hidingCap = hidingBuilding ? getHidingCapacity(hidingBuilding.level) : 0;
      const cap3 = result.stolenResources._capacity / 3;
      const availWood = Math.max(0, Math.floor(defenderResources?.wood || 0) - hidingCap);
      const availClay = Math.max(0, Math.floor(defenderResources?.clay || 0) - hidingCap);
      const availIron = Math.max(0, Math.floor(defenderResources?.iron || 0) - hidingCap);
      stolenWood = Math.min(availWood, Math.floor(cap3));
      stolenClay = Math.min(availClay, Math.floor(cap3));
      stolenIron = Math.min(availIron, Math.floor(cap3));
      db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(stolenWood, stolenClay, stolenIron, villageId);
    }

    // Vrať přeživší útočníky
    const survivingUnits = {};
    Object.keys(unitsSent).forEach(type => {
      const surviving = (unitsSent[type] || 0) - (result.attackerLosses[type] || 0);
      if (surviving > 0) survivingUnits[type] = surviving;
    });
    const origTravel = Math.max(attack.arrive_time - (attack.created_at || attack.arrive_time), 1);
    // Nastavení returning se provede níže - po zpracování obsazení vesnice

    // Aktualizuj obránce
    Object.keys(result.defenderLosses).forEach(type => {
      const loss = result.defenderLosses[type] || 0;
      if (loss > 0) db.prepare('UPDATE units SET ' + type + ' = MAX(0, ' + type + ' - ?) WHERE village_id = ?').run(loss, villageId);
    });

    // Poškození hradeb - pouze pokud nejde o špehování a jsou beranidla
    if (result.wallDamage > 0 && !result.spySuccess) {
      db.prepare('UPDATE buildings SET level = MAX(0, level - ?) WHERE village_id = ? AND type = ?').run(result.wallDamage, villageId, 'wall');
    }
    // Poškození budov katapulty
    if (result.catapultDamage > 0 && !result.spySuccess && attack.catapult_target) {
      db.prepare('UPDATE buildings SET level = MAX(0, level - ?) WHERE village_id = ? AND type = ?').run(result.catapultDamage, villageId, attack.catapult_target);
    }

    // Špehovací data - pokud přežili špehové
    const survivingSpies = (unitsSent.spy || 0) - (result.attackerLosses.spy || 0);
    let spyBuildings = null, spyUnits = null, spyResources = null;
    if (survivingSpies > 0) {
      spyBuildings = JSON.stringify(defenderBuildings.map(b => ({ type: b.type, level: b.level })));
      // Jednotky mimo vesnici (na cestách)
      const awayUnits = {};
      const awayAtk = db.prepare("SELECT units_sent FROM attacks WHERE attacker_village_id = ? AND status = 'traveling'").all(villageId);
      const awayBarb = db.prepare("SELECT units_sent FROM barbarian_attacks WHERE attacker_village_id = ? AND status IN ('traveling','processing')").all(villageId);
      const awaySupp = db.prepare("SELECT units FROM support WHERE from_village_id = ? AND status IN ('traveling','active')").all(villageId);
      [...awayAtk, ...awayBarb].forEach(a => { const u = JSON.parse(a.units_sent); Object.keys(u).forEach(t => { awayUnits[t] = (awayUnits[t]||0) + (u[t]||0); }); });
      awaySupp.forEach(s => { const u = JSON.parse(s.units); Object.keys(u).forEach(t => { awayUnits[t] = (awayUnits[t]||0) + (u[t]||0); }); });
      spyUnits = JSON.stringify(awayUnits);
      const defResAfter = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(villageId);
      const defBarbAfter = db.prepare('SELECT * FROM barbarian_villages WHERE id = ?').get(villageId);
      const resAfterWood = defResAfter ? Math.floor(defResAfter.wood || 0) : Math.floor(defBarbAfter?.wood || 0);
      const resAfterClay = defResAfter ? Math.floor(defResAfter.clay || 0) : Math.floor(defBarbAfter?.clay || 0);
      const resAfterIron = defResAfter ? Math.floor(defResAfter.iron || 0) : Math.floor(defBarbAfter?.iron || 0);
      spyResources = JSON.stringify({ wood: resAfterWood, clay: resAfterClay, iron: resAfterIron });
    }
    // Ulož report
    const wallBefore = defenderBuildings.find(b => b.type === 'wall')?.level || 0;
    const loyaltyBefore = defenderVillage.loyalty !== undefined ? defenderVillage.loyalty : 100;
    const survivingNoblesCheck = (unitsSent.noble || 0) - (result.attackerLosses.noble || 0);
    const loyaltyDrop2 = (survivingNoblesCheck > 0 && result.attackerWins) ? Math.floor(20 + Math.random() * 16) : 0;
    const loyaltyAfter = Math.max(0, loyaltyBefore - loyaltyDrop2);
    db.prepare('INSERT INTO battle_reports (attacker_user_id, defender_user_id, attacker_village_id, defender_village_id, attacker_units_sent, attacker_losses, defender_losses, stolen_wood, stolen_clay, stolen_iron, wall_before, wall_after, attacker_wins, total_attack, total_defense, created_at, spy_buildings, spy_units, spy_resources, loyalty_before, loyalty_after, luck, defender_units) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      attackerVillage.user_id, defenderVillage.user_id,
      attack.attacker_village_id, villageId,
      JSON.stringify(unitsSent), JSON.stringify(result.attackerLosses), JSON.stringify(result.defenderLosses),
      stolenWood, stolenClay, stolenIron,
      wallBefore, wallBefore - result.wallDamage,
      result.attackerWins ? 1 : 0,
      result.totalAttack, result.totalDefense, now,
      spyBuildings, spyUnits, spyResources,
      survivingNoblesCheck > 0 ? loyaltyBefore : null, survivingNoblesCheck > 0 ? loyaltyAfter : null,
      result.luck || 0,
      JSON.stringify(defenderUnits)
    );
    // Snížení oddanosti šlechticem (20-35 za každého přeživšího šlechtice)
    const survivingNobles = (unitsSent.noble || 0) - (result.attackerLosses.noble || 0);
    if (survivingNobles > 0 && result.attackerWins) {
      // Vždy čti aktuální oddanost z DB
      const freshDefender = db.prepare('SELECT loyalty FROM villages WHERE id = ?').get(villageId);
      const currentLoyalty = freshDefender ? (freshDefender.loyalty || 100) : 100;
      const newLoyalty = Math.max(0, currentLoyalty - loyaltyDrop2);
      if (newLoyalty <= 0) {
        // Vesnice se přebírá!
        db.prepare('UPDATE villages SET user_id = ?, loyalty = 25, name = ? WHERE id = ?').run(
          attackerVillage.user_id,
          attackerVillage.name.replace('vesnice', 'dobytá vesnice'),
          villageId
        );
        // Zvyš počet obsazených vesnic
        const pnExist3 = db.prepare('SELECT * FROM player_nobles WHERE user_id = ? AND world_id = ?').get(attackerVillage.user_id, attackerVillage.world_id);
        if (pnExist3) db.prepare('UPDATE player_nobles SET villages_conquered = villages_conquered + 1 WHERE user_id = ? AND world_id = ?').run(attackerVillage.user_id, attackerVillage.world_id);
        else db.prepare('INSERT INTO player_nobles (user_id, world_id, villages_conquered) VALUES (?, ?, 1)').run(attackerVillage.user_id, attackerVillage.world_id);
        // Jednotky zůstanou v obsazené vesnici, šlechtic zmizí
        const conqueredUnits = { ...survivingUnits };
        delete conqueredUnits.noble;
        Object.keys(conqueredUnits).forEach(type => {
          const amt = conqueredUnits[type] || 0;
          if (amt > 0 && UNITS[type]) {
            db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(amt, villageId);
          }
        });
        // Útok resolved - jednotky se nevracejí
        db.prepare("UPDATE attacks SET status = 'resolved', units_sent = '{}' WHERE id = ?").run(attack.id);
      } else {
        db.prepare('UPDATE villages SET loyalty = ? WHERE id = ?').run(newLoyalty, villageId);
        // Jednotky se vrací zpět
        db.prepare('UPDATE attacks SET status = ?, return_time = ?, units_sent = ? WHERE id = ?').run('returning', now + origTravel, JSON.stringify(survivingUnits), attack.id);
      }
    } else {
      // Bez šlechtice - jednotky se vrací zpět normálně
      db.prepare('UPDATE attacks SET status = ?, return_time = ?, units_sent = ? WHERE id = ?').run('returning', now + origTravel, JSON.stringify(survivingUnits), attack.id);
    }

  });
}

router.get('/village/:id/reports', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  processAttacks(village.id);
  const now = Math.floor(Date.now() / 1000);
  const reports = db.prepare("SELECT r.*, av.name as attacker_village_name, COALESCE(dv.name, 'Barbarská vesnice') as defender_village_name, au.username as attacker_name, COALESCE(du.username, 'Barbaři') as defender_name FROM battle_reports r JOIN villages av ON r.attacker_village_id = av.id LEFT JOIN villages dv ON r.defender_village_id = dv.id JOIN users au ON r.attacker_user_id = au.id LEFT JOIN users du ON r.defender_user_id = du.id WHERE r.attacker_village_id = ? OR r.defender_village_id = ? ORDER BY r.created_at DESC LIMIT 50").all(village.id, village.id);
  const outgoing = db.prepare('SELECT a.*, v.name as target_name FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = ? ORDER BY a.arrive_time').all(village.id, 'traveling');
  const incoming = db.prepare('SELECT a.*, v.name as attacker_name FROM attacks a JOIN villages v ON a.attacker_village_id = v.id WHERE a.defender_village_id = ? AND a.status = ? ORDER BY a.arrive_time').all(village.id, 'traveling');
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  res.render('reports', { village, reports, outgoing, incoming, now, username: req.session.username, unreadCount, UNITS });
});

router.get('/village/:id/reports/:reportId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const report = db.prepare("SELECT r.*, COALESCE(av.name, bav.name, 'Barbarská vesnice') as attacker_village_name, COALESCE(dv.name, bdv.name, 'Barbarská vesnice') as defender_village_name, COALESCE(au.username,'Barbaři') as attacker_name, COALESCE(du.username,'Barbaři') as defender_name, COALESCE(av.x, bav.x, 0) as attacker_village_x, COALESCE(av.y, bav.y, 0) as attacker_village_y, COALESCE(dv.x, bdv.x, 0) as defender_village_x, COALESCE(dv.y, bdv.y, 0) as defender_village_y FROM battle_reports r LEFT JOIN villages av ON r.attacker_village_id = av.id LEFT JOIN barbarian_villages bav ON r.attacker_village_id = bav.id LEFT JOIN villages dv ON r.defender_village_id = dv.id LEFT JOIN barbarian_villages bdv ON r.defender_village_id = bdv.id LEFT JOIN users au ON r.attacker_user_id = au.id LEFT JOIN users du ON r.defender_user_id = du.id WHERE r.id = ? AND (r.attacker_user_id = ? OR r.defender_user_id = ?)").get(req.params.reportId, req.session.userId, req.session.userId);
  if (!report) return res.redirect('/village/' + village.id + '/reports');
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  db.prepare('UPDATE battle_reports SET read = 1 WHERE id = ?').run(req.params.reportId);
  res.render('report_detail', { village, report, username: req.session.username, unreadCount, UNITS, currentUserId: req.session.userId });
});


function updateBarbarianResources(barbId) {
  const barb = db.prepare('SELECT b.*, w.speed as world_speed FROM barbarian_villages b JOIN worlds w ON b.world_id = w.id WHERE b.id = ?').get(barbId);
  if (!barb) return;
  const now = Math.floor(Date.now() / 1000);
  const elapsed = (now - (barb.last_updated || now)) / 3600;
  const worldSpeed = barb.world_speed || 1;
  // Produkce podle úrovně dolů z buildings
  const buildings = barb.buildings ? JSON.parse(barb.buildings) : [];
  const woodLvl = buildings.find(b => b.type === 'wood_camp')?.level || 1;
  const clayLvl = buildings.find(b => b.type === 'clay_pit')?.level || 1;
  const ironLvl = buildings.find(b => b.type === 'iron_mine')?.level || 1;
  const warehouseLvl = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const prod = Math.round(30 * Math.pow(1.163118, Math.max(woodLvl, clayLvl, ironLvl)) * worldSpeed);
  const cap = getCapacity(warehouseLvl);
  const newWood = Math.min((barb.wood || 0) + prod * elapsed, cap);
  const newClay = Math.min((barb.clay || 0) + prod * elapsed, cap);
  const newIron = Math.min((barb.iron || 0) + prod * elapsed, cap);
  db.prepare('UPDATE barbarian_villages SET wood = ?, clay = ?, iron = ?, last_updated = ? WHERE id = ?').run(newWood, newClay, newIron, now, barbId);
  return { wood: newWood, clay: newClay, iron: newIron };
}

router.get('/village/:id/attack/barbarian/:barbId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const barb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ? AND world_id = ?').get(req.params.barbId, village.world_id);
  if (!barb) return res.redirect('/village/' + req.params.id + '/attack');
  updateBarbarianResources(barb.id);
  const updatedBarb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ?').get(barb.id);
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeedTH = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeedTH, clay: getProduction(clayLevel)*worldSpeedTH, iron: getProduction(ironLevel)*worldSpeedTH };
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  res.render('attack_barb', { village, barb: updatedBarb, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS });
});

router.post('/village/:id/attack/barbarian/:barbId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const barb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ? AND world_id = ?').get(req.params.barbId, village.world_id);
  if (!barb) return res.redirect('/game');

  // Zpracuj odeslané jednotky
  const catapult_target_barb = req.body.catapult_target || 'townhall';
  const unitsSent = {};
  let hasUnits = false;
  Object.keys(UNITS).forEach(type => {
    const amt = parseInt(req.body[type]) || 0;
    const available = db.prepare('SELECT ' + type + ' as cnt FROM units WHERE village_id = ?').get(village.id)?.cnt || 0;
    if (amt > 0 && amt <= available) { unitsSent[type] = amt; hasUnits = true; }
  });
  if (!hasUnits) return res.redirect('/village/' + village.id + '/attack/barbarian/' + barb.id);

  // Odečti jednotky okamžitě
  Object.keys(unitsSent).forEach(type => {
    db.prepare('UPDATE units SET ' + type + ' = ' + type + ' - ? WHERE village_id = ?').run(unitsSent[type], village.id);
  });

  // Spočítej cestovní čas
  const now = Math.floor(Date.now() / 1000);
  const dx = Math.abs(village.x - barb.x);
  const dy = Math.abs(village.y - barb.y);
  const distance = Math.max(1, Math.sqrt(dx*dx + dy*dy));
  const slowest = Math.max(...Object.keys(unitsSent).map(t => UNITS[t]?.speed || 18));
  const travelTime = Math.round(distance * slowest * 60 / (village.world_speed || 1));
  const arriveTime = now + travelTime;

  db.prepare('INSERT INTO barbarian_attacks (attacker_village_id, barb_village_id, units_sent, arrive_time, status, created_at, catapult_target) VALUES (?, ?, ?, ?, ?, ?, ?)').run(village.id, barb.id, JSON.stringify(unitsSent), arriveTime, 'traveling', now, catapult_target_barb);

  res.redirect('/village/' + village.id + '/courtyard');
});

// Zpracuj příchozí útoky na barbary
function processBarbAttacks() {
  const now = Math.floor(Date.now() / 1000);
  db.prepare("UPDATE barbarian_attacks SET status = 'processing' WHERE arrive_time <= ? AND status = 'traveling'").run(now);
  const arrived = db.prepare("SELECT * FROM barbarian_attacks WHERE status = 'processing'").all();
  arrived.forEach(attack => {
    try {
    const village = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.attacker_village_id);
    const barb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ?').get(attack.barb_village_id);
    if (!village || !barb) { db.prepare("UPDATE barbarian_attacks SET status = 'resolved' WHERE id = ?").run(attack.id); return; }
    updateBarbarianResources(barb.id);
    const updatedBarb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ?').get(barb.id);
    const unitsSent = JSON.parse(attack.units_sent);
    const defenderUnits = {};
    const barbWall = updatedBarb.wall_level || 0;
    const fakeBarbBuildings = [{ type: 'wall', level: barbWall }];
    const result = calculateBattle(unitsSent, defenderUnits, fakeBarbBuildings);
    // Vrať přeživší útočníky zpět
    

    let stolenWood = 0, stolenClay = 0, stolenIron = 0;
    if (result.attackerWins && result.stolenResources._capacity > 0) {
      const cap3 = result.stolenResources._capacity / 3;
      stolenWood = Math.min(Math.floor(updatedBarb.wood), Math.floor(cap3));
      stolenClay = Math.min(Math.floor(updatedBarb.clay), Math.floor(cap3));
      stolenIron = Math.min(Math.floor(updatedBarb.iron), Math.floor(cap3));
      updateResources(village.id);
      const warehouseLevel = db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'warehouse'").get(village.id)?.level || 1;
      const cap = getCapacity(warehouseLevel);
      db.prepare('UPDATE resources SET wood = MIN(wood + ?, ?), clay = MIN(clay + ?, ?), iron = MIN(iron + ?, ?) WHERE village_id = ?').run(stolenWood, cap, stolenClay, cap, stolenIron, cap, village.id);
      db.prepare('UPDATE barbarian_villages SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE id = ?').run(stolenWood, stolenClay, stolenIron, barb.id);
    }

    // Ulož přeživší do returning statusu
    const survivingBarbUnits = {};
    Object.keys(unitsSent).forEach(type => {
      const sent = unitsSent[type] || 0;
      const lost = result.attackerLosses[type] || 0;
      const surviving = sent - lost;
      if (surviving > 0) survivingBarbUnits[type] = surviving;
    });

    // Snížení oddanosti barbara šlechticem
    let wasConquered = false;
    const survivingBarbNobles = (unitsSent.noble || 0) - (result.attackerLosses.noble || 0);
    if (survivingBarbNobles > 0 && result.attackerWins) {
      const loyaltyDrop = Math.floor(20 + Math.random() * 16);
      const currentLoyalty = updatedBarb.loyalty !== undefined ? updatedBarb.loyalty : 100;
      const newLoyalty = currentLoyalty - loyaltyDrop;
      if (newLoyalty <= 0) {
        // Barbar se přebírá hráčem!
        const conquestNow = Math.floor(Date.now()/1000);
        const newVillageId = db.prepare('INSERT INTO villages (user_id, world_id, name, x, y, loyalty, last_updated) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          village.user_id, updatedBarb.world_id, updatedBarb.name, updatedBarb.x, updatedBarb.y, 25, conquestNow
        ).lastInsertRowid;
        // Přenes budovy z barbarské vesnice
        const barbBuildings = updatedBarb.buildings ? JSON.parse(updatedBarb.buildings) : [];
        const buildingTypes = ['townhall','barracks','smithy','stable','workshop','manor','statue','market','wood_camp','clay_pit','iron_mine','warehouse','farm','hiding_place','wall','courtyard'];
        buildingTypes.forEach(function(type) {
          const barbBld = barbBuildings.find(function(b) { return b.type === type; });
          const level = barbBld ? barbBld.level : (['townhall','warehouse','farm','courtyard','wood_camp','clay_pit','iron_mine'].includes(type) ? 1 : 0);
          db.prepare('INSERT INTO buildings (village_id, type, level) VALUES (?, ?, ?)').run(newVillageId, type, level);
        });
        // Inicializuj resources a units (bez resetu coins - zachovej šlechtice)
        db.prepare('INSERT INTO resources (village_id, wood, clay, iron) VALUES (?, 0, 0, 0)').run(newVillageId);
        db.prepare('INSERT INTO units (village_id) VALUES (?)').run(newVillageId);
        db.prepare('INSERT INTO coins (village_id, amount) VALUES (?, 0)').run(newVillageId);
        // Přidej suroviny barbara
        const barbWood = Math.floor(updatedBarb.wood);
        const barbClay = Math.floor(updatedBarb.clay);
        const barbIron = Math.floor(updatedBarb.iron);
        db.prepare('UPDATE resources SET wood = wood + ?, clay = clay + ?, iron = iron + ? WHERE village_id = ?').run(barbWood, barbClay, barbIron, newVillageId);
        // Přesun přeživší armády (bez šlechtice) do nové vesnice jako podpora
        const supportUnits = { ...survivingBarbUnits };
        delete supportUnits.noble;
        const hasSupport = Object.values(supportUnits).some(v => v > 0);
        if (hasSupport) {
          db.prepare('INSERT INTO support (from_village_id, to_village_id, units, arrive_time, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
            village.id, newVillageId, JSON.stringify(supportUnits), conquestNow, 'active', conquestNow
          );
        }
        // Ulož battle report o dobytí
        // Report o dobytí se uloží jako součást normálního battle reportu výše
        // Zvyš počet obsazených vesnic při dobytí barbarky
        const pnExist4 = db.prepare('SELECT * FROM player_nobles WHERE user_id = ? AND world_id = ?').get(village.user_id, village.world_id);
        if (pnExist4) db.prepare('UPDATE player_nobles SET villages_conquered = villages_conquered + 1 WHERE user_id = ? AND world_id = ?').run(village.user_id, village.world_id);
        else db.prepare('INSERT INTO player_nobles (user_id, world_id, villages_conquered) VALUES (?, ?, 1)').run(village.user_id, village.world_id);
        // Smaž barbara
        db.prepare('DELETE FROM barbarian_villages WHERE id = ?').run(barb.id);
        wasConquered = true;
      } else {
        db.prepare('UPDATE barbarian_villages SET loyalty = ? WHERE id = ?').run(newLoyalty, barb.id);
      }
    }
    // Hradby - pouze beranidly, ne špehy
    if (result.attackerWins && !result.spySuccess && result.wallDamage > 0) {
      const newWallLevel = Math.max(0, barbWall - result.wallDamage);
      // Přepočítej body barbara po zničení hradeb
      const barbBuildingsNow = updatedBarb.buildings ? JSON.parse(updatedBarb.buildings) : [];
      const updatedBuildings = barbBuildingsNow.map(b => b.type === 'wall' ? {...b, level: newWallLevel} : b);
      const newBarbPoints = updatedBuildings.reduce((sum, b) => {
        const t = BUILDING_POINTS[b.type];
        return sum + (t && b.level > 0 ? (t[Math.min(b.level, t.length)-1] || 0) : 0);
      }, 0);
      db.prepare('UPDATE barbarian_villages SET wall_level = ?, points = ?, buildings = ? WHERE id = ?').run(newWallLevel, newBarbPoints, JSON.stringify(updatedBuildings), barb.id);
    }

    // Špehovací data bárbara
    const survivingBarbSpies = (unitsSent.spy || 0) - (result.attackerLosses.spy || 0);
    let barbSpyBuildings = null, barbSpyUnits = null, barbSpyResources = null;
    if (survivingBarbSpies > 0) {
      const barbBuildingsData = updatedBarb.buildings ? JSON.parse(updatedBarb.buildings) : generateBarbBuildings(updatedBarb.points || 26, barbWall);
      barbSpyBuildings = JSON.stringify(barbBuildingsData);
      barbSpyUnits = JSON.stringify({});
      barbSpyResources = JSON.stringify({ wood: Math.max(0, Math.floor(updatedBarb.wood) - stolenWood), clay: Math.max(0, Math.floor(updatedBarb.clay) - stolenClay), iron: Math.max(0, Math.floor(updatedBarb.iron) - stolenIron) });
    }
    // Ulož report
    const attackNow = Math.floor(Date.now() / 1000);
    const barbLoyaltyBefore = updatedBarb.loyalty !== undefined ? updatedBarb.loyalty : 100;
    const survivingBarbNoblesReport = (unitsSent.noble || 0) - (result.attackerLosses.noble || 0);
    const barbLoyaltyDrop = (survivingBarbNoblesReport > 0 && result.attackerWins) ? Math.floor(20 + Math.random() * 16) : 0;
    const barbLoyaltyAfter = Math.max(0, barbLoyaltyBefore - barbLoyaltyDrop);
    db.prepare('INSERT INTO battle_reports (attacker_user_id, defender_user_id, attacker_village_id, defender_village_id, attacker_units_sent, attacker_losses, defender_losses, stolen_wood, stolen_clay, stolen_iron, wall_before, wall_after, attacker_wins, total_attack, total_defense, created_at, spy_buildings, spy_units, spy_resources, loyalty_before, loyalty_after, luck) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      village.user_id, 0, village.id, 0,
      JSON.stringify(unitsSent), JSON.stringify(result.attackerLosses),
      JSON.stringify({}),
      stolenWood, stolenClay, stolenIron, barbWall, Math.max(0, barbWall - (result.spySuccess ? 0 : result.wallDamage)),
      result.attackerWins ? 1 : 0, result.totalAttack, result.totalDefense, attackNow,
      barbSpyBuildings, barbSpyUnits, barbSpyResources,
      survivingBarbNoblesReport > 0 ? barbLoyaltyBefore : null, survivingBarbNoblesReport > 0 ? barbLoyaltyAfter : null,
      result.luck || 0
    );
    const barbOrigTravel = Math.max(attack.arrive_time - (attack.created_at || attack.arrive_time), 1);
    if (wasConquered) {
      // Vesnice obsazena - šlechtic zmizí, armáda zůstala v nové vesnici
      survivingBarbUnits.noble = 0;
      db.prepare("UPDATE barbarian_attacks SET status = 'resolved' WHERE id = ?").run(attack.id);
    } else {
      db.prepare("UPDATE barbarian_attacks SET status = 'returning', return_time = ?, units_sent = ? WHERE id = ?").run(attackNow + barbOrigTravel, JSON.stringify(survivingBarbUnits), attack.id);
    }
    } catch(e) {
      console.error('Barb attack error:', e.message);
      db.prepare("UPDATE barbarian_attacks SET status = 'resolved' WHERE id = ?").run(attack.id);
    }
  });
}

setInterval(processBarbAttacks, 10000);



router.get('/world/:worldId/overview', requireLogin, (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(req.params.worldId);
  if (!world) return res.redirect('/game');
  const villages = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? AND v.world_id = ?').all(req.session.userId, req.params.worldId);
  const villagesWithPoints = villages.map(v => {
    processBuildQueue(v.id);
    updateResources(v.id);
    const res2 = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(v.id);
    const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(v.id);
    const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
    const farmLevel = buildings.find(b => b.type === 'farm')?.level || 1;
    const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
    const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
    const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
    const worldSpeedOV = v.world_speed || 1;
    const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(v.id);
    const buildQueue = db.prepare('SELECT * FROM build_queue WHERE village_id = ? ORDER BY finish_time').all(v.id);
    const totalUnits = units ? Object.keys(UNITS).reduce((s,t) => s+(units[t]||0), 0) : 0;
    return {
      ...v,
      points: getVillagePoints(v.id, db),
      wood: Math.floor(res2?.wood || 0),
      clay: Math.floor(res2?.clay || 0),
      iron: Math.floor(res2?.iron || 0),
      cap: getCapacity(warehouseLevel),
      farmCap: getFarmCapacity(farmLevel),
      usedPop: getUsedPopulation(v.id),
      production: { wood: getProduction(woodLevel) * worldSpeedOV, clay: getProduction(clayLevel) * worldSpeedOV, iron: getProduction(ironLevel) * worldSpeedOV },
      totalUnits,
      buildQueue
    };
  });
  req.session.worldId = parseInt(req.params.worldId);
  const myVillageIds = villagesWithPoints.map(v => v.id);
  let totalIncoming = 0;
  if (myVillageIds.length > 0) {
    const placeholders = myVillageIds.map(() => '?').join(',');
    totalIncoming = db.prepare("SELECT COUNT(*) as c FROM attacks WHERE defender_village_id IN (" + placeholders + ") AND status = 'traveling'").get(...myVillageIds).c;
  }
  res.render('overview', { world, villages: villagesWithPoints, currentPage: 'overview', totalIncoming });
});


router.get('/village/:id/smithy', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  processBuildQueue(village.id);
  const now = Math.floor(Date.now() / 1000);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const smithyLevel = buildings.find(b => b.type === 'smithy')?.level || 0;
  // Kovárna přístupná i na úrovni 0 - zobrazí co je třeba postavit
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeedS = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel) * worldSpeedS, clay: getProduction(clayLevel) * worldSpeedS, iron: getProduction(ironLevel) * worldSpeedS };
  // Inicializuj výzkumy
  Object.keys(RESEARCH).forEach(utype => {
    const r = db.prepare('SELECT id FROM research WHERE village_id = ? AND unit_type = ?').get(village.id, utype);
    if (!r) db.prepare('INSERT INTO research (village_id, unit_type, researched) VALUES (?, ?, 0)').run(village.id, utype);
  });
  const research = db.prepare('SELECT * FROM research WHERE village_id = ?').all(village.id);
  // Zpracuj dokončené výzkumy
  const doneResearch = db.prepare('SELECT * FROM research_queue WHERE village_id = ? AND finish_time <= ?').all(village.id, now);
  doneResearch.forEach(rq => {
    db.prepare('UPDATE research SET researched = 1 WHERE village_id = ? AND unit_type = ?').run(village.id, rq.unit_type);
    db.prepare('DELETE FROM research_queue WHERE id = ?').run(rq.id);
  });
  const activeResearch = db.prepare('SELECT * FROM research_queue WHERE village_id = ? ORDER BY finish_time').get(village.id);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  res.render('smithy', { village, resources, buildings, smithyLevel, production, cap, now, username: req.session.username, research, activeResearch, RESEARCH, worldSpeed: village.world_speed || 1 });
});

router.post('/village/:id/smithy/research', requireLogin, (req, res) => {
  const { unit_type } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  if (!RESEARCH[unit_type]) return res.redirect('/village/' + village.id + '/smithy');
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const smithyLevel = buildings.find(b => b.type === 'smithy')?.level || 0;
  const r = RESEARCH[unit_type];
  if (smithyLevel < (r.smithy_req || 0)) return res.redirect('/village/' + village.id + '/smithy');
  const barrackLevel = buildings.find(b => b.type === 'barracks')?.level || 0;
  const stableLevel = buildings.find(b => b.type === 'stable')?.level || 0;
  const workshopLevel = buildings.find(b => b.type === 'workshop')?.level || 0;
  if (barrackLevel < (r.barracks_req || 0)) return res.redirect('/village/' + village.id + '/smithy');
  if (stableLevel < (r.stable_req || 0)) return res.redirect('/village/' + village.id + '/smithy');
  if (workshopLevel < (r.workshop_req || 0)) return res.redirect('/village/' + village.id + '/smithy');
  // Zkontroluj zda již probíhá výzkum
  const activeResearch = db.prepare('SELECT * FROM research_queue WHERE village_id = ?').get(village.id);
  if (activeResearch) return res.redirect('/village/' + village.id + '/smithy');
  // Zkontroluj zda již prozkoumáno
  const existing = db.prepare('SELECT * FROM research WHERE village_id = ? AND unit_type = ?').get(village.id, unit_type);
  if (existing?.researched) return res.redirect('/village/' + village.id + '/smithy');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  if (resources.wood < r.wood || resources.clay < r.clay || resources.iron < r.iron) return res.redirect('/village/' + village.id + '/smithy');
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(r.wood, r.clay, r.iron, village.id);
  const now = Math.floor(Date.now() / 1000);
  const researchTime = Math.round(r.time / (village.world_speed || 1));
  const finishTime = now + researchTime;
  db.prepare('INSERT INTO research_queue (village_id, unit_type, finish_time) VALUES (?, ?, ?)').run(village.id, unit_type, finishTime);
  res.redirect('/village/' + village.id + '/smithy');
});
router.post('/village/:id/smithy/cancel', requireLogin, (req, res) => {
  const village = db.prepare('SELECT * FROM villages WHERE id = ? AND user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const active = db.prepare('SELECT * FROM research_queue WHERE village_id = ?').get(village.id);
  if (active && RESEARCH[active.unit_type]) {
    const r = RESEARCH[active.unit_type];
    db.prepare('UPDATE resources SET wood = wood + ?, clay = clay + ?, iron = iron + ? WHERE village_id = ?').run(r.wood, r.clay, r.iron, village.id);
    db.prepare('DELETE FROM research_queue WHERE id = ?').run(active.id);
  }
  res.redirect('/village/' + village.id + '/smithy');
});


router.post('/village/:id/cancel-noble', requireLogin, (req, res) => {
  const { queue_id } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  const q = db.prepare("SELECT * FROM training_queue WHERE id = ? AND village_id = ? AND unit_type = 'noble'").get(queue_id, village.id);
  const NOBLE = UNITS['noble'];
  const now = Math.floor(Date.now() / 1000);
  const trainTimePerUnit = getTrainTime('noble', db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'manor'").get(village.id)?.level || 1, village.world_speed || 1);
  const elapsed = Math.max(0, now - (q.finish_time - trainTimePerUnit * q.amount));
  const trained = Math.floor(elapsed / trainTimePerUnit);
  const remaining = Math.max(0, q.amount - trained);
  if (trained > 0) {
    db.prepare('UPDATE units SET noble = noble + ? WHERE village_id = ?').run(trained, village.id);
  }
  const warehouseLevel = db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'warehouse'").get(village.id)?.level || 1;
  const cap = getCapacity(warehouseLevel);
  updateResources(village.id);
  db.prepare('UPDATE resources SET wood = MIN(wood + ?, ?), clay = MIN(clay + ?, ?), iron = MIN(iron + ?, ?) WHERE village_id = ?').run(NOBLE.wood * remaining, cap, NOBLE.clay * remaining, cap, NOBLE.iron * remaining, cap, village.id);
  db.prepare('DELETE FROM training_queue WHERE id = ?').run(q.id);
  res.redirect('/village/' + village.id + '/manor');
});
router.get('/api/ping', requireLogin, (req, res) => {
  const userId = req.session.userId;
  const villageId = req.session.villageId;
  const now = Math.floor(Date.now() / 1000);
  let reload = false;
  if (villageId) {
    const doneBuilds = db.prepare('SELECT COUNT(*) as c FROM build_queue WHERE village_id = ? AND finish_time <= ?').get(villageId, now);
    const doneAttacks = db.prepare("SELECT COUNT(*) as c FROM attacks WHERE (defender_village_id = ? OR attacker_village_id = ?) AND arrive_time <= ? AND status = 'traveling'").get(villageId, villageId, now);
    const doneTrain = db.prepare('SELECT COUNT(*) as c FROM training_queue WHERE village_id = ? AND finish_time <= ?').get(villageId, now);
    const lastCheck = req.session.lastPing || 0;
    const newReports = db.prepare('SELECT COUNT(*) as c FROM battle_reports WHERE (attacker_user_id = ? OR defender_user_id = ?) AND created_at > ?').get(userId, userId, lastCheck);
    req.session.lastPing = now;
    if (doneBuilds.c > 0 || doneAttacks.c > 0 || doneTrain.c > 0 || newReports.c > 0) reload = true;
  }
  res.json({ reload });
});
router.get('/logout', (req, res) => { req.session.destroy(); res.redirect('/login'); });
function processBuildQueueAll() {
  const now = Math.floor(Date.now() / 1000);
  processBarbAttacks();
  // Regenerace oddanosti - 1 za hodinu * speed
  const villagesWithLoyalty = db.prepare('SELECT v.id, v.loyalty, w.speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.loyalty < 100').all();
  villagesWithLoyalty.forEach(v => {
    const regenPerTick = (v.speed || 1) / 3600;
    const newLoyalty = Math.min(100, v.loyalty + regenPerTick);
    db.prepare('UPDATE villages SET loyalty = ? WHERE id = ?').run(newLoyalty, v.id);
  });
  const done = db.prepare('SELECT * FROM build_queue WHERE finish_time <= ?').all(now);
  done.forEach(q => {
    db.prepare('UPDATE buildings SET level = ? WHERE village_id = ? AND type = ?').run(q.target_level, q.village_id, q.building_type);
    db.prepare('DELETE FROM build_queue WHERE id = ?').run(q.id);
  });
  // Zpracuj také dokončené tréninky
  // Postupné přidávání jednotek - jen první fronta od každé budovy
  const allTraining = db.prepare('SELECT * FROM training_queue WHERE finish_time > ? ORDER BY finish_time').all(now);
  // Seskup podle vesnice + budovy - zpracuj jen první frontu
  const firstQueues = {};
  allTraining.forEach(q => {
    const bldg = UNITS[q.unit_type] ? UNITS[q.unit_type].building : 'barracks';
    const key = q.village_id + '_' + bldg;
    if (!firstQueues[key]) firstQueues[key] = q;
  });
  Object.values(firstQueues).forEach(q => {
    const trainTimePerUnit = Math.ceil((q.finish_time - q.created_at) / q.amount);
    const elapsed = now - q.created_at;
    const produced = Math.min(Math.floor(elapsed / trainTimePerUnit), q.amount);
    const alreadyGiven = q.given || 0;
    const newlyProduced = produced - alreadyGiven;
    if (newlyProduced > 0) {
      db.prepare('UPDATE units SET ' + q.unit_type + ' = ' + q.unit_type + ' + ? WHERE village_id = ?').run(newlyProduced, q.village_id);
      db.prepare('UPDATE training_queue SET given = ? WHERE id = ?').run(produced, q.id);
    }
  });
  // Dokonči kompletně hotové
  const doneTrain = db.prepare('SELECT * FROM training_queue WHERE finish_time <= ?').all(now);
  doneTrain.forEach(q => {
    const alreadyGiven = q.given || 0;
    const remaining = q.amount - alreadyGiven;
    if (remaining > 0) {
      db.prepare('UPDATE units SET ' + q.unit_type + ' = ' + q.unit_type + ' + ? WHERE village_id = ?').run(remaining, q.village_id);
    }
    db.prepare('DELETE FROM training_queue WHERE id = ?').run(q.id);
  });
  // Zpracuj dokončené útoky
  const arrivedAttacks = db.prepare("SELECT * FROM attacks WHERE arrive_time <= ? AND status = 'traveling'").all(now);
  arrivedAttacks.forEach(attack => {
    try {
      const defenderVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.defender_village_id);
      if (!defenderVillage) { db.prepare("UPDATE attacks SET status = 'resolved' WHERE id = ?").run(attack.id); return; }
      processAttacks(attack.defender_village_id);
    } catch(e) {}
  });

  // Zpracuj vracejici se barb jednotky
  const retBarb = db.prepare("SELECT * FROM barbarian_attacks WHERE return_time > 0 AND return_time <= ? AND status = 'returning'").all(now);
  retBarb.forEach(a => { try { const u = JSON.parse(a.units_sent||"{}"); Object.keys(u).forEach(t => { if(u[t]>0 && UNITS[t]) db.prepare("UPDATE units SET "+t+" = "+t+" + ? WHERE village_id = ?").run(u[t],a.attacker_village_id); }); db.prepare("UPDATE barbarian_attacks SET status = 'resolved' WHERE id = ?").run(a.id); } catch(e){} });
  // Zpracuj vracející se jednotky (jednotky po útoku se vrací zpět do vesnice)
  const returnedAttacks = db.prepare("SELECT * FROM attacks WHERE return_time > 0 AND return_time <= ? AND status = 'returning'").all(now);
  returnedAttacks.forEach(attack => {
    try {
      const attackerVillage = db.prepare('SELECT id FROM villages WHERE id = ?').get(attack.attacker_village_id);
      if (!attackerVillage) {
        db.prepare("UPDATE attacks SET status = 'resolved' WHERE id = ?").run(attack.id);
        return;
      }
      const survivingUnits = JSON.parse(attack.units_sent || '{}');

      Object.keys(survivingUnits).forEach(type => {
        const amt = survivingUnits[type] || 0;
        if (amt > 0 && UNITS[type]) {
          db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(amt, attack.attacker_village_id);
        }
      });
      db.prepare("UPDATE attacks SET status = 'resolved' WHERE id = ?").run(attack.id);
    } catch(e) { console.error('processReturning error:', e); }
  });
}


router.get('/profile/:userId', requireLogin, (req, res) => {
  const profileUser = db.prepare('SELECT id, username, personal_text FROM users WHERE id = ?').get(req.params.userId);
  if (!profileUser) return res.redirect('/game');
  // Zjisti aktuální svět z session nebo query
  const worldId = req.query.world_id || req.session.worldId;
  const worlds = db.prepare('SELECT DISTINCT w.* FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ?').all(profileUser.id);
  const selectedWorldId = worldId ? parseInt(worldId) : (worlds[0]?.id || null);
  const selectedWorld = worlds.find(w => w.id === selectedWorldId) || worlds[0];
  const villages = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? AND v.world_id = ?').all(profileUser.id, selectedWorldId);
  const villagesWithPoints = villages.map(v => {
    const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(v.id);
    const points = buildings.reduce((sum, b) => {
      const lvls = [0,10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319,383,460,552,662,795,954,1145,1374,1648,1978];
      return sum + (lvls[b.level] || 0);
    }, 0);
    return { ...v, points };
  });
  const totalPoints = villagesWithPoints.reduce((s, v) => s + v.points, 0);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const isOwner = req.session.userId == profileUser.id;
  res.render('profile', { profileUser, villagesWithPoints, totalPoints, unreadCount, username: req.session.username, isOwner, worlds, selectedWorld, selectedWorldId, sessionWorldId: req.session.worldId });
});

router.post('/profile/:userId/text', requireLogin, (req, res) => {
  if (req.session.userId != req.params.userId) return res.redirect('/profile/' + req.params.userId);
  const text = (req.body.personal_text || '').slice(0, 500);
  db.prepare('UPDATE users SET personal_text = ? WHERE id = ?').run(text, req.session.userId);
  res.redirect('/profile/' + req.params.userId);
});


// ===== KMENY =====

router.get('/world/:worldId/tribes', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  if (!world) return res.redirect('/game');
  const tribes = db.prepare(`
    SELECT t.*, u.username as leader_name,
    COUNT(tm.id) as member_count,
    COALESCE(SUM(tp.points),0) as total_points
    FROM tribes t
    JOIN users u ON t.leader_id = u.id
    LEFT JOIN tribe_members tm ON tm.tribe_id = t.id
    LEFT JOIN (
      SELECT v.user_id, SUM(b.level_points) as points FROM villages v
      JOIN (SELECT village_id, SUM(level) as level_points FROM buildings GROUP BY village_id) b ON b.village_id = v.id
      WHERE v.world_id = ?
      GROUP BY v.user_id
    ) tp ON tp.user_id = tm.user_id
    WHERE t.world_id = ?
    GROUP BY t.id
    ORDER BY total_points DESC
  `).all(worldId, worldId);
  const myVillage = db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, worldId);
  const myMembership = myVillage ? db.prepare('SELECT tm.*, t.name as tribe_name, t.tag as tribe_tag FROM tribe_members tm JOIN tribes t ON tm.tribe_id = t.id WHERE tm.user_id = ? AND t.world_id = ?').get(req.session.userId, worldId) : null;
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  res.render('tribes', { world, tribes, myMembership, username: req.session.username, unreadCount, sessionWorldId: worldId });
});

router.get('/world/:worldId/tribes/:tribeId', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(worldId);
  const tribe = db.prepare('SELECT t.*, u.username as leader_name FROM tribes t JOIN users u ON t.leader_id = u.id WHERE t.id = ? AND t.world_id = ?').get(tribeId, worldId);
  if (!tribe) return res.redirect('/world/' + worldId + '/tribes');
  const members = db.prepare(`
    SELECT tm.*, u.username,
    COALESCE(SUM(b.level),0) as points
    FROM tribe_members tm
    JOIN users u ON tm.user_id = u.id
    LEFT JOIN villages v ON v.user_id = tm.user_id AND v.world_id = ?
    LEFT JOIN buildings b ON b.village_id = v.id
    GROUP BY tm.id
    ORDER BY points DESC
  `).all(worldId);
  const chat = db.prepare('SELECT tc.*, u.username FROM tribe_chat tc JOIN users u ON tc.user_id = u.id WHERE tc.tribe_id = ? ORDER BY tc.created_at DESC LIMIT 50').all(tribeId);
  const diplomacy = db.prepare('SELECT td.*, t.name as target_name, t.tag as target_tag FROM tribe_diplomacy td JOIN tribes t ON td.target_tribe_id = t.id WHERE td.tribe_id = ? OR td.target_tribe_id = ?').all(tribeId, tribeId);
  const otherTribes = db.prepare('SELECT * FROM tribes WHERE world_id = ? AND id != ?').all(worldId, tribeId);
  const myMembership = db.prepare('SELECT * FROM tribe_members WHERE user_id = ? AND tribe_id = ?').get(req.session.userId, tribeId);
  const isLeader = tribe.leader_id === req.session.userId;
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  res.render('tribe_detail', { world, tribe, members, chat, diplomacy, otherTribes, myMembership, isLeader, username: req.session.username, unreadCount, sessionWorldId: worldId, queryError: req.query.error || null });
});

router.post('/world/:worldId/tribes/create', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const { name, tag, description } = req.body;
  if (!name || !tag) return res.redirect('/world/' + worldId + '/tribes');
  const existing = db.prepare('SELECT * FROM tribe_members tm JOIN tribes t ON tm.tribe_id = t.id WHERE tm.user_id = ? AND t.world_id = ?').get(req.session.userId, worldId);
  if (existing) return res.redirect('/world/' + worldId + '/tribes');
  const tagClean = tag.slice(0,5).toUpperCase();
  const now = Math.floor(Date.now()/1000);
  const result = db.prepare('INSERT INTO tribes (world_id, name, tag, description, leader_id, created_at) VALUES (?,?,?,?,?,?)').run(worldId, name.slice(0,30), tagClean, description||'', req.session.userId, now);
  db.prepare('INSERT INTO tribe_members (tribe_id, user_id, role, joined_at) VALUES (?,?,?,?)').run(result.lastInsertRowid, req.session.userId, 'leader', now);
  res.redirect('/world/' + worldId + '/tribes/' + result.lastInsertRowid);
});

router.post('/world/:worldId/tribes/:tribeId/invite', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const { username } = req.body;
  const myMembership = db.prepare('SELECT * FROM tribe_members WHERE user_id = ? AND tribe_id = ?').get(req.session.userId, tribeId);
  if (!myMembership) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  const targetUser = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!targetUser) return res.redirect('/world/' + worldId + '/tribes/' + tribeId + '?error=user_not_found');
  const alreadyMember = db.prepare('SELECT tm.* FROM tribe_members tm JOIN tribes t ON tm.tribe_id = t.id WHERE tm.user_id = ? AND t.world_id = ?').get(targetUser.id, worldId);
  if (alreadyMember) return res.redirect('/world/' + worldId + '/tribes/' + tribeId + '?error=already_member');
  const now = Math.floor(Date.now()/1000);
  db.prepare('INSERT INTO tribe_members (tribe_id, user_id, role, joined_at) VALUES (?,?,?,?)').run(tribeId, targetUser.id, 'member', now);
  res.redirect('/world/' + worldId + '/tribes/' + tribeId);
});

router.post('/world/:worldId/tribes/:tribeId/kick', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const { user_id } = req.body;
  const tribe = db.prepare('SELECT * FROM tribes WHERE id = ?').get(tribeId);
  if (tribe.leader_id !== req.session.userId) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  if (parseInt(user_id) === req.session.userId) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  db.prepare('DELETE FROM tribe_members WHERE tribe_id = ? AND user_id = ?').run(tribeId, user_id);
  res.redirect('/world/' + worldId + '/tribes/' + tribeId);
});

router.post('/world/:worldId/tribes/:tribeId/leave', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const tribe = db.prepare('SELECT * FROM tribes WHERE id = ?').get(tribeId);
  if (tribe.leader_id === req.session.userId) {
    const otherMember = db.prepare('SELECT * FROM tribe_members WHERE tribe_id = ? AND user_id != ?').get(tribeId, req.session.userId);
    if (otherMember) {
      db.prepare('UPDATE tribes SET leader_id = ? WHERE id = ?').run(otherMember.user_id, tribeId);
      db.prepare('UPDATE tribe_members SET role = ? WHERE tribe_id = ? AND user_id = ?').run('leader', tribeId, otherMember.user_id);
    } else {
      db.prepare('DELETE FROM tribe_diplomacy WHERE tribe_id = ? OR target_tribe_id = ?').run(tribeId, tribeId);
      db.prepare('DELETE FROM tribe_chat WHERE tribe_id = ?').run(tribeId);
      db.prepare('DELETE FROM tribe_members WHERE tribe_id = ?').run(tribeId);
      db.prepare('DELETE FROM tribes WHERE id = ?').run(tribeId);
      return res.redirect('/world/' + worldId + '/tribes');
    }
  }
  db.prepare('DELETE FROM tribe_members WHERE tribe_id = ? AND user_id = ?').run(tribeId, req.session.userId);
  res.redirect('/world/' + worldId + '/tribes');
});

router.post('/world/:worldId/tribes/:tribeId/chat', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const myMembership = db.prepare('SELECT * FROM tribe_members WHERE user_id = ? AND tribe_id = ?').get(req.session.userId, tribeId);
  if (!myMembership) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  const message = (req.body.message||'').slice(0,500);
  if (!message) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  const now = Math.floor(Date.now()/1000);
  db.prepare('INSERT INTO tribe_chat (tribe_id, user_id, message, created_at) VALUES (?,?,?,?)').run(tribeId, req.session.userId, message, now);
  res.redirect('/world/' + worldId + '/tribes/' + tribeId);
});

router.post('/world/:worldId/tribes/:tribeId/diplomacy', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const { target_tribe_id, type } = req.body;
  const tribe = db.prepare('SELECT * FROM tribes WHERE id = ?').get(tribeId);
  if (tribe.leader_id !== req.session.userId) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  const existing = db.prepare('SELECT * FROM tribe_diplomacy WHERE (tribe_id = ? AND target_tribe_id = ?) OR (tribe_id = ? AND target_tribe_id = ?)').get(tribeId, target_tribe_id, target_tribe_id, tribeId);
  if (existing) db.prepare('DELETE FROM tribe_diplomacy WHERE id = ?').run(existing.id);
  if (type !== 'none') {
    const now = Math.floor(Date.now()/1000);
    db.prepare('INSERT INTO tribe_diplomacy (tribe_id, target_tribe_id, type, status, created_at) VALUES (?,?,?,?,?)').run(tribeId, target_tribe_id, type, 'active', now);
  }
  res.redirect('/world/' + worldId + '/tribes/' + tribeId);
});

router.post('/world/:worldId/tribes/:tribeId/edit', requireLogin, (req, res) => {
  const worldId = parseInt(req.params.worldId);
  const tribeId = parseInt(req.params.tribeId);
  const tribe = db.prepare('SELECT * FROM tribes WHERE id = ?').get(tribeId);
  if (tribe.leader_id !== req.session.userId) return res.redirect('/world/' + worldId + '/tribes/' + tribeId);
  const { description } = req.body;
  db.prepare('UPDATE tribes SET description = ? WHERE id = ?').run((description||'').slice(0,500), tribeId);
  res.redirect('/world/' + worldId + '/tribes/' + tribeId);
});


router.get('/village/:id/statue', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const statueLvl = buildings.find(b => b.type === 'statue')?.level || 0;
  if (statueLvl === 0) return res.redirect('/village/' + village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeed = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeed, clay: getProduction(clayLevel)*worldSpeed, iron: getProduction(ironLevel)*worldSpeed };
  const queue = db.prepare("SELECT * FROM training_queue WHERE village_id = ? AND unit_type = 'paladin'").get(village.id);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  res.render('statue', { village, resources, buildings, units, production, cap, queue, username: req.session.username, unreadCount, UNITS, worldSpeed: village.world_speed || 1 });
});

router.post('/village/:id/cancel-build', requireLogin, (req, res) => {
  const { queue_id } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  const worldSpeed = village.world_speed || 1;
  if (!village) return res.redirect('/game');
  const q = db.prepare('SELECT * FROM build_queue WHERE id = ? AND village_id = ?').get(queue_id, village.id);
  if (!q) return res.redirect('/village/' + village.id + '/townhall');
  const costs = {
    townhall:{w:90,c:80,i:70,f:1.26}, wood_camp:{w:50,c:60,i:40,f:1.25}, clay_pit:{w:65,c:50,i:40,f:1.27},
    iron_mine:{w:75,c:65,i:70,f:1.27}, farm:{w:45,c:40,i:30,f:1.20}, warehouse:{w:60,c:50,i:40,f:1.26},
    market:{w:100,c:100,i:100,f:1.26}, barracks:{w:200,c:170,i:90,f:1.26}, smithy:{w:220,c:180,i:240,f:1.26},
    stable:{w:270,c:240,i:260,f:1.26}, workshop:{w:300,c:240,i:260,f:1.26}, statue:{w:220,c:220,i:220,f:1.26},
    manor:{w:580,c:460,i:420,f:1.26}, wall:{w:50,c:100,i:20,f:1.26}, hiding_place:{w:50,c:50,i:30,f:1.26}
  };
  const bc = costs[q.building_type] || {w:50,c:50,i:30,f:1.26};
  const nl = q.target_level;
  const rw = Math.round(bc.w * Math.pow(bc.f, nl-1));
  const rc = Math.round(bc.c * Math.pow(bc.f, nl-1));
  const ri = Math.round(bc.i * Math.pow(bc.f, nl-1));
  const warehouseLevel = db.prepare('SELECT level FROM buildings WHERE village_id = ? AND type = ?').get(village.id, 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  updateResources(village.id);
  db.prepare('UPDATE resources SET wood = MIN(wood + ?, ?), clay = MIN(clay + ?, ?), iron = MIN(iron + ?, ?) WHERE village_id = ?').run(rw, cap, rc, cap, ri, cap, village.id);
  db.prepare('DELETE FROM build_queue WHERE id = ?').run(q.id);
  res.redirect('/village/' + village.id + '/townhall');
});

// Automatická produkce barbarů každých 5 minut
setInterval(() => {
  const barbs = db.prepare('SELECT id FROM barbarian_villages').all();
  barbs.forEach(b => updateBarbarianResources(b.id));
}, 5 * 60 * 1000);

// Barbaři rostou každou hodinu - vážený algoritmus
setInterval(function() {
  try {
    var MAX_BARB_LEVELS = {townhall:30,barracks:25,smithy:20,stable:20,workshop:15,market:15,wood_camp:30,clay_pit:30,iron_mine:30,warehouse:30,farm:30,hiding_place:10,wall:10};
    var MAX_POINTS = 3000;
    var BASE_RATE = 0.25;
    var worlds = db.prepare('SELECT * FROM worlds WHERE active = 1').all();
    worlds.forEach(function(world) {
      var barbs = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(world.id);
      var worldSpeed = Math.sqrt(world.speed || 1); // sqrt tlumí vliv vysokého speeda
      var elapsed = 10 / 3600; // tick každých 10 sekund, převod na hodiny
      barbs.forEach(function(b) {
        var buildings = b.buildings ? JSON.parse(b.buildings) : [];
        if (buildings.length === 0) {
          buildings = Object.keys(MAX_BARB_LEVELS).map(function(type) {
            return { type: type, level: (type === 'townhall' || type === 'farm' || type === 'warehouse') ? 1 : 0 };
          });
        }
        var currentPoints = b.points || 26;
        // Bodový limit - barbaři nerostou nad 3000 bodů
        if (currentPoints >= MAX_POINTS) return;
        // growth_chance = base_rate * (1 - current_points / max_points) * world_speed * elapsed
        var growthChance = BASE_RATE * (1 - currentPoints / MAX_POINTS) * worldSpeed * elapsed;
        if (Math.random() >= growthChance) return;
        // Kandidáti = budovy které nejsou na max levelu
        var candidates = buildings.filter(function(bld) {
          return bld.level < (MAX_BARB_LEVELS[bld.type] || 30);
        });
        if (candidates.length === 0) return;
        // Vážený výběr: váha = 1 / (level + 1) - nízké levely mají větší šanci
        var weights = candidates.map(function(bld) { return 1 / (bld.level + 1); });
        var totalWeight = weights.reduce(function(a, b) { return a + b; }, 0);
        var rand = Math.random() * totalWeight;
        var chosen = candidates[0];
        var cumulative = 0;
        for (var i = 0; i < candidates.length; i++) {
          cumulative += weights[i];
          if (rand <= cumulative) { chosen = candidates[i]; break; }
        }
        buildings = buildings.map(function(bld) {
          return bld.type === chosen.type ? {type: bld.type, level: bld.level + 1} : bld;
        });
        var newPoints = calcBarbPoints(buildings);
        var wallLevel = 0;
        for (var j = 0; j < buildings.length; j++) {
          if (buildings[j].type === 'wall') { wallLevel = buildings[j].level; break; }
        }
        db.prepare('UPDATE barbarian_villages SET points = ?, wall_level = ?, buildings = ? WHERE id = ?').run(newPoints, wallLevel, JSON.stringify(buildings), b.id);
      });
    });
  } catch(e) {}
}, 10000); // barbaři rostou každých 10 sekund

router.post('/village/:id/cancel-train', requireLogin, (req, res) => {
  const { queue_id } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const q = db.prepare('SELECT * FROM training_queue WHERE id = ? AND village_id = ?').get(queue_id, village.id);
  if (!q) return res.redirect('/village/' + village.id + '/barracks');
  const unit = UNITS[q.unit_type];
  if (!unit) return res.redirect('/village/' + village.id + '/barracks');
  const now = Math.floor(Date.now() / 1000);
  // Spočítej kolik jednotek ještě nebylo vytrénováno
  const bldgTypeForUnit = UNITS[q.unit_type] ? UNITS[q.unit_type].building : 'barracks';
  const bldgLevelForUnit = db.prepare('SELECT level FROM buildings WHERE village_id = ? AND type = ?').get(village.id, bldgTypeForUnit)?.level || 1;
  const trainTimePerUnit = getTrainTime(q.unit_type, bldgLevelForUnit, village.world_speed || 1);
  const elapsed = Math.max(0, now - (q.finish_time - trainTimePerUnit * q.amount));
  const trained = Math.floor(elapsed / trainTimePerUnit);
  const remaining = Math.max(0, q.amount - trained);
  // Přidej vytrénované jednotky
  if (trained > 0) {
    db.prepare('UPDATE units SET ' + q.unit_type + ' = ' + q.unit_type + ' + ? WHERE village_id = ?').run(trained, village.id);
  }
  // Vrať 90% surovin za nezačaté jednotky
  const refundWood = Math.floor(unit.wood * remaining * 0.9);
  const refundClay = Math.floor(unit.clay * remaining * 0.9);
  const refundIron = Math.floor(unit.iron * remaining * 0.9);
  const warehouseLevel = db.prepare('SELECT level FROM buildings WHERE village_id = ? AND type = ?').get(village.id, 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  updateResources(village.id);
  db.prepare('UPDATE resources SET wood = MIN(wood + ?, ?), clay = MIN(clay + ?, ?), iron = MIN(iron + ?, ?) WHERE village_id = ?').run(refundWood, cap, refundClay, cap, refundIron, cap, village.id);
  db.prepare('DELETE FROM training_queue WHERE id = ?').run(q.id);
  // Přesměruj na správnou stránku
  const building = unit.building;
  const redirect = building === 'stable' ? '/barracks#cavalry' : building === 'workshop' ? '/barracks#siege' : building === 'statue' ? '/statue' : '/barracks';
  res.redirect('/village/' + village.id + redirect);
});


router.get('/village/:id/courtyard', requireLogin, (req, res) => {
  if (req.query.refresh) {
    const allVillages = db.prepare('SELECT DISTINCT defender_village_id as id FROM attacks WHERE arrive_time <= ? AND status = \'traveling\'').all(Math.floor(Date.now()/1000));
    allVillages.forEach(v => { try { processAttacks(v.id); } catch(e) {} });
  }
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const now = Math.floor(Date.now() / 1000);
  processAttacks(village.id);
  const resources = updateResources(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const warehouseLevel = buildings.find(b => b.type === 'warehouse')?.level || 1;
  const cap = getCapacity(warehouseLevel);
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const worldSpeed = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*worldSpeed, clay: getProduction(clayLevel)*worldSpeed, iron: getProduction(ironLevel)*worldSpeed };
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  // Odchozí útoky na hráče
  const outgoingPlayer = db.prepare("SELECT a.*, v.name as target_name, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  // Odchozí útoky na barbary
  const outgoingBarb = db.prepare("SELECT ba.*, COALESCE(bv.name,'Barbarská vesnice') as target_name, bv.x as tx, bv.y as ty FROM barbarian_attacks ba LEFT JOIN barbarian_villages bv ON ba.barb_village_id = bv.id WHERE ba.attacker_village_id = ? AND ba.status = 'traveling' ORDER BY ba.arrive_time").all(village.id);
  // Příchozí útoky
  const incoming = db.prepare("SELECT a.*, COALESCE(v.name, bv.name, 'Barbaři') as attacker_name, COALESCE(v.x, bv.x, 0) as ax, COALESCE(v.y, bv.y, 0) as ay FROM attacks a LEFT JOIN villages v ON a.attacker_village_id = v.id LEFT JOIN barbarian_villages bv ON a.attacker_village_id = bv.id WHERE a.defender_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  // Vracející se jednotky
  const returning = db.prepare("SELECT a.*, v.name as target_name, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'returning' ORDER BY a.return_time").all(village.id);
  const returningBarb = db.prepare("SELECT ba.*, COALESCE(bv.name,'Barbarská vesnice') as target_name, bv.x as tx, bv.y as ty FROM barbarian_attacks ba LEFT JOIN barbarian_villages bv ON ba.barb_village_id = bv.id WHERE ba.attacker_village_id = ? AND ba.status = 'returning' ORDER BY ba.return_time").all(village.id);
  const allReturning = [...returning, ...returningBarb].sort((a,b) => a.return_time - b.return_time);
  // Všechny vesnice světa pro výběr cíle
  const worldVillages = db.prepare('SELECT v.*, u.username FROM villages v JOIN users u ON v.user_id = u.id WHERE v.world_id = ? AND v.id != ?').all(village.world_id, village.id);
  const barbVillages = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(village.world_id);
  // Odchozí podpory
  const outgoingSupport = db.prepare("SELECT s.*, COALESCE(v.name, 'Domov') as target_name FROM support s LEFT JOIN villages v ON s.to_village_id = v.id WHERE s.from_village_id = ? AND s.status IN ('traveling','returning') ORDER BY s.arrive_time").all(village.id);
  // Příchozí podpory
  const incomingSupport = db.prepare("SELECT s.*, v.name as from_name FROM support s JOIN villages v ON s.from_village_id = v.id WHERE s.to_village_id = ? ORDER BY s.arrive_time").all(village.id);
  req.session.worldId = village.world_id;
  req.session.villageId = village.id;
  // Vojenské jednotky - přehled všech vesnic hráče s jednotkami
  const allMyVillages = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? AND v.world_id = ?').all(req.session.userId, village.world_id);
  const villageUnits = allMyVillages.map(v => {
    const u = db.prepare('SELECT * FROM units WHERE village_id = ?').get(v.id) || {};
    const suppOut = db.prepare("SELECT s.*, v2.name as to_name FROM support s JOIN villages v2 ON s.to_village_id = v2.id WHERE s.from_village_id = ? AND s.status IN ('traveling','active')").all(v.id);
    const suppIn = db.prepare("SELECT s.*, v2.name as from_name FROM support s JOIN villages v2 ON s.from_village_id = v2.id WHERE s.to_village_id = ? AND s.status IN ('traveling','active')").all(v.id);
    return { ...v, units: u, supportOut: suppOut, supportIn: suppIn };
  });
  res.render('courtyard', { village, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS, outgoingPlayer, outgoingBarb, incoming, worldVillages, barbVillages, worldSpeed, outgoingSupport, incomingSupport, returning: allReturning, villageUnits });
});

router.post('/village/:id/support-barb/:barbId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const barb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ? AND world_id = ?').get(req.params.barbId, village.world_id);
  if (!barb) return res.redirect('/village/' + village.id + '/courtyard');
  const unitsSent = {};
  let hasUnits = false;
  Object.keys(UNITS).forEach(type => {
    const amt = parseInt(req.body[type]) || 0;
    const available = db.prepare('SELECT ' + type + ' as cnt FROM units WHERE village_id = ?').get(village.id)?.cnt || 0;
    if (amt > 0 && amt <= available) { unitsSent[type] = amt; hasUnits = true; }
  });
  if (!hasUnits) return res.redirect('/village/' + village.id + '/courtyard');
  Object.keys(unitsSent).forEach(type => {
    db.prepare('UPDATE units SET ' + type + ' = ' + type + ' - ? WHERE village_id = ?').run(unitsSent[type], village.id);
  });
  const now = Math.floor(Date.now() / 1000);
  const dx = Math.abs(village.x - barb.x);
  const dy = Math.abs(village.y - barb.y);
  const distance = Math.max(1, Math.sqrt(dx*dx + dy*dy));
  const slowest = Math.max(...Object.keys(unitsSent).map(t => UNITS[t]?.speed || 18));
  const travelTime = Math.round(distance * slowest * 60 / (village.world_speed || 1));
  const arriveTime = now + travelTime;
  db.prepare('INSERT INTO support (from_village_id, to_village_id, to_barb_village_id, units, arrive_time, status, created_at) VALUES (?, 0, ?, ?, ?, ?, ?)').run(village.id, barb.id, JSON.stringify(unitsSent), arriveTime, 'traveling', now);
  res.redirect('/village/' + village.id + '/courtyard');
});

router.post('/village/:id/support', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const rawTarget = req.body.target_village_id || '';
  const targetId = parseInt(rawTarget.toString().replace('player_', ''));
  const targetVillage = db.prepare('SELECT * FROM villages WHERE id = ? AND world_id = ?').get(targetId, village.world_id);
  if (!targetVillage) return res.redirect('/village/' + village.id + '/courtyard');

  const unitsSent = {};
  let hasUnits = false;
  Object.keys(UNITS).forEach(type => {
    const amt = parseInt(req.body[type]) || 0;
    const available = db.prepare('SELECT ' + type + ' as cnt FROM units WHERE village_id = ?').get(village.id)?.cnt || 0;
    if (amt > 0 && amt <= available) { unitsSent[type] = amt; hasUnits = true; }
  });
  if (!hasUnits) return res.redirect('/village/' + village.id + '/courtyard');

  // Odečti jednotky
  Object.keys(unitsSent).forEach(type => {
    db.prepare('UPDATE units SET ' + type + ' = ' + type + ' - ? WHERE village_id = ?').run(unitsSent[type], village.id);
  });

  // Spočítej cestovní čas
  const now = Math.floor(Date.now() / 1000);
  const dx = Math.abs(village.x - targetVillage.x);
  const dy = Math.abs(village.y - targetVillage.y);
  const distance = Math.max(1, Math.sqrt(dx*dx + dy*dy));
  const slowest = Math.max(...Object.keys(unitsSent).map(t => UNITS[t]?.speed || 18));
  const travelTime = Math.round(distance * slowest * 60 / (village.world_speed || 1));
  const arriveTime = now + travelTime;

  db.prepare('INSERT INTO support (from_village_id, to_village_id, units, arrive_time, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(village.id, targetId, JSON.stringify(unitsSent), arriveTime, 'traveling', now);
  res.redirect('/village/' + village.id + '/courtyard');
});

router.post('/village/:id/support/:supportId/recall', requireLogin, (req, res) => {
  const village = db.prepare('SELECT * FROM villages WHERE id = ? AND user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const sup = db.prepare('SELECT * FROM support WHERE id = ? AND from_village_id = ?').get(req.params.supportId, village.id);
  if (!sup || sup.status !== 'active') return res.redirect('/village/' + village.id + '/courtyard');
  // Vrať jednotky
  const units = JSON.parse(sup.units);
  Object.keys(units).forEach(type => {
    db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(units[type], village.id);
  });
  db.prepare('DELETE FROM support WHERE id = ?').run(sup.id);
  res.redirect('/village/' + village.id + '/courtyard');
});


// Zpracuj příchozí podporu
function processSupport() {
  const now = Math.floor(Date.now() / 1000);
  db.prepare("UPDATE support SET status = 'active' WHERE arrive_time <= ? AND status = 'traveling'").run(now);
  const returning = db.prepare("SELECT * FROM support WHERE arrive_time <= ? AND status = 'returning'").all(now);
  returning.forEach(s => {
    const units = JSON.parse(s.units || '{}');
    Object.keys(units).forEach(type => {
      const amt = units[type] || 0;
      if (amt > 0 && UNITS[type]) {
        db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(amt, s.from_village_id);
      }
    });
    db.prepare('DELETE FROM support WHERE id = ?').run(s.id);
  });
}
setInterval(processSupport, 10000);

router.get('/village/:id/manor', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const manorLevel = buildings.find(b => b.type === 'manor')?.level || 0;
  if (manorLevel < 1) return res.redirect('/village/' + village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const coins = db.prepare('SELECT * FROM coins WHERE village_id = ?').get(village.id) || { amount: 0 };
  const villageCount = db.prepare('SELECT COUNT(*) as c FROM villages WHERE user_id = ?').get(req.session.userId).c;
  const nobleCount = units?.noble || 0;
  const noblesInAttacks = db.prepare("SELECT units_sent FROM attacks WHERE attacker_village_id = ? AND status = 'traveling'").all(village.id).reduce((s,a) => s + (JSON.parse(a.units_sent).noble || 0), 0);
  const noblesInBarb = db.prepare("SELECT units_sent FROM barbarian_attacks WHERE attacker_village_id = ? AND status IN ('traveling','processing')").all(village.id).reduce((s,a) => s + (JSON.parse(a.units_sent).noble || 0), 0);
  const noblesInSupport = db.prepare("SELECT units FROM support WHERE from_village_id = ? AND status IN ('traveling','active')").all(village.id).reduce((s,a) => s + (JSON.parse(a.units).noble || 0), 0);
  const nobleCountTotal = nobleCount + noblesInAttacks + noblesInBarb + noblesInSupport;
  // Celkem šlechticů které jsi kdy vytvořil = aktuální počet + ti v queue
  const nobleInQueue = db.prepare("SELECT COUNT(*) as c FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id).c;
  const totalNoblesEver = nobleCountTotal + nobleInQueue;
  // Pro N-tého šlechtice potřebuješ N mincí celkem
  const playerNobles = db.prepare('SELECT * FROM player_nobles WHERE user_id = ? AND world_id = ?').get(village.user_id, village.world_id) || { villages_conquered: 0 };
  const vc = (playerNobles.villages_conquered || 0) + nobleCountTotal + nobleInQueue;
  const coinsNeeded = (vc + 1) * (vc + 2) / 2;
  const queue = db.prepare("SELECT * FROM training_queue WHERE village_id = ? AND unit_type = 'noble' ORDER BY finish_time").all(village.id);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const ws = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*ws, clay: getProduction(clayLevel)*ws, iron: getProduction(ironLevel)*ws };
  const cap = getCapacity(buildings.find(b => b.type === 'warehouse')?.level || 1);
  res.render('manor', { village, resources, buildings, manorLevel, units, coins, coinsNeeded, queue, unreadCount, username: req.session.username, production, cap, UNITS, worldSpeed: village.world_speed || 1, queryError: req.query.error || null, nobleCountTotal });
});

router.post('/village/:id/manor/mint', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  const COIN_COST = { wood: 28000, clay: 30000, iron: 25000 };
  if (resources.wood < COIN_COST.wood || resources.clay < COIN_COST.clay || resources.iron < COIN_COST.iron) return res.redirect('/village/' + village.id + '/manor?error=resources');
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(COIN_COST.wood, COIN_COST.clay, COIN_COST.iron, village.id);
  const existing = db.prepare('SELECT * FROM coins WHERE village_id = ?').get(village.id);
  if (existing) db.prepare('UPDATE coins SET amount = amount + 1 WHERE village_id = ?').run(village.id);
  else db.prepare('INSERT INTO coins (village_id, amount) VALUES (?, 1)').run(village.id);
  res.redirect('/village/' + village.id + '/manor');
});

router.post('/village/:id/manor/train', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  updateResources(village.id);
  const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(village.id);
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const manorLevel = buildings.find(b => b.type === 'manor')?.level || 0;
  if (manorLevel < 1) return res.redirect('/village/' + village.id);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  const coins = db.prepare('SELECT * FROM coins WHERE village_id = ?').get(village.id) || { amount: 0 };
  const nobleCount2 = units?.noble || 0;
  const noblesInAttacks2 = db.prepare("SELECT units_sent FROM attacks WHERE attacker_village_id = ? AND status = 'traveling'").all(village.id).reduce((s,a) => s + (JSON.parse(a.units_sent).noble || 0), 0);
  const noblesInBarb2 = db.prepare("SELECT units_sent FROM barbarian_attacks WHERE attacker_village_id = ? AND status IN ('traveling','processing')").all(village.id).reduce((s,a) => s + (JSON.parse(a.units_sent).noble || 0), 0);
  const noblesInSupport2 = db.prepare("SELECT units FROM support WHERE from_village_id = ? AND status IN ('traveling','active')").all(village.id).reduce((s,a) => s + (JSON.parse(a.units).noble || 0), 0);
  const nobleCountTotal2 = nobleCount2 + noblesInAttacks2 + noblesInBarb2 + noblesInSupport2;
  const nobleInQueue2 = db.prepare("SELECT COUNT(*) as c FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id).c;
  const playerNobles2 = db.prepare('SELECT * FROM player_nobles WHERE user_id = ? AND world_id = ?').get(village.user_id, village.world_id) || { villages_conquered: 0 };
  const vc2 = (playerNobles2.villages_conquered || 0) + nobleCountTotal2 + nobleInQueue2;
  const coinsNeeded = (vc2 + 1) * (vc2 + 2) / 2;
  if (coins.amount < coinsNeeded) return res.redirect('/village/' + village.id + '/manor?error=coins');
  const NOBLE = UNITS['noble'];
  if (resources.wood < NOBLE.wood || resources.clay < NOBLE.clay || resources.iron < NOBLE.iron) return res.redirect('/village/' + village.id + '/manor?error=resources');
  const farmLvl = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCap = getFarmCapacity(farmLvl);
  const usedPop = getUsedPopulation(village.id);
  if (usedPop + NOBLE.pop > farmCap) return res.redirect('/village/' + village.id + '/manor?error=population');
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(NOBLE.wood, NOBLE.clay, NOBLE.iron, village.id);
  // Mince se nespotřebují - jen rostou
  const now = Math.floor(Date.now() / 1000);
  const lastQueue = db.prepare("SELECT MAX(finish_time) as last FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id);
  const startTime = Math.max(now, lastQueue?.last || 0);
  const trainTime = getTrainTime('noble', manorLevel, village.world_speed || 1);
  db.prepare('INSERT INTO training_queue (village_id, unit_type, amount, finish_time, given, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(village.id, 'noble', 1, startTime + trainTime, now);
  // Zvyš globální počítadlo vytvořených šlechticů
  const pnExistN = db.prepare('SELECT * FROM player_nobles WHERE user_id = ? AND world_id = ?').get(village.user_id, village.world_id);
  if (pnExistN) db.prepare('UPDATE player_nobles SET nobles_created = nobles_created + 1 WHERE user_id = ? AND world_id = ?').run(village.user_id, village.world_id);
  else db.prepare('INSERT INTO player_nobles (user_id, world_id, nobles_created) VALUES (?, ?, 1)').run(village.user_id, village.world_id);
  res.redirect('/village/' + village.id + '/manor');
});

router.post('/village/:id/withdraw-support/:supportId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const support = db.prepare('SELECT * FROM support WHERE id = ?').get(req.params.supportId);
  if (!support) return res.redirect('/village/' + village.id + '/courtyard');
  const fromVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(support.from_village_id);
  const toVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(support.to_village_id);
  const units = JSON.parse(support.units || '{}');
  const now = Math.floor(Date.now() / 1000);
  const worldSpeed = village.world_speed || 1;
  const withdrawUnits = {};
  const remainingUnits = { ...units };
  let hasWithdraw = false;
  Object.keys(req.body).forEach(k => {
    if (k.startsWith('w_')) {
      const type = k.slice(2);
      const amt = Math.min(parseInt(req.body[k]||0), units[type]||0);
      if (amt > 0 && UNITS[type]) {
        withdrawUnits[type] = amt;
        remainingUnits[type] = (remainingUnits[type]||0) - amt;
        hasWithdraw = true;
      }
    }
  });
  if (!hasWithdraw) {
    Object.keys(units).forEach(k => { withdrawUnits[k] = units[k]; remainingUnits[k] = 0; });
  }
  let slowest = 0;
  Object.keys(withdrawUnits).forEach(type => {
    if ((withdrawUnits[type]||0) > 0 && UNITS[type]) slowest = Math.max(slowest, UNITS[type].speed || 0);
  });
  const dx = Math.abs((fromVillage?.x||0) - (toVillage?.x||0));
  const dy = Math.abs((fromVillage?.y||0) - (toVillage?.y||0));
  const dist = Math.max(1, Math.sqrt(dx*dx + dy*dy));
  const travelTime = Math.round(dist * slowest * 60 / worldSpeed);
  const arriveTime = now + travelTime;
  db.prepare('INSERT INTO support (from_village_id, to_village_id, units, arrive_time, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    support.from_village_id, support.from_village_id, JSON.stringify(withdrawUnits), arriveTime, 'returning', now
  );
  const remaining = Object.values(remainingUnits).reduce((a,b)=>a+(b||0),0);
  if (remaining <= 0) {
    db.prepare('DELETE FROM support WHERE id = ?').run(support.id);
  } else {
    db.prepare('UPDATE support SET units = ? WHERE id = ?').run(JSON.stringify(remainingUnits), support.id);
  }
  res.redirect('/village/' + village.id + '/courtyard');
});


router.post('/village/:id/rename', requireLogin, function(req, res) {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const newName = (req.body.new_name || '').trim();
  if (!newName || newName.length < 2 || newName.length > 30) return res.redirect('/village/' + village.id + '/townhall?error=rename');
  db.prepare('UPDATE villages SET name = ? WHERE id = ?').run(newName, village.id);
  res.redirect('/village/' + village.id + '/townhall?success=rename');
});

router.processBuildQueueAll = processBuildQueueAll;
module.exports = router;
module.exports.db = db;
