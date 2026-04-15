/**
 * routes/questRoutes.js
 *
 * Mount this in your Express app:
 *   const questRoutes = require('./routes/questRoutes');
 *   app.use('/api/quest', questRoutes);
 *
 * Requires:
 *   - req.user.id  (set by your auth middleware)
 *   - DB models: Player, Village, PlayerQuest, QuestReward  (see schema below)
 *     OR fall back to in-memory / localStorage-only mode (no DB calls fail gracefully)
 */

'use strict';

const express = require('express');
const router  = express.Router();

// Try to load DB models — if they don't exist yet the routes still respond 200
// so the client doesn't break. Wire these up once you add the tables.
let db;
try { db = require('../models'); } catch (e) { db = null; }

const { QUEST_MAP, QUESTLINES } = require('../quests');

/* ── helper: ensure authenticated ────────────────────────────── */
function mustAuth(req, res, next) {
  if (!req.user || !req.user.id) return res.status(401).json({ error: 'Not logged in' });
  next();
}

/* ══════════════════════════════════════════════════════════════
   POST /api/quest/complete   { questId }
   Marks a quest as completed for the current player.
   ══════════════════════════════════════════════════════════════ */
router.post('/complete', mustAuth, async (req, res) => {
  const { questId } = req.body;
  if (!questId || !QUEST_MAP[questId]) {
    return res.status(400).json({ error: 'Unknown quest' });
  }

  const playerId = req.user.id;
  const quest    = QUEST_MAP[questId];

  try {
    if (db && db.PlayerQuest) {
      await db.PlayerQuest.upsert({
        player_id:  playerId,
        quest_id:   questId,
        completed:  true,
        completed_at: new Date(),
      });
    }

    // Grant unit rewards if any
    if (quest.rewards && db && db.Village) {
      for (const r of quest.rewards) {
        if (r.type === 'units') {
          // Add units to player's home village
          // Adjust column name to match your units table
          await db.sequelize.query(
            `UPDATE units SET ${r.unit} = ${r.unit} + :amount
               WHERE village_id = (SELECT id FROM villages WHERE player_id = :pid LIMIT 1)`,
            { replacements: { amount: r.amount, pid: playerId } }
          ).catch(() => {});
        }
      }
    }

    res.json({ ok: true, questId });
  } catch (err) {
    console.error('quest/complete error:', err);
    // Still return ok so client doesn't break
    res.json({ ok: true, questId });
  }
});

/* ══════════════════════════════════════════════════════════════
   POST /api/quest/claim   { rewardId }
   Claims a construction reward and adds resources to the village.
   ══════════════════════════════════════════════════════════════ */
router.post('/claim', mustAuth, async (req, res) => {
  const { rewardId } = req.body;   // e.g. "main_2"
  if (!rewardId) return res.status(400).json({ error: 'Missing rewardId' });

  const playerId = req.user.id;

  try {
    // Parse building + level from rewardId
    const [building, lvlStr] = rewardId.split('_');
    const level = parseInt(lvlStr, 10);

    // Look up reward amounts from the table
    const { BUILDING_REWARD_TABLE } = require('../quests');
    const table = BUILDING_REWARD_TABLE[building] || [];
    const row   = table.find(r => r.level === level);

    if (!row) return res.status(404).json({ error: 'Reward not found' });

    let updatedResources = null;

    if (db && db.Village) {
      // Mark as claimed
      await db.QuestReward?.upsert({
        player_id:  playerId,
        reward_id:  rewardId,
        claimed_at: new Date(),
      }).catch(() => {});

      // Add resources to the player's selected / first village
      const result = await db.sequelize.query(
        `UPDATE villages
            SET wood = LEAST(wood + :wood, storage_cap),
                clay = LEAST(clay + :clay, storage_cap),
                iron = LEAST(iron + :iron, storage_cap)
          WHERE player_id = :pid
          ORDER BY id LIMIT 1`,
        { replacements: { wood: row.wood, clay: row.stone, iron: row.iron, pid: playerId } }
      ).catch(() => null);

      // Return fresh resources so client can update header
      const [rows] = await db.sequelize.query(
        'SELECT wood, clay, iron FROM villages WHERE player_id = :pid ORDER BY id LIMIT 1',
        { replacements: { pid: playerId } }
      ).catch(() => [[]]);

      if (rows && rows[0]) updatedResources = rows[0];
    }

    res.json({ ok: true, rewardId, resources: updatedResources });
  } catch (err) {
    console.error('quest/claim error:', err);
    res.json({ ok: true, rewardId });
  }
});

