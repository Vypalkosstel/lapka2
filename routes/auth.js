function calculateBattle(attackerUnits, defenderUnits, defenderBuildings) {
  // Špehové bojují jen proti špehům - ostatní jednotky je nemohou zabít
  const attackerSpies = attackerUnits.spy || 0;
  const defenderSpies = defenderUnits.spy || 0;
  let attackerSpyLoss = 0, defenderSpyLoss = 0;
  if (attackerSpies > 0 && defenderSpies > 0) {
    attackerSpyLoss = Math.min(attackerSpies, Math.round(attackerSpies * (defenderSpies / (attackerSpies + defenderSpies)) * (0.8 + Math.random() * 0.4)));
    defenderSpyLoss = Math.min(defenderSpies, Math.round(defenderSpies * (attackerSpies / (attackerSpies + defenderSpies)) * (0.8 + Math.random() * 0.4)));
  }
  // Pokud útočník poslal POUZE špehy - není to bojový útok
  const onlySpies = Object.keys(attackerUnits).every(t => t === 'spy' || (attackerUnits[t] || 0) === 0);
  if (onlySpies) {
    const survivingSpies = attackerSpies - attackerSpyLoss;
    return {
      attackerWins: survivingSpies > 0,
      totalAttack: 0,
      totalDefense: 0,
      attackerLosses: { spy: attackerSpyLoss },
      defenderLosses: { spy: defenderSpyLoss },
      wallDamage: 0,
      spySuccess: survivingSpies > 0,
      stolenResources: { _capacity: 0 }
    };
  }

  // Bojové jednotky (bez špehů)
  const combatTypes = Object.keys(UNITS).filter(t => t !== 'spy');
  let totalAttack = 0;
  combatTypes.forEach(type => {
    const amt = attackerUnits[type] || 0;
    const u = UNITS[type];
    if (u && amt > 0) totalAttack += u.attack * amt;
  });

  // Obrana jednotek (bez špehů)
  let totalDefense = 0, totalDefenseCav = 0;
  combatTypes.forEach(type => {
    const amt = defenderUnits[type] || 0;
    const u = UNITS[type];
    if (u && amt > 0) {
      totalDefense += u.defense * amt;
      totalDefenseCav += (u.defense_cav || u.defense) * amt;
    }
  });

  // Hradby přidávají bonus k obraně JEDNOTEK (pouze pokud jsou jednotky)
  // Vzorec z DK: bonus = (20 * wallLevel + 7) / 100 → hradby 20 = 107% bonus
  const wallBuilding = defenderBuildings.find(b => b.type === 'wall');
  const wallLevel = wallBuilding ? wallBuilding.level : 0;
  const hasDefenders = totalDefense > 0 || totalDefenseCav > 0;
  // Beranidla snižují efektivní úroveň hradeb při útoku
  const rams = attackerUnits.ram || 0;
  // Každých ~10 beranidel snižuje efekt hradeb o 1 úroveň (max snížení = wallLevel)
  const wallReduction = Math.min(wallLevel, Math.floor(rams / 10));
  const effectiveWallLevel = wallLevel - wallReduction;
  if (hasDefenders && effectiveWallLevel > 0) {
    const wallBonusPct = (20 * effectiveWallLevel + 7) / 100;
    totalDefense = Math.round(totalDefense * (1 + wallBonusPct));
    totalDefenseCav = Math.round(totalDefenseCav * (1 + wallBonusPct));
  }

  // Základní obrana hradeb (funguje i bez jednotek)
  const wallBaseDefVal = WALL_BASE_DEFENSE[effectiveWallLevel] || 0;
  const effectiveDefense = Math.max(1, Math.round((totalDefense + totalDefenseCav) / 2) + wallBaseDefVal);
  const attackerWins = totalAttack > (hasDefenders ? effectiveDefense : 0);

  // Ztráty
  let attackerLosses = {}, defenderLosses = {};
  if (attackerWins) {
    // Ratio zahrnuje i základní obranu hradeb (wallBaseDefVal)
    const ratio = effectiveDefense / Math.max(1, totalAttack);
    combatTypes.forEach(type => {
      const amt = attackerUnits[type] || 0;
      attackerLosses[type] = Math.min(amt, Math.round(amt * ratio * (0.5 + Math.random() * 0.3)));
    });
    combatTypes.forEach(type => { defenderLosses[type] = defenderUnits[type] || 0; });
  } else {
    combatTypes.forEach(type => { attackerLosses[type] = attackerUnits[type] || 0; });
    const ratio = totalAttack / Math.max(1, effectiveDefense);
    combatTypes.forEach(type => {
      const amt = defenderUnits[type] || 0;
      defenderLosses[type] = Math.min(amt, Math.round(amt * ratio * (0.5 + Math.random() * 0.3)));
    });
  }

  // Špehové ztráty
  attackerLosses.spy = attackerSpyLoss;
  defenderLosses.spy = defenderSpyLoss;

  // Fyzické poškození hradeb po útoku - POUZE beranidly (katapulty ničí budovy, ne hradby)
  const survivingRams = (attackerUnits.ram || 0) - (attackerLosses.ram || 0);
  let wallDamage = 0;
  if (attackerWins && wallLevel > 0 && survivingRams > 0) {
    // Každých 20 přeživších beranidel sníží hradby o 1 úroveň
    wallDamage = Math.min(wallLevel, Math.floor(survivingRams / 20));
  }

  // Kapacita rabování
  let carryCapacity = 0;
  combatTypes.forEach(type => {
    const amt = (attackerUnits[type] || 0) - (attackerLosses[type] || 0);
    const u = UNITS[type];
    if (u && amt > 0) carryCapacity += u.carry * amt;
  });

  return { attackerWins, totalAttack, totalDefense: effectiveDefense, attackerLosses, defenderLosses, wallDamage, spySuccess: false, stolenResources: { _capacity: carryCapacity } };
}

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
  const caps = [240,299,372,463,577,719,897,1120,1398,1744,2176,2717,3390,4232,5280,6589,8225,10267,12812,15989,19952,24896,31073,38784,48388,60379,75341,94000,117288,146315,182609];
  return caps[Math.min(level, caps.length-1)] || 182609;
}

