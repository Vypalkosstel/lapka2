/**
 * inventoryRoutes.js — Express routes for the Inventory system
 *
 * Mount in your app.js:
 *   app.use('/api/inventory', require('./routes/inventoryRoutes'));
 *
 * Item data shape (stored in player_items table or similar):
 * {
 *   item_id:      'resource_package',  // item type key
 *   instance_id:  1,                   // unique instance (0 for stackable)
 *   name:         'Balíček surovin',
 *   image:        '/graphic/inventory/resource_package.png',
 *   category:     2,                   // 1=Premium,2=Resource,3=Event,4=Units,5=Village,6=Recruit,7=Cosmetic
 *   type:         2,                   // 1=Property,2=Usable,3=Passive,4=Activatable
 *   rarity:       0,                   // 0=None,1=Common,2=Uncommon,3=Rare,4=Legendary
 *   amount:       3,
 *   description:  'Adds 10% resources',
 *   descriptions: [{text:'...', color:'#333'}],
 *   is_new:       true,
 *   expires_at:   null,                // unix timestamp or null
 *   actions:      [{name:'Použít', dialog:null, allow_sitter:true}]
 * }
 */

const express = require('express');
const router  = express.Router();

// ── Item category & type definitions ────────────────────────────────────────
const CATEGORIES = {
  1: 'Prémiový',
  2: 'Surovinový balíček',
  3: 'Položka z události',
  4: 'Jednotky',
  5: 'Vesnice',
  6: 'Verbování',
  7: 'Kosmetický'
};

const TYPES = {
  1: 'Vlastnost',
  2: 'Použitelné',
  3: 'Pasivní',
  4: 'Aktivovatelné'
};