/* ══════════════════════════════════════════════════════════════
   POST /api/quest/claim-ql   { questlineId }
   Claims the questline completion reward (item / special).
   In this implementation we just record the claim; extend to
   grant actual items once you have an inventory system.
   ══════════════════════════════════════════════════════════════ */
router.post('/claim-ql', mustAuth, async (req, res) => {
  const { questlineId } = req.body;
  const ql = QUESTLINES.find(q => q.id == questlineId);
  if (!ql) return res.status(400).json({ error: 'Unknown questline' });

  const playerId = req.user.id;

  try {
    if (db && db.PlayerQuestlineReward) {
      await db.PlayerQuestlineReward.upsert({
        player_id:     playerId,
        questline_id:  questlineId,
        claimed_at:    new Date(),
      }).catch(() => {});
    }
    // TODO: grant ql.rewardItem to player inventory
    res.json({ ok: true, questlineId, rewardItem: ql.rewardItem });
  } catch (err) {
    console.error('quest/claim-ql error:', err);
    res.json({ ok: true, questlineId });
  }
});

/* ══════════════════════════════════════════════════════════════
   GET /api/quest/state
   Returns full quest state JSON for the current player.
   Useful for SPA refresh without full page reload.
   ══════════════════════════════════════════════════════════════ */
router.get('/state', mustAuth, async (req, res) => {
  const playerId = req.user.id;
  try {
    // Build player state from DB (adjust to your schema)
    const state = { buildings: {}, units: {}, attacks: 0, tribe: false, claimedRewards: 0 };

    if (db) {
      // Buildings
      const [bldgs] = await db.sequelize.query(
        'SELECT type, level FROM buildings WHERE village_id = (SELECT id FROM villages WHERE player_id = :pid LIMIT 1)',
        { replacements: { pid: playerId } }
      ).catch(() => [[]]);
      const dbToTW = { townhall:'main', wood_camp:'wood', clay_pit:'stone', iron_mine:'iron',
                       warehouse:'storage', hiding_place:'hide', barracks:'barracks',
                       smithy:'smith', stable:'stable', workshop:'garage',
                       market:'market', farm:'farm', wall:'wall' };
      (bldgs || []).forEach(b => { state.buildings[dbToTW[b.type] || b.type] = b.level; });

      // Units
      const [[unitRow]] = await db.sequelize.query(
        'SELECT * FROM units WHERE village_id = (SELECT id FROM villages WHERE player_id = :pid LIMIT 1)',
        { replacements: { pid: playerId } }
      ).catch(() => [[]]);
      if (unitRow) Object.assign(state.units, unitRow);

      // Tribe membership
      const [[tribeRow]] = await db.sequelize.query(
        'SELECT tribe_id FROM players WHERE id = :pid',
        { replacements: { pid: playerId } }
      ).catch(() => [[]]);
      state.tribe = !!(tribeRow && tribeRow.tribe_id);

      // Claimed reward count
      const [[rewRow]] = await db.sequelize.query(
        'SELECT COUNT(*) as n FROM quest_rewards WHERE player_id = :pid',
        { replacements: { pid: playerId } }
      ).catch(() => [[{ n: 0 }]]);
      state.claimedRewards = rewRow ? rewRow.n : 0;
    }

    const { computeQuestState } = require('../quests');
    const progress = { completedQuests: [], claimedQuestlineRewards: [] };
    if (db && db.PlayerQuest) {
      const [rows] = await db.sequelize.query(
        'SELECT quest_id FROM player_quests WHERE player_id = :pid AND completed = 1',
        { replacements: { pid: playerId } }
      ).catch(() => [[]]);
      progress.completedQuests = (rows || []).map(r => r.quest_id);
    }

    res.json({ ok: true, questState: computeQuestState(progress, state) });
  } catch (err) {
    console.error('quest/state error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
