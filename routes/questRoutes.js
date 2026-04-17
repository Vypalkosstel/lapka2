const express = require('express');
const router  = express.Router();
const { BUILDING_REWARD_TABLE } = require('../quests');

const DB_BUILDING_MAP = {
  wood:'wood_camp', stone:'clay_pit', iron:'iron_mine',
  main:'townhall', hide:'hiding_place', place:'courtyard',
  barracks:'barracks', stable:'stable', market:'market',
  smith:'smithy', wall:'wall', storage:'warehouse',
  farm:'farm', snob:'manor', garage:'workshop', statue:'statue'
};

function requireLogin(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not logged in' });
  next();
}

// POST /api/quest/complete
router.post('/complete', requireLogin, (req, res) => {
  const { questId } = req.body;
  if (!questId) return res.status(400).json({ error: 'Missing questId' });
  const db = req.app.locals.db;
  if (!db) return res.json({ ok: true });
  try {
    // Check not already completed
    const already = db.prepare('SELECT id FROM quest_progress WHERE user_id = ? AND quest_id = ?')
      .get(req.session.userId, questId);
    if (already) return res.json({ ok: true, alreadyClaimed: true });

    // Find quest rewards from QUESTLINES
    const { QUESTLINES } = require('../quests');
    let questRewards = [];
    for (const ql of QUESTLINES) {
      const q = ql.quests.find(q => q.id === questId);
      if (q) { questRewards = q.rewards || []; break; }
    }

    const villageId = req.session.villageId;

    // Give unit rewards
    if (villageId && questRewards.length > 0) {
      for (const reward of questRewards) {
        if (reward.type === 'units' && reward.unit && reward.amount) {
          // Ensure units row exists
          db.prepare('INSERT OR IGNORE INTO units (village_id) VALUES (?)').run(villageId);
          db.prepare(`UPDATE units SET ${reward.unit} = ${reward.unit} + ? WHERE village_id = ?`)
            .run(reward.amount, villageId);
        }
      }
    }

    // Mark quest complete
    db.prepare('INSERT OR IGNORE INTO quest_progress (user_id, quest_id, completed_at) VALUES (?, ?, ?)')
      .run(req.session.userId, questId, Math.floor(Date.now()/1000));

    res.json({ ok: true, rewards: questRewards });
  } catch (err) {
    console.error('[Quest] /complete error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/quest/claim — claim a single building reward
router.post('/claim', requireLogin, (req, res) => {
  const { rewardId } = req.body;
  if (!rewardId) return res.status(400).json({ error: 'Missing rewardId' });
  const db = req.app.locals.db;
  if (!db) return res.json({ ok: true });
  try {
    // rewardId format: "wood_1", "main_2", etc.
    const parts    = rewardId.split('_');
    const level    = parseInt(parts.pop());
    const building = parts.join('_');
    const reward   = BUILDING_REWARD_TABLE[building]?.[level];
    if (!reward) return res.json({ error: 'Reward not found: ' + rewardId });

    const already = db.prepare('SELECT id FROM quest_rewards_claimed WHERE user_id = ? AND reward_id = ?')
      .get(req.session.userId, rewardId);
    if (already) return res.json({ error: 'Already claimed' });

    const villageId = req.session.villageId;
    if (!villageId) return res.json({ error: 'No village selected' });

    db.prepare('UPDATE resources SET wood = wood + ?, clay = clay + ?, iron = iron + ? WHERE village_id = ?')
      .run(reward.wood || 0, reward.stone || 0, reward.iron || 0, villageId);
    db.prepare('INSERT INTO quest_rewards_claimed (user_id, reward_id, claimed_at) VALUES (?, ?, ?)')
      .run(req.session.userId, rewardId, Math.floor(Date.now()/1000));

    const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(villageId);
    res.json({ ok: true, resources: { wood: resources.wood, stone: resources.clay, iron: resources.iron } });
  } catch (err) {
    console.error('[Quest] /claim error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/quest/claim-all — claim all unclaimed rewards for a building
router.post('/claim-all', requireLogin, (req, res) => {
  const { building } = req.body;
  if (!building) return res.status(400).json({ error: 'Missing building' });
  const db = req.app.locals.db;
  if (!db) return res.json({ ok: true });
  try {
    const villageId = req.session.villageId;
    if (!villageId) return res.json({ error: 'No village selected' });

    const levels = BUILDING_REWARD_TABLE[building];
    if (!levels) return res.json({ error: 'No rewards for building: ' + building });

    // Get current building level using DB column name
    const dbType = DB_BUILDING_MAP[building] || building;
    const bRow = db.prepare('SELECT level FROM buildings WHERE village_id = ? AND type = ?')
      .get(villageId, dbType);
    const curLevel = bRow ? bRow.level : 0;

    let totalWood = 0, totalClay = 0, totalIron = 0;
    for (const [lvlStr, reward] of Object.entries(levels)) {
      const level    = parseInt(lvlStr);
      const rewardId = building + '_' + level;
      if (level > curLevel) continue;
      const already = db.prepare('SELECT id FROM quest_rewards_claimed WHERE user_id = ? AND reward_id = ?')
        .get(req.session.userId, rewardId);
      if (already) continue;
      totalWood += reward.wood  || 0;
      totalClay += reward.stone || 0;
      totalIron += reward.iron  || 0;
      db.prepare('INSERT INTO quest_rewards_claimed (user_id, reward_id, claimed_at) VALUES (?, ?, ?)')
        .run(req.session.userId, rewardId, Math.floor(Date.now()/1000));
    }

    if (totalWood + totalClay + totalIron > 0) {
      db.prepare('UPDATE resources SET wood = wood + ?, clay = clay + ?, iron = iron + ? WHERE village_id = ?')
        .run(totalWood, totalClay, totalIron, villageId);
    }

    const resources = db.prepare('SELECT * FROM resources WHERE village_id = ?').get(villageId);
    res.json({ ok: true, resources: { wood: resources.wood, stone: resources.clay, iron: resources.iron } });
  } catch (err) {
    console.error('[Quest] /claim-all error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;