function getUsedPopulation(villageId) {
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(villageId);
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(villageId);
  let pop = 0;
  const buildingPopBase = { courtyard:0, farm:0, warehouse:0, market:20, wall:10, hiding_place:8, townhall:5, wood_camp:5, clay_pit:5, iron_mine:10, barracks:8, smithy:20, stable:20, workshop:30, statue:10, manor:30 };
  buildings.forEach(b => {
    if (b.level > 0) {
      const base = buildingPopBase[b.type] !== undefined ? buildingPopBase[b.type] : 5;
      pop += base; // pevná hodnota jako v originále DK
    }
  });
  // Jednotky ve vesnici
  if (units) Object.keys(UNITS).forEach(t => { pop += (units[t] || 0) * (UNITS[t]?.pop || 1); });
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
    statue:    [],
    courtyard: [],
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
  const base = { spear:960,sword:1200,axe:1080,archer:1440,spy:900,light_cav:1800,archer_cav:2400,heavy_cav:3600,ram:3600,catapult:7200,paladin:14400,noble:86400 };
  const t = base[unitType] || 960;
  const speed = worldSpeed || 1;
  // Kasárna zkracuje čas podle vzorce z DK: bonus = 1 + (level-1) * 0.02
  // Max zkrácení při úrovni 25 = 1.48x (ne 25x!)
  const buildingBonus = 1 + (Math.max(1, barrackLevel) - 1) * 0.02;
  return Math.round(t / buildingBonus / speed);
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
  townhall:  { wood: 90,  clay: 80,  iron: 70,  factor: 1.26 },
  wood_camp: { wood: 50,  clay: 60,  iron: 40,  factor: 1.25 },
  clay_pit:  { wood: 65,  clay: 50,  iron: 40,  factor: 1.27 },
  iron_mine: { wood: 75,  clay: 65,  iron: 70,  factor: 1.27 },
  farm:      { wood: 45,  clay: 40,  iron: 30,  factor: 1.20 },
  warehouse: { wood: 60,  clay: 50,  iron: 40,  factor: 1.26 },
  market:    { wood: 100, clay: 100, iron: 100, factor: 1.26 },
  barracks:  { wood: 200, clay: 170, iron: 90,  factor: 1.26 },
  smithy:    { wood: 220, clay: 180, iron: 240, factor: 1.26 },
  stable:    { wood: 270, clay: 240, iron: 260, factor: 1.26 },
  workshop:  { wood: 300, clay: 240, iron: 260, factor: 1.26 },
  statue:    { wood: 220, clay: 220, iron: 220, factor: 1.26 },
  manor:     { wood: 580, clay: 460, iron: 420, factor: 1.26 },
  wall:      { wood: 50,  clay: 100, iron: 20,  factor: 1.26 }
};