// ── Built-in item definitions ─────────────────────────────────────────────
// Expand this registry with your actual game items.
const ITEM_REGISTRY = {
  'construction_booster_10': {
    item_id: 'construction_booster_10',
    name: 'Stavební booster (10%)',
    image: '/graphic/inventory/construction_booster.png',
    category: 5, type: 2, rarity: 0,
    descriptions: [{ text: 'Zkrátí zbývající dobu výstavby o 10 % v aktuální vesnici.', color: '#3b1f00' }],
    actions: [{ name: 'Použít', dialog: null, allow_sitter: true }]
  },
  'flag_1': {
    item_id: 'flag_1',
    name: 'Vlajka úrovně 1',
    image: '/graphic/inventory/flag_1.png',
    category: 5, type: 1, rarity: 1,
    descriptions: [{ text: 'Vlajku lze přiřadit vesnici pro poskytnutí bonusů.', color: '#3b1f00' }],
    actions: [{ name: 'Přiřadit vlajku', dialog: 'assign_flag', allow_sitter: true }]
  },
  'resource_package_10': {
    item_id: 'resource_package_10',
    name: 'Surovinový balíček (10%)',
    image: '/graphic/inventory/resource_package.png',
    category: 2, type: 2, rarity: 0,
    descriptions: [{ text: 'Přidá suroviny odpovídající 10 % kapacity skladu vaší vesnice.', color: '#3b1f00' }],
    actions: [{ name: 'Použít', dialog: null, allow_sitter: true }]
  },
  'loot_assistant_3d': {
    item_id: 'loot_assistant_3d',
    name: 'Loot Assistant (3 dny)',
    image: '/graphic/inventory/loot_assistant.png',
    category: 1, type: 2, rarity: 0,
    descriptions: [{ text: 'Aktivuje Loot Assistanta na 3 dny.', color: '#3b1f00' }],
    actions: [{ name: 'Aktivovat', dialog: null, allow_sitter: false }]
  },
  'privilege': {
    item_id: 'privilege',
    name: 'Privilej',
    image: '/graphic/inventory/privilege.png',
    category: 1, type: 2, rarity: 2,
    descriptions: [{ text: 'Odměna za dokončení celé questové linky Výstavba.', color: '#3b1f00' }],
    actions: [{ name: 'Použít', dialog: null, allow_sitter: false }]
  },
  'war_effort': {
    item_id: 'war_effort',
    name: 'Válečné úsilí',
    image: '/graphic/inventory/war_effort.png',
    category: 5, type: 2, rarity: 2,
    descriptions: [{ text: 'Odměna za dokončení questové linky Suroviny.', color: '#3b1f00' }],
    actions: [{ name: 'Použít', dialog: null, allow_sitter: false }]
  },
  'weapon_master': {
    item_id: 'weapon_master',
    name: 'Mistr zbraní',
    image: '/graphic/inventory/weapon_master.png',
    category: 4, type: 1, rarity: 3,
    descriptions: [{ text: 'Pasivní bonus: +5 % útok a obrana pro všechny jednotky ve vesnici.', color: '#3b1f00' }],
    actions: []
  },
  'academy_edict': {
    item_id: 'academy_edict',
    name: 'Edikt akademie',
    image: '/graphic/inventory/academy_edict.png',
    category: 5, type: 2, rarity: 3,
    descriptions: [{ text: 'Odměna za dokončení questové linky Diplomacie.', color: '#3b1f00' }],
    actions: [{ name: 'Použít', dialog: null, allow_sitter: false }]
  },
  'sigil_of_distress': {
    item_id: 'sigil_of_distress',
    name: 'Odznak nouze',
    image: '/graphic/inventory/sigil_of_distress.png',
    category: 5, type: 4, rarity: 2,
    descriptions: [{ text: 'Odměna za dokončení questové linky Kmen. Aktivovatelné: signalizuje kmenu nouzový stav.', color: '#3b1f00' }],
    actions: [{ name: 'Aktivovat', dialog: null, allow_sitter: false }]
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: get player's items from DB (replace with your actual DB query)
// Returns array of { item_id, instance_id, amount, is_new, expires_at, ...base }
// ─────────────────────────────────────────────────────────────────────────────
function getPlayerItems(playerId, db) {
  if (!db) return [];
  try {
    const rows = db.prepare('SELECT * FROM player_items WHERE player_id = ? ORDER BY created_at DESC').all(playerId);
    return rows.map(row => {
      const base = ITEM_REGISTRY[row.item_id] || {};
      return {
        ...base,
        item_id:     row.item_id,
        instance_id: row.instance_id || 0,
        amount:      row.amount || 1,
        is_new:      row.is_new === 1,
        expires_at:  row.expires_at || null
      };
    }).filter(item => item.name);
  } catch (err) {
    console.error('getPlayerItems error:', err);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/inventory/list
// Returns { items, categories }
// ─────────────────────────────────────────────────────────────────────────────
router.get('/list', async (req, res) => {
  try {
    const playerId = req.session?.player?.id;
    if (!playerId) return res.status(401).json({ error: 'Not logged in' });

    const db    = req.app.locals.db || null;
    const items = await getPlayerItems(playerId, db);

    res.json({ items, categories: CATEGORIES });
  } catch (err) {
    console.error('[Inventory] /list error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/inventory/consume
// Body: { item_key, amount }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/consume', async (req, res) => {
  try {
    const playerId = req.session?.player?.id;
    if (!playerId) return res.status(401).json({ error: 'Not logged in' });

    const { item_key, amount = 1 } = req.body;
    const [item_id] = (item_key || '').split('_instance_');
    const db = req.app.locals.db || null;

    if (!db) {
      return res.json({ success: 'Předmět použit.' });
    }

    // Check ownership
    const row = await db.get(
      'SELECT * FROM player_items WHERE player_id = ? AND item_id = ? LIMIT 1',
      [playerId, item_id]
    );
    if (!row) return res.json({ error: 'Předmět nenalezen.' });

    const newAmount = row.amount - parseInt(amount);
    if (newAmount < 0) return res.json({ error: 'Nedostatečné množství.' });

    if (newAmount === 0) {
      await db.run('DELETE FROM player_items WHERE id = ?', [row.id]);
    } else {
      await db.run('UPDATE player_items SET amount = ?, is_new = 0 WHERE id = ?', [newAmount, row.id]);
    }

    // TODO: apply item effect based on item_id here
    // e.g. if item_id === 'construction_booster_10' → reduce building queue time by 10%

    res.json({ success: 'Předmět byl použit.' });
  } catch (err) {
    console.error('[Inventory] /consume error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/inventory/destroy
// Body: { item_key }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/destroy', async (req, res) => {
  try {
    const playerId = req.session?.player?.id;
    if (!playerId) return res.status(401).json({ error: 'Not logged in' });

    const { item_key } = req.body;
    const [item_id]    = (item_key || '').split('_instance_');
    const db = req.app.locals.db || null;

    if (!db) return res.json({ success: 'Předmět zničen.' });

    await db.run(
      'DELETE FROM player_items WHERE player_id = ? AND item_id = ?',
      [playerId, item_id]
    );
    res.json({ success: 'Předmět byl zničen.' });
  } catch (err) {
    console.error('[Inventory] /destroy error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/inventory/dialog?item_key=...&dialog=...
// Returns { dialog: '<html>' } for server-rendered item dialogs
// ─────────────────────────────────────────────────────────────────────────────
router.get('/dialog', (req, res) => {
  const { dialog } = req.query;
  // Return a stub for now; extend with your EJS-rendered dialogs per dialog type
  const html = `<h3>${dialog || 'Item'}</h3><p>Dialog pro tento předmět není ještě implementován.</p>`;
  res.json({ dialog: html });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/inventory/grant  (internal / admin use)
// Body: { player_id, item_id, amount }
// Grants an item to a player — call from quest reward logic
// ─────────────────────────────────────────────────────────────────────────────
router.post('/grant', async (req, res) => {
  try {
    const { player_id, item_id, amount = 1 } = req.body;
    const db = req.app.locals.db || null;

    if (!ITEM_REGISTRY[item_id]) return res.status(400).json({ error: 'Unknown item_id: ' + item_id });
    if (!db) return res.json({ ok: true });

    const existing = await db.get(
      'SELECT * FROM player_items WHERE player_id = ? AND item_id = ?',
      [player_id, item_id]
    );

    if (existing) {
      await db.run(
        'UPDATE player_items SET amount = amount + ?, is_new = 1 WHERE id = ?',
        [amount, existing.id]
      );
    } else {
      await db.run(
        'INSERT INTO player_items (player_id, item_id, instance_id, amount, is_new) VALUES (?,?,0,?,1)',
        [player_id, item_id, amount]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('[Inventory] /grant error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
module.exports.ITEM_REGISTRY  = ITEM_REGISTRY;
module.exports.CATEGORIES     = CATEGORIES;
module.exports.getPlayerItems = getPlayerItems;