function getBuildingCost(type, level) {
  const c = BUILDING_COSTS[type] || { wood: 50, clay: 50, iron: 30, factor: 1.26 };
  return {
    wood:  Math.round(c.wood  * Math.pow(c.factor, level - 1)),
    clay:  Math.round(c.clay  * Math.pow(c.factor, level - 1)),
    iron:  Math.round(c.iron  * Math.pow(c.factor, level - 1))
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
  spear:      { name: 'Kopí',                  icon: '🗡️',  wood: 220, clay: 180, iron: 220, time: 3600,  smithy_req: 1,  stable_req: 0 },
  sword:      { name: 'Meč',                   icon: '⚔️',  wood: 260, clay: 240, iron: 380, time: 7200,  smithy_req: 3,  stable_req: 0 },
  axe:        { name: 'Sekera',                icon: '🪓',  wood: 220, clay: 180, iron: 240, time: 3600,  smithy_req: 2,  stable_req: 0 },
  archer:     { name: 'Luk',                   icon: '🏹',  wood: 260, clay: 240, iron: 380, time: 7200,  smithy_req: 5,  stable_req: 0 },
  spy:        { name: 'Špeh',                  icon: '🕵️', wood: 200, clay: 200, iron: 100, time: 3600,  smithy_req: 3,  stable_req: 1 },
  light_cav:  { name: 'Lehká kavalérie',       icon: '🐴',  wood: 320, clay: 260, iron: 420, time: 10800, smithy_req: 5,  stable_req: 1 },
  archer_cav: { name: 'Lučištník na koni',     icon: '🏇',  wood: 460, clay: 400, iron: 600, time: 18000, smithy_req: 8,  stable_req: 3 },
  heavy_cav:  { name: 'Těžká kavalérie',       icon: '🛡️', wood: 520, clay: 440, iron: 660, time: 21600, smithy_req: 10, stable_req: 5 },
  ram:        { name: 'Beranidlo',             icon: '🔨',  wood: 460, clay: 460, iron: 560, time: 21600, smithy_req: 10, stable_req: 0 },
  catapult:   { name: 'Katapult',              icon: '💣',  wood: 620, clay: 560, iron: 780, time: 28800, smithy_req: 12, stable_req: 0 }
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
  iron_mine:    [10,1,2,2,2,3,3,3,4,4,5,5,6,7,8,9,11,12,14,16,18,21,24,27,31],
  warehouse:    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  farm:         [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  hiding_place: [2,1,1,1,1,1,1,1,1,1],
  wall:         [5,1,1,2,2,2,3,3,4,4,5,5,6,7,8,9,10,11,13,15],
  courtyard:    [0],
  statue:       [10],
  manor:        [30]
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
  stable:       [24,29,35,41,50,60,72,86,103,124,149,178,214,257,308],
  workshop:     [10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319],
  market:       [42,50,60,73,87,105,125,150,181,217,260,312,374,449,539,647,777,932,1118,1342],
  wood_camp:    [19,23,27,33,39,47,57,68,82,98,118,141,169,203,244,293,351,422,506,607],
  clay_pit:     [24,23,27,33,39,47,57,68,82,98,118,141,169,203,244,293,351,422,506,607],
  iron_mine:    [10,12,14,17,21,25,30,36,43,52,62,74,89,107,128,154,185,222,266,319],
  warehouse:    [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  farm:         [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  hiding_place: [6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989,1187],
  wall:         [5,6,7,9,10,12,15,18,21,26,31,37,45,53,64,77,92,111,133,160,192,230,276,331,397,477,572,687,824,989],
  statue:       [8,10,12,14,17,20,24,29,34,41,50,59,71,86,103],
  courtyard:    [0],
  manor:        [256]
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
  // Přibližná úroveň budov podle bodů (26 = start, 12154 = full)
  const ratio = Math.min(1, points / 12154);
  const lvl = (max) => Math.round(ratio * max * (0.7 + Math.random() * 0.3));
  return [
    { type: 'townhall',     level: Math.max(1, lvl(30)) },
    { type: 'barracks',     level: lvl(25) },
    { type: 'smithy',       level: lvl(20) },
    { type: 'stable',       level: lvl(20) },
    { type: 'workshop',     level: lvl(15) },
    { type: 'market',       level: lvl(25) },
    { type: 'wood_camp',    level: Math.max(1, lvl(30)) },
    { type: 'clay_pit',     level: Math.max(1, lvl(30)) },
    { type: 'iron_mine',    level: Math.max(1, lvl(30)) },
    { type: 'warehouse',    level: Math.max(1, lvl(30)) },
    { type: 'farm',         level: Math.max(1, lvl(30)) },
    { type: 'hiding_place', level: lvl(10) },
    { type: 'wall',         level: wallLevel || 0 }
  ];
}

function getBuildTime(type, level, townhallLevel) {
  const baseTimes = {
    townhall:     727,
    barracks:     1453,
    stable:       4843,
    workshop:     4843,
    smithy:       4843,
    courtyard:    8766,
    statue:       1211,
    market:       2179,
    wood_camp:    727,
    clay_pit:     727,
    iron_mine:    872,
    farm:         969,
    warehouse:    823,
    hiding_place: 1453,
    wall:         2906,
    manor:        473650,
  };
  const tbase = baseTimes[type] || 727;
  const th = townhallLevel || 1;
  function rawTime(lvl) {
    const exp = lvl <= 2 ? -13 : lvl - 1 - 14 / (lvl - 1);
    return Math.max(10, tbase * Math.pow(1.332, exp) * Math.pow(1.05, -th));
  }
  let t;
  if (level <= 15) {
    t = rawTime(level);
  } else {
    const t15 = rawTime(15);
    const tRaw = rawTime(level);
    t = t15 * Math.pow(tRaw / t15, 0.4175);
  }
  return Math.max(10, Math.round(t));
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
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (ms > 5) console.log(`SLOW [${ms}ms] ${req.method} ${req.path}`);
  });
  next();
});

router.use((req, res, next) => {
  try {
    const userId = req.session.userId;
    if (!userId) return next();
    
    // Najdi aktuální vesnici
    const worldId = req.session.worldId;
    let currentVillage = null;
    if (worldId) {
      currentVillage = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? AND v.world_id = ? LIMIT 1').get(userId, worldId);
    }
    if (!currentVillage) {
      currentVillage = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.user_id = ? LIMIT 1').get(userId);
    }
    
    const playerWorlds = db.prepare('SELECT w.*, v.id as village_id FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ?').all(userId);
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
    
    // Add production and points to globals
    let globalProduction = { wood:0, clay:0, iron:0 };
    let globalVillagePoints = 0;
    if (currentVillage && globalResources) {
      const _mwBuildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(currentVillage.id);
      const _mwWs = currentVillage.world_speed || 1;
      globalProduction = {
        wood:  getProduction(_mwBuildings.find(b=>b.type==='wood_camp')?.level||0) * _mwWs,
        clay:  getProduction(_mwBuildings.find(b=>b.type==='clay_pit')?.level||0)  * _mwWs,
        iron:  getProduction(_mwBuildings.find(b=>b.type==='iron_mine')?.level||0) * _mwWs,
      };
      globalVillagePoints = getVillagePoints(currentVillage.id, db);
    }
    res.locals.globalVillage = currentVillage;
    res.locals.globalResources = globalResources;
    res.locals.globalCap = globalCap;
    res.locals.globalFarmCap = globalFarmCap;
    res.locals.globalUsedPop = globalUsedPop;
    res.locals.globalProduction = globalProduction;
    res.locals.globalVillagePoints = globalVillagePoints;
    res.locals.globalPlayerWorlds = playerWorlds;
    res.locals.globalUnreadCount = unreadCount;
    const unreadNotif = db.prepare('SELECT COUNT(*) as c FROM battle_reports WHERE (defender_user_id = ? OR attacker_user_id = ?) AND read = 0').get(userId, userId).c;
    res.locals.globalUnreadNotif = unreadNotif;
    res.locals.globalUsername = req.session.username;
  res.locals.globalUserId = req.session.userId;
  } catch(e) {}
  res.locals.currentPage = res.locals.currentPage || '';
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
router.get('/village/:id', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  processBuildQueue(village.id);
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
  const playerWorlds = db.prepare('SELECT w.*, v.id as village_id FROM worlds w JOIN villages v ON v.world_id = w.id WHERE v.user_id = ?').all(req.session.userId);
  req.session.worldId = village.world_id;
  const units = db.prepare('SELECT * FROM units WHERE village_id = ?').get(village.id);
  req.session.worldId = village.world_id;
  res.render('village', { village, resources, buildings, production, cap, now, username: req.session.username, isBuilding, getBuildTime, getProduction, getCapacity, villagePoints, unreadCount, farmCap, usedPop, playerWorlds, units, currentPage: 'village' });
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
  console.log('upgrade attempt:', building_type, nextLevel, 'meetsReqs:', meetsRequirements(building_type, buildings));
  if (!meetsRequirements(building_type, buildings)) return res.redirect('/village/' + village.id + '/townhall');
  // Kontrola max úrovně budovy
  const maxLvl = MAX_BUILDING_LEVELS[building_type] || 30;
  if (nextLevel > maxLvl) return res.redirect('/village/' + village.id + '/townhall');
  // Kontrola populace - nelze stavět pokud je selák plný
  const farmLvlCheck = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCapCheck = getFarmCapacity(farmLvlCheck);
  const usedPopCheck = getUsedPopulation(village.id);
  const popCost = getBuildingPopCost(building_type, nextLevel);
  if (usedPopCheck + popCost > farmCapCheck) return res.redirect('/village/' + village.id + '/townhall?error=population');
  // Zjisti čas dokončení - navazuje na poslední ve frontě
  const lastInQueue = db.prepare('SELECT MAX(finish_time) as last FROM build_queue WHERE village_id = ?').get(village.id);
  const startTime = Math.max(now, lastInQueue?.last || 0);
  const townhallLvl = db.prepare("SELECT level FROM buildings WHERE village_id = ? AND type = 'townhall'").get(village.id)?.level || 1;
  const buildTime = Math.max(3, Math.round(getBuildTime(building_type, nextLevel, townhallLvl) / (village.world_speed || 1)));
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
  generateBarbarianVillages(world_id, 5);
  res.redirect('/game');
});

router.get('/village/:id/townhall', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  processBuildQueue(village.id);
  const resources = updateResources(village.id);
  const buildingOrder = ['townhall','barracks','courtyard','smithy','stable','workshop','manor','statue','market','wood_camp','clay_pit','iron_mine','warehouse','farm','hiding_place','wall'];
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
  res.render('townhall', { village, resources, buildings, buildQueue, production, cap, now, username: req.session.username, isBuilding, getBuildTime, meetsRequirements, unreadCount: unreadCountTH, queuedLevels, farmCap: farmCapTH, usedPop: usedPopTH, playerWorlds: playerWorldsTH, query: req.query, currentPage: 'townhall' });
});

router.get('/world/:worldId/map', requireLogin, (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(req.params.worldId);
  if (!world) return res.redirect('/game');
  const villagesRaw = db.prepare(`SELECT v.*, u.username, t.id as tribe_id, t.tag as tribe_tag FROM villages v JOIN users u ON v.user_id = u.id LEFT JOIN tribe_members tm ON tm.user_id = u.id AND tm.tribe_id IN (SELECT id FROM tribes WHERE world_id = v.world_id) LEFT JOIN tribes t ON t.id = tm.tribe_id WHERE v.world_id = ?`).all(req.params.worldId);
  const villages = villagesRaw.map(v => ({ ...v, points: getVillagePoints(v.id, db) }));
  const barbVillages = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(req.params.worldId);
  const myVillage = db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, req.params.worldId);
  const unreadCountM = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const myVillageId = myVillage ? myVillage.id : null;
  const outgoingAttacks = myVillageId ? db.prepare("SELECT a.*, v.x as tx, v.y as ty FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'traveling'").all(myVillageId) : [];
  const outgoingBarbAttacks = myVillageId ? db.prepare("SELECT a.*, b.x as tx, b.y as ty FROM barbarian_attacks a JOIN barbarian_villages b ON a.barb_village_id = b.id WHERE a.attacker_village_id = ? AND a.status = 'traveling'").all(myVillageId) : [];
  const outgoingSupports = myVillageId ? db.prepare("SELECT s.*, v.x as tx, v.y as ty FROM support s JOIN villages v ON s.to_village_id = v.id WHERE s.from_village_id = ? AND s.status = 'traveling'").all(myVillageId) : [];
  res.render('map', { world, villages, barbVillages, myVillage, village: myVillage, username: req.session.username, unreadCount: unreadCountM, outgoingAttacks, outgoingBarbAttacks, outgoingSupports, currentPage: 'map' });
});

router.get('/village/:id/building/:type', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  processBuildQueue(village.id);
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
  res.render('building', { village, resources, buildings, building, production, cap, now, username: req.session.username, isBuilding, getBuildTime, getProduction, getCapacity, unreadCount: unreadCountB, currentPage: 'building' });
});

router.get('/world/:worldId/ranking', requireLogin, (req, res) => {
  const world = db.prepare('SELECT * FROM worlds WHERE id = ?').get(req.params.worldId);
  if (!world) return res.redirect('/game');
  const villagesRaw = db.prepare('SELECT v.*, u.username FROM villages v JOIN users u ON v.user_id = u.id WHERE v.world_id = ?').all(req.params.worldId);
  const villages = villagesRaw.map(v => ({ ...v, points: getVillagePoints(v.id, db) }));
  const barbVillages = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(req.params.worldId);
  const ranking = villages.map(v => ({
    ...v,
    points: getVillagePoints(v.id, db)
  })).sort((a,b) => b.points - a.points);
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
  const myVillageR = db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, req.params.worldId);
  res.render('ranking', { world, ranking, tribeRanking, village: myVillageR, username: req.session.username, myUserId: req.session.userId, unreadCount: unreadCountR, currentPage: 'ranking' });
});

router.get('/messages', requireLogin, (req, res) => {
  const inbox = db.prepare('SELECT m.*, u.username as from_name FROM messages m JOIN users u ON m.from_user_id = u.id WHERE m.to_user_id = ? ORDER BY m.created_at DESC').all(req.session.userId);
  const sent = db.prepare('SELECT m.*, u.username as to_name FROM messages m JOIN users u ON m.to_user_id = u.id WHERE m.from_user_id = ? ORDER BY m.created_at DESC').all(req.session.userId);
  const unreadCount = inbox.filter(m => !m.read).length;
  const users = db.prepare('SELECT id, username FROM users WHERE id != ?').all(req.session.userId);
  res.render('messages', { inbox, sent, users, username: req.session.username, unreadCount, currentPage: 'messages', sessionWorldId: req.session.worldId, newUserId: req.query.new || null });
});

router.post('/messages/send', requireLogin, (req, res) => {
  const { to_user_id, subject, body } = req.body;
  if (!to_user_id || !body) return res.redirect('/messages');
  const now = Math.floor(Date.now() / 1000);
  db.prepare('INSERT INTO messages (from_user_id, to_user_id, subject, body, created_at) VALUES (?, ?, ?, ?, ?)').run(req.session.userId, to_user_id, subject || '(bez předmětu)', body, now);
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
  if (village) {
    totalReports = db.prepare("SELECT COUNT(*) as c FROM battle_reports r WHERE r.attacker_village_id = ? OR r.defender_village_id = ?").get(village.id, village.id).c;
    reports = db.prepare("SELECT r.*, av.name as attacker_village_name, COALESCE(dv.name,'Barbarská vesnice') as defender_village_name, au.username as attacker_name, COALESCE(du.username,'Barbaři') as defender_name FROM battle_reports r JOIN villages av ON r.attacker_village_id = av.id LEFT JOIN villages dv ON r.defender_village_id = dv.id JOIN users au ON r.attacker_user_id = au.id LEFT JOIN users du ON r.defender_user_id = du.id WHERE r.attacker_village_id = ? OR r.defender_village_id = ? ORDER BY r.created_at DESC LIMIT ? OFFSET ?").all(village.id, village.id, perPage, offset);
    outgoing = db.prepare("SELECT a.*, v.name as target_name FROM attacks a JOIN villages v ON a.defender_village_id = v.id WHERE a.attacker_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
    incoming = db.prepare("SELECT a.*, v.name as attacker_name FROM attacks a JOIN villages v ON a.attacker_village_id = v.id WHERE a.defender_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  }
  const totalPages = Math.ceil(totalReports / perPage);
  res.render("notifications", { username: req.session.username, unreadCount, currentPage: "notifications", sessionWorldId: worldId, village, reports, outgoing, incoming, page, totalPages });
});


router.get('/village/:id/barracks', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  initVillage(village.id);
  const now = Math.floor(Date.now() / 1000);
  processBuildQueue(village.id);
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
  const researchDone = db.prepare('SELECT unit_type FROM research WHERE village_id = ? AND researched = 1').all(village.id).map(r => r.unit_type);
  res.render('barracks', { currentPage: 'barracks', village, resources, buildings, units, queue, queueStable, queueWorkshop, production, cap, now, username: req.session.username, unreadCount, UNITS, getTrainTime, farmCap: farmCapB, usedPop: usedPopB, worldSpeed: village.world_speed || 1, researchDone, RESEARCH });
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
  res.render('attack', { village, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS, targets, targetVillage, currentPage: 'attack' });
});

router.post('/village/:id/attack', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const { target_village_id, ...unitAmounts } = req.body;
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

  db.prepare('INSERT INTO attacks (attacker_village_id, defender_village_id, units_sent, arrive_time, status) VALUES (?, ?, ?, ?, ?)').run(village.id, targetVillage.id, JSON.stringify(unitsSent), arriveTime, 'traveling');
  res.redirect('/village/' + village.id + '/courtyard');
});

// Zpracuj příchozí útoky (voláno při načtení vesnice)
function processAttacks(villageId) {
  const now = Math.floor(Date.now() / 1000);
  // Označíme jako processing aby se nezpracovaly dvakrát
  db.prepare("UPDATE attacks SET status = 'processing' WHERE defender_village_id = ? AND arrive_time <= ? AND status = 'traveling'").run(villageId, now);
  const arrivedAttacks = db.prepare("SELECT * FROM attacks WHERE defender_village_id = ? AND status = 'processing'").all(villageId);
  
  arrivedAttacks.forEach(attack => {
    const attackerVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.attacker_village_id);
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
    if (Object.keys(survivingUnits).length > 0) {
      Object.keys(survivingUnits).forEach(type => {
        db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(survivingUnits[type], attack.attacker_village_id);
      });
    }

    // Aktualizuj obránce
    Object.keys(result.defenderLosses).forEach(type => {
      const loss = result.defenderLosses[type] || 0;
      if (loss > 0) db.prepare('UPDATE units SET ' + type + ' = MAX(0, ' + type + ' - ?) WHERE village_id = ?').run(loss, villageId);
    });

    // Poškození hradeb - pouze pokud nejde o špehování a jsou beranidla
    if (result.wallDamage > 0 && !result.spySuccess) {
      db.prepare('UPDATE buildings SET level = MAX(0, level - ?) WHERE village_id = ? AND type = ?').run(result.wallDamage, villageId, 'wall');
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
      spyResources = JSON.stringify({ wood: Math.floor(defenderResources?.wood || 0), clay: Math.floor(defenderResources?.clay || 0), iron: Math.floor(defenderResources?.iron || 0) });
    }
    // Ulož report
    const wallBefore = defenderBuildings.find(b => b.type === 'wall')?.level || 0;
    db.prepare('INSERT INTO battle_reports (attacker_user_id, defender_user_id, attacker_village_id, defender_village_id, attacker_units_sent, attacker_losses, defender_losses, stolen_wood, stolen_clay, stolen_iron, wall_before, wall_after, attacker_wins, total_attack, total_defense, created_at, spy_buildings, spy_units, spy_resources) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      attackerVillage.user_id, defenderVillage.user_id,
      attack.attacker_village_id, villageId,
      JSON.stringify(unitsSent), JSON.stringify(result.attackerLosses), JSON.stringify(result.defenderLosses),
      stolenWood, stolenClay, stolenIron,
      wallBefore, wallBefore - result.wallDamage,
      result.attackerWins ? 1 : 0,
      result.totalAttack, result.totalDefense, now,
      spyBuildings, spyUnits, spyResources
    );
    // Snížení oddanosti šlechticem (20-35 za každého přeživšího šlechtice)
    const survivingNobles = (unitsSent.noble || 0) - (result.attackerLosses.noble || 0);
    if (survivingNobles > 0 && result.attackerWins) {
      const loyaltyDrop = Math.floor(20 + Math.random() * 16); // 20-35
      const currentLoyalty = defenderVillage.loyalty !== undefined ? defenderVillage.loyalty : 100;
      const newLoyalty = currentLoyalty - loyaltyDrop;
      if (newLoyalty <= 0) {
        // Vesnice se přebírá!
        db.prepare('UPDATE villages SET user_id = ?, loyalty = 25, name = ? WHERE id = ?').run(
          attackerVillage.user_id,
          attackerVillage.name.replace('vesnice', 'dobytá vesnice'),
          villageId
        );
        // Přesuň budovy a zdroje - vesnice se resetuje na loyaltu 25
      } else {
        db.prepare('UPDATE villages SET loyalty = ? WHERE id = ?').run(newLoyalty, villageId);
      }
    }
    db.prepare('UPDATE attacks SET status = ? WHERE id = ?').run('resolved', attack.id);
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
  res.render('reports', { village, reports, outgoing, incoming, now, username: req.session.username, unreadCount, UNITS, currentPage: 'reports' });
});

router.get('/village/:id/reports/:reportId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.name as world_name FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const report = db.prepare('SELECT r.*, av.name as attacker_village_name, COALESCE(dv.name,\'Barbarská vesnice\') as defender_village_name, au.username as attacker_name, COALESCE(du.username,\'Barbaři\') as defender_name FROM battle_reports r JOIN villages av ON r.attacker_village_id = av.id LEFT JOIN villages dv ON r.defender_village_id = dv.id JOIN users au ON r.attacker_user_id = au.id LEFT JOIN users du ON r.defender_user_id = du.id WHERE r.id = ? AND (r.attacker_user_id = ? OR r.defender_user_id = ?)').get(req.params.reportId, req.session.userId, req.session.userId);
  if (!report) return res.redirect('/village/' + village.id + '/reports');
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  req.session.worldId = village.world_id;
  db.prepare('UPDATE battle_reports SET read = 1 WHERE id = ?').run(req.params.reportId);
  res.render('report_detail', { village, report, username: req.session.username, unreadCount, UNITS, currentPage: 'report_detail' });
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
  res.render('attack_barb', { village, barb: updatedBarb, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS, currentPage: 'attack_barb' });
});

router.post('/village/:id/attack/barbarian/:barbId', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const barb = db.prepare('SELECT * FROM barbarian_villages WHERE id = ? AND world_id = ?').get(req.params.barbId, village.world_id);
  if (!barb) return res.redirect('/game');

  // Zpracuj odeslané jednotky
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

  db.prepare('INSERT INTO barbarian_attacks (attacker_village_id, barb_village_id, units_sent, arrive_time, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(village.id, barb.id, JSON.stringify(unitsSent), arriveTime, 'traveling', now);

  res.redirect('/village/' + village.id + '/courtyard');
});

// Zpracuj příchozí útoky na barbary
function processBarbAttacks() {
  const now = Math.floor(Date.now() / 1000);
  // Nejdřív označíme útoky jako processing aby se nezpracovaly dvakrát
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

    // Odečti ztráty a vrať přeživší (jednotky jsou již odečteny při odeslání)
    // Vrať jen přeživší - ztráty zmizí
    Object.keys(unitsSent).forEach(type => {
      const sent = unitsSent[type] || 0;
      const lost = result.attackerLosses[type] || 0;
      const surviving = sent - lost;
      if (surviving > 0) db.prepare('UPDATE units SET ' + type + ' = ' + type + ' + ? WHERE village_id = ?').run(surviving, village.id);
    });

    // Snížení oddanosti barbara šlechticem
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
        initVillage(newVillageId);
        // Přidej suroviny barbara
        const barbWood = Math.floor(updatedBarb.wood);
        const barbClay = Math.floor(updatedBarb.clay);
        const barbIron = Math.floor(updatedBarb.iron);
        db.prepare('UPDATE resources SET wood = wood + ?, clay = clay + ?, iron = iron + ? WHERE village_id = ?').run(barbWood, barbClay, barbIron, newVillageId);
        // Ulož battle report o dobytí
        // Report o dobytí se uloží jako součást normálního battle reportu výše
        // Smaž barbara
        db.prepare('DELETE FROM barbarian_villages WHERE id = ?').run(barb.id);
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
    if (survivingBarbSpies > 0 && result.spySuccess) {
      const barbBuildingsData = updatedBarb.buildings ? JSON.parse(updatedBarb.buildings) : generateBarbBuildings(updatedBarb.points || 26, barbWall);
      barbSpyBuildings = JSON.stringify(barbBuildingsData);
      barbSpyUnits = JSON.stringify({});
      barbSpyResources = JSON.stringify({ wood: Math.floor(updatedBarb.wood), clay: Math.floor(updatedBarb.clay), iron: Math.floor(updatedBarb.iron) });
    }
    // Ulož report
    const attackNow = Math.floor(Date.now() / 1000);
    db.prepare('INSERT INTO battle_reports (attacker_user_id, defender_user_id, attacker_village_id, defender_village_id, attacker_units_sent, attacker_losses, defender_losses, stolen_wood, stolen_clay, stolen_iron, wall_before, wall_after, attacker_wins, total_attack, total_defense, created_at, spy_buildings, spy_units, spy_resources) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      village.user_id, 0, village.id, 0,
      JSON.stringify(unitsSent), JSON.stringify(result.attackerLosses),
      JSON.stringify({}),
      stolenWood, stolenClay, stolenIron, barbWall, Math.max(0, barbWall - (result.spySuccess ? 0 : result.wallDamage)),
      result.attackerWins ? 1 : 0, result.totalAttack, result.totalDefense, attackNow,
      barbSpyBuildings, barbSpyUnits, barbSpyResources
    );
    db.prepare("UPDATE barbarian_attacks SET status = 'resolved' WHERE id = ?").run(attack.id);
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
  const myVillageOV = db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, req.params.worldId);
  res.render('overview', { world, villages: villagesWithPoints, village: myVillageOV, currentPage: 'overview' });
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
  res.render('smithy', { village, resources, buildings, smithyLevel, production, cap, now, username: req.session.username, research, activeResearch, RESEARCH, worldSpeed: village.world_speed || 1, currentPage: 'smithy' });
});
router.post('/village/:id/smithy/research', requireLogin, (req, res) => {
  const { unit_type } = req.body;
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  if (!RESEARCH[unit_type]) return res.redirect('/village/' + village.id + '/smithy');
  const buildings = db.prepare('SELECT * FROM buildings WHERE village_id = ?').all(village.id);
  const smithyLevel = buildings.find(b => b.type === 'smithy')?.level || 0;
  const r = RESEARCH[unit_type];
  if (smithyLevel < r.smithy_req) return res.redirect('/village/' + village.id + '/smithy');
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

router.get('/logout', (req, res) => { req.session.destroy(); res.redirect('/login'); });
function processBuildQueueAll() {
  const now = Math.floor(Date.now() / 1000);
  const done = db.prepare('SELECT * FROM build_queue WHERE finish_time <= ?').all(now);
  done.forEach(q => {
    db.prepare('UPDATE buildings SET level = ? WHERE village_id = ? AND type = ?').run(q.target_level, q.village_id, q.building_type);
    db.prepare('DELETE FROM build_queue WHERE id = ?').run(q.id);
  });
  // Zpracuj také dokončené tréninky
  // Postupné přidávání jednotek - každá vyrobená jednotka se přidá ihned
  const allTraining = db.prepare('SELECT * FROM training_queue WHERE finish_time > ?').all(now);
  allTraining.forEach(q => {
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
      const attackerVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.attacker_village_id);
      const defenderVillage = db.prepare('SELECT * FROM villages WHERE id = ?').get(attack.defender_village_id);
      if (!attackerVillage || !defenderVillage) { db.prepare("UPDATE attacks SET status = 'resolved' WHERE id = ?").run(attack.id); return; }
      processAttacks(attack.defender_village_id);
    } catch(e) {}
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
  res.render('profile', { profileUser, villagesWithPoints, totalPoints, unreadCount, username: req.session.username, isOwner, worlds, selectedWorld, selectedWorldId, currentPage: 'profile' });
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
  res.render('tribes', { world, tribes, myMembership, village: myVillage, username: req.session.username, unreadCount, sessionWorldId: worldId, currentPage: 'tribes' });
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
  const myVillageT = db.prepare('SELECT * FROM villages WHERE user_id = ? AND world_id = ?').get(req.session.userId, worldId);
  res.render('tribe_detail', { world, tribe, members, chat, diplomacy, otherTribes, myMembership, isLeader, village: myVillageT, username: req.session.username, unreadCount, sessionWorldId: worldId, queryError: req.query.error || null, currentPage: 'tribe_detail' });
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

module.exports = router;
module.exports.processBuildQueueAll = processBuildQueueAll;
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
  res.render('statue', { village, resources, buildings, units, production, cap, queue, username: req.session.username, unreadCount, UNITS, worldSpeed: village.world_speed || 1, currentPage: 'statue' });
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

// Barbaři rostou každých 10 sekund (zohledňuje world_speed)
setInterval(() => {
  try {
    const worlds = db.prepare('SELECT * FROM worlds WHERE active = 1').all();
    worlds.forEach(world => {
      const barbs = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(world.id);
      const worldSpeed = world.speed || 1;
      // Za 10 sekund = 10/3600 hodiny
      const elapsed = 10 / 3600;
      barbs.forEach(b => {
        // Body rostou 1-3 za hodinu * speed * elapsed
        const pointGain = (1 + Math.random() * 2) * worldSpeed * elapsed;
        const newPoints = Math.min(Math.round((b.points || 26) + pointGain), 15000);
        // Hradby rostou s pravděpodobností 5%/hod * speed * elapsed
        const wallChance = 0.05 * worldSpeed * elapsed;
        const newWall = (b.wall_level < 20 && Math.random() < wallChance)
          ? b.wall_level + 1 : b.wall_level;
        // Regeneruj budovy každých ~100 bodů nebo při prvním nastavení
      const shouldRegen = !b.buildings || Math.floor(newPoints / 100) > Math.floor((b.points||26) / 100);
      if (shouldRegen) {
        const barbBuildings = generateBarbBuildings(newPoints, newWall);
        const realPoints = calcBarbPoints(barbBuildings);
        db.prepare('UPDATE barbarian_villages SET points = ?, wall_level = ?, buildings = ? WHERE id = ?').run(realPoints, newWall, JSON.stringify(barbBuildings), b.id);
      } else {
        db.prepare('UPDATE barbarian_villages SET points = ?, wall_level = ? WHERE id = ?').run(newPoints, newWall, b.id);
      }
      });
    });
  } catch(e) {}
}, 10000);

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
  const trainTimePerUnit = getTrainTime(q.unit_type, 1, village.world_speed || 1);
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

module.exports = router;

router.get('/village/:id/courtyard', requireLogin, (req, res) => {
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
  const incoming = db.prepare("SELECT a.*, v.name as attacker_name, v.x as ax, v.y as ay FROM attacks a JOIN villages v ON a.attacker_village_id = v.id WHERE a.defender_village_id = ? AND a.status = 'traveling' ORDER BY a.arrive_time").all(village.id);
  // Všechny vesnice světa pro výběr cíle
  const worldVillages = db.prepare('SELECT v.*, u.username FROM villages v JOIN users u ON v.user_id = u.id WHERE v.world_id = ? AND v.id != ?').all(village.world_id, village.id);
  const barbVillages = db.prepare('SELECT * FROM barbarian_villages WHERE world_id = ?').all(village.world_id);
  // Odchozí podpory
  const outgoingSupport = db.prepare("SELECT s.*, v.name as target_name FROM support s JOIN villages v ON s.to_village_id = v.id WHERE s.from_village_id = ? ORDER BY s.arrive_time").all(village.id);
  // Příchozí podpory
  const incomingSupport = db.prepare("SELECT s.*, v.name as from_name FROM support s JOIN villages v ON s.from_village_id = v.id WHERE s.to_village_id = ? ORDER BY s.arrive_time").all(village.id);
  req.session.worldId = village.world_id;
  res.render('courtyard', { village, resources, buildings, units, production, cap, now, username: req.session.username, unreadCount, UNITS, outgoingPlayer, outgoingBarb, incoming, worldVillages, barbVillages, worldSpeed, outgoingSupport, incomingSupport, currentPage: 'courtyard' });
});

router.post('/village/:id/support', requireLogin, (req, res) => {
  const village = db.prepare('SELECT v.*, w.speed as world_speed FROM villages v JOIN worlds w ON v.world_id = w.id WHERE v.id = ? AND v.user_id = ?').get(req.params.id, req.session.userId);
  if (!village) return res.redirect('/game');
  const targetId = parseInt(req.body.target_village_id);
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
  // Celkem šlechticů které jsi kdy vytvořil = aktuální počet + ti v queue
  const nobleInQueue = db.prepare("SELECT COUNT(*) as c FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id).c;
  const totalNoblesEver = nobleCount + nobleInQueue;
  // Pro N-tého šlechtice potřebuješ N mincí celkem
  const coinsNeeded = totalNoblesEver + 1;
  const queue = db.prepare("SELECT * FROM training_queue WHERE village_id = ? AND unit_type = 'noble' ORDER BY finish_time").all(village.id);
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE to_user_id = ? AND read = 0').get(req.session.userId).c;
  const woodLevel = buildings.find(b => b.type === 'wood_camp')?.level || 0;
  const clayLevel = buildings.find(b => b.type === 'clay_pit')?.level || 0;
  const ironLevel = buildings.find(b => b.type === 'iron_mine')?.level || 0;
  const ws = village.world_speed || 1;
  const production = { wood: getProduction(woodLevel)*ws, clay: getProduction(clayLevel)*ws, iron: getProduction(ironLevel)*ws };
  const cap = getCapacity(buildings.find(b => b.type === 'warehouse')?.level || 1);
  res.render('manor', { village, resources, buildings, manorLevel, units, coins, coinsNeeded, queue, unreadCount, username: req.session.username, production, cap, UNITS, worldSpeed: village.world_speed || 1, queryError: req.query.error || null });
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
  const nobleInQueue2 = db.prepare("SELECT COUNT(*) as c FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id).c;
  const totalNoblesEver2 = nobleCount2 + nobleInQueue2;
  const coinsNeeded = totalNoblesEver2 + 1;
  if (coins.amount < coinsNeeded) return res.redirect('/village/' + village.id + '/manor?error=coins');
  const NOBLE = UNITS['noble'];
  if (resources.wood < NOBLE.wood || resources.clay < NOBLE.clay || resources.iron < NOBLE.iron) return res.redirect('/village/' + village.id + '/manor?error=resources');
  const farmLvl = buildings.find(b => b.type === 'farm')?.level || 1;
  const farmCap = getFarmCapacity(farmLvl);
  const usedPop = getUsedPopulation(village.id);
  if (usedPop + NOBLE.pop > farmCap) return res.redirect('/village/' + village.id + '/manor?error=population');
  db.prepare('UPDATE resources SET wood = wood - ?, clay = clay - ?, iron = iron - ? WHERE village_id = ?').run(NOBLE.wood, NOBLE.clay, NOBLE.iron, village.id);
  // Mince se nespotřebují - zůstávají jako celkový počet vyražených
  const now = Math.floor(Date.now() / 1000);
  const lastQueue = db.prepare("SELECT MAX(finish_time) as last FROM training_queue WHERE village_id = ? AND unit_type = 'noble'").get(village.id);
  const startTime = Math.max(now, lastQueue?.last || 0);
  const trainTime = getTrainTime('noble', manorLevel, village.world_speed || 1);
  db.prepare('INSERT INTO training_queue (village_id, unit_type, amount, finish_time, given, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(village.id, 'noble', 1, startTime + trainTime, now);
  res.redirect('/village/' + village.id + '/manor');
});