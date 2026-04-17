/**
 * questEngine.js — Quest log UI controller with item tooltips
 */
(function () {
  'use strict';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function toast(msg, isError) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:99999;padding:8px 18px;border-radius:4px;font-family:Verdana,Arial,sans-serif;font-size:12px;opacity:0;transition:opacity .3s,bottom .3s;background:' + (isError ? 'rgba(160,40,40,.92)' : 'rgba(40,100,40,.92)') + ';color:#fff;';
    setTimeout(function () { t.style.opacity = '1'; t.style.bottom = '24px'; }, 10);
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.style.opacity = '0'; t.style.bottom = '12px'; }, 2800);
  }

  // ── Item tooltip ──────────────────────────────────────────────────────────
  var tooltipEl = null;
  function getTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.id = 'ql-item-tooltip';
      tooltipEl.style.cssText = 'display:none;position:fixed;z-index:99999;max-width:240px;background:#f4e4bc;border:1px solid #7d510f;border-radius:4px;box-shadow:2px 2px 6px rgba(0,0,0,.5);padding:8px;font-family:Verdana,Arial,sans-serif;font-size:11px;color:#3b1f00;pointer-events:none';
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }
  function showItemTooltip(e, item) {
    var tt = getTooltip();
    tt.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
        '<img src="' + item.img + '" style="width:36px;height:36px;border:1px solid #c8a060;background:#fffaec;padding:2px;border-radius:2px;">' +
        '<div><div style="font-weight:bold;font-size:12px;">' + escHtml(item.name) + '</div>' +
        '<div style="color:#6b4226;font-size:10px;">' + escHtml(item.type) + '</div>' +
        '<div style="color:#6b4226;font-size:10px;">' + escHtml(item.category) + '</div></div>' +
      '</div>' +
      '<div style="border-top:1px solid #c8a060;padding-top:5px;line-height:1.4;">' + escHtml(item.description) + '</div>' +
      '<div style="margin-top:6px;font-weight:bold;color:#5a3000;">Odměna za úkolovou řadu</div>';
    positionTooltip(e);
    tt.style.display = 'block';
  }
  function positionTooltip(e) {
    var tt = getTooltip();
    var x = e.clientX + 14, y = e.clientY + 14;
    if (x + 250 > window.innerWidth)  x = e.clientX - 254;
    if (y + 200 > window.innerHeight) y = e.clientY - 204;
    tt.style.left = x + 'px'; tt.style.top = y + 'px';
  }
  function hideItemTooltip() { getTooltip().style.display = 'none'; }

  // ── Constants ─────────────────────────────────────────────────────────────
  var CDN          = 'https://dscs.innogamescdn.com/asset/fc2e44c1/graphic/';
  var PALADIN_IMG  = CDN + 'paladin_new.png';
  var REWARD_CIRCLE= CDN + 'quests_new/reward_circle.webp';

  var ITEM_DATA = {
    'Privilej':                   { img:CDN+'items/3024.webp',                name:'Privilej',                  type:'Použitelné', category:'Verbování',         description:'Okamžitě přidá 1 Šlechtic do tvé právě vybrané vesnice.' },
    'Surovinový balíček (10%)':   { img:CDN+'items/resources_percent_10.webp',name:'Surovinový balíček (10%)',  type:'Použitelné', category:'Surovinový balíček', description:'Přidá 10% surovin z kapacity tvého skladiště ve všech tvých vesnicích.' },
    'Válečné úsilí':              { img:CDN+'items/3027.webp',                name:'Válečné úsilí',             type:'Použitelné', category:'Vesnice',            description:'+30% produkce surovin. Doba trvání: 48:00:00. Platí pro: Všechny vesnice.' },
    'Mistr zbraní':               { img:CDN+'items/3036.webp',                name:'Mistr zbraní',              type:'Použitelné', category:'Verbování',         description:'Trvale zvýší rychlost rekrutace v Kasárnách o 10%.' },
    'Edikt akademie':             { img:CDN+'items/3099.webp',                name:'Edikt akademie',            type:'Použitelné', category:'Verbování',         description:'Všechny rekrutace v Panském dvoře jsou o 25% rychlejší! Doba trvání: 24:00:00.' },
    'Odznak nouze':               { img:CDN+'items/3005.webp',                name:'Odznak nouze',              type:'Použitelné', category:'Jednotky',          description:'Příchozí podpora cestuje o 30% rychleji. Doba trvání: 48:00:00.' },
    'Střední válečná truhla':     { img:CDN+'items/3078.webp',                name:'Střední válečná truhla',    type:'Použitelné', category:'Vesnice',            description:'Přidá zlaté mince do panského dvora.' },
    'Válečný velitel':            { img:CDN+'items/3081.webp',                name:'Válečný velitel',           type:'Použitelné', category:'Verbování',         description:'Náklady na rekrutaci jsou o 5% sníženy! Doba trvání: 120:00:00.' },
    'Posílení stájí':             { img:CDN+'items/3073.webp',                name:'Posílení stájí',            type:'Použitelné', category:'Verbování',         description:'Všechny rekrutace ve Stáji jsou o 15% rychlejší! Doba trvání: 24:00:00.' },
    'Okamžité oživení paladina':  { img:CDN+'quests_new/knight.webp',         name:'Okamžité oživení paladina', type:'Použitelné', category:'Verbování',         description:'Okamžitě dokončí oživování paladina.' },
    'Okamžité povolání paladina': { img:CDN+'quests_new/knight.webp',         name:'Okamžité povolání paladina',type:'Použitelné', category:'Verbování',         description:'Okamžitě dokončí verbování paladina.' },
  };

  var BUILDING_NAMES = {
    wood:'Dřevorubec', stone:'Lom na těžbu hlíny', iron:'Železný důl',
    main:'Hlavní budova', barracks:'Kasárna', stable:'Stáj',
    market:'Tržiště', smith:'Kovárna', wall:'Hradby',
    storage:'Skladiště', farm:'Selský dvůr', hide:'Skrýš',
    snob:'Panský dvůr', garage:'Dílna', statue:'Socha'
  };
  var UNIT_NAMES = {
    spear:       'Kopiník',
    sword:       'Šermíř',
    axe:         'Sekerník',
    archer:      'Lučištník',
    spy:         'Špeh',
    light_cav:   'Lehká kavalérie',
    archer_cav:  'Lučištník na koni',
    heavy_cav:   'Těžká kavalérie',
    ram:         'Beranidlo',
    catapult:    'Katapult',
    paladin:     'Paladin',
    noble:       'Šlechtic',
    militia:     'Domobrana'
  };
  var BUILDING_IMGS = {
    wood:'wood1', stone:'stone1', iron:'iron1', main:'main1',
    barracks:'barracks1', stable:'stable1', market:'market1',
    smith:'smith1', wall:'wall1', storage:'storage1',
    farm:'farm1', hide:'hide1', snob:'snob1', garage:'garage1',
    statue:'statue1'
  };
  var GOAL_IMGS = {
    attack:CDN+'quests/goals/attack_sent.webp', plunder:CDN+'quests/goals/attack_sent.webp',
    recruit_any:CDN+'quests/goals/units_recruited.webp', recruit_cavalry:CDN+'quests/goals/units_recruited.webp',
    recruit_paladin:CDN+'quests_new/knight.webp', population:CDN+'quests/goals/population_reached.webp',
    read_report:CDN+'quests/goals/report_read.webp', claim_reward:CDN+'big_buildings/main1.webp',
    use_feature:CDN+'quests/goals/feature_used.webp', visit_screen:CDN+'quests/goals/feature_used.webp',
    send_message:CDN+'quests/goals/message_sent.webp', send_support:CDN+'command/support.webp',
    join_tribe:CDN+'quests/forum.webp', post_in_forum:CDN+'quests/forum.webp',
    create_trade_offer:CDN+'quests/goals/res_trade_offer_created.webp',
    village_count:CDN+'quests/goals/village_conquered.webp',
    paladin_level:CDN+'quests_new/knight.webp', use_skill_book:CDN+'quests_new/knight.webp',
    revive_paladin:CDN+'quests_new/knight.webp', rename_village:CDN+'rename.webp',
    update_profile:CDN+'icons/account.webp', registered_account:CDN+'icons/account.webp',
  };

  function getBuildingImg(b) { return BUILDING_IMGS[b] ? CDN+'big_buildings/'+BUILDING_IMGS[b]+'.webp' : ''; }
  function getGoalImg(g) { return g.type === 'building' ? getBuildingImg(g.building) : (GOAL_IMGS[g.type]||''); }

  function goalTitle(g) {
    if (g.type==='building')          return 'Postav budovu '+(BUILDING_NAMES[g.building]||g.building);
    if (g.type==='recruit_any')       return 'Verbování';
    if (g.type==='attack')            return 'Útok';
    if (g.type==='population')        return 'Populace';
    if (g.type==='plunder')           return 'Plenění';
    if (g.type==='claim_reward')      return 'Odměny za výstavbu';
    if (g.type==='read_report')       return 'Bojová zpráva';
    if (g.type==='use_feature')       return 'Funkce';
    if (g.type==='village_count')     return 'Dobytí vesnice';
    if (g.type==='recruit_cavalry')   return 'Jezdectvo';
    if (g.type==='join_tribe')        return 'Připoj se ke kmeni';
    if (g.type==='send_message')      return 'Zpráva';
    if (g.type==='send_support')      return 'Podpora';
    if (g.type==='visit_screen')      return 'Navštiv obrazovku';
    if (g.type==='create_trade_offer')return 'Vytvořit nabídku';
    if (g.type==='recruit_paladin')   return 'Verbuj paladina';
    if (g.type==='paladin_level')     return 'Úroveň paladina';
    if (g.type==='use_skill_book')    return 'Kniha dovedností';
    if (g.type==='revive_paladin')    return 'Oživení paladina';
    return g.type||'';
  }

  function goalDescription(g) {
    if (g.type==='building')          return 'Postav budovu '+(BUILDING_NAMES[g.building]||g.building)+' v hlavní budově.';
    if (g.type==='recruit_any')       return 'Naverbuj '+g.min+' jednotku';
    if (g.type==='attack')            return 'Zaútoč '+g.count+'x';
    if (g.type==='population')        return 'Dosáhni populace '+g.min;
    if (g.type==='plunder')           return 'Vypleň '+g.total+' vesnic';
    if (g.type==='claim_reward')      return 'Vyber si odměnu na záložce Odměny';
    if (g.type==='read_report')       return 'Přečti zprávu z bitvy';
    if (g.type==='use_feature')       return 'Použij funkci: '+g.feature;
    if (g.type==='village_count')     return 'Dosáhni '+g.min+' vesnic';
    if (g.type==='recruit_cavalry')   return 'Naverbuj '+g.min+' jezdeckých jednotek';
    if (g.type==='join_tribe')        return 'Staň se členem kmene';
    if (g.type==='send_message')      return 'Napiš zprávu jinému hráči';
    if (g.type==='send_support')      return 'Pošli podporu do jiné vesnice';
    if (g.type==='visit_screen')      return 'Navštiv obrazovku: '+g.screen;
    if (g.type==='create_trade_offer')return 'Vytvoř nabídku na výměnu surovin na tržišti.';
    if (g.type==='recruit_paladin')   return 'Naverbuj paladina u Sochy';
    if (g.type==='paladin_level')     return 'Dosáhni úrovně paladina '+g.level;
    if (g.type==='use_skill_book')    return 'Použij Knihu dovedností';
    if (g.type==='revive_paladin')    return 'Oživení paladina u Sochy';
    return g.type||'';
  }

  function goalProgress(g) {
    var target = g.level || g.count || g.min || g.total || 1;
    var current = 0;
    if (g.type === 'building' && window.__GAME_STATE__ && window.__GAME_STATE__.buildings) {
      current = window.__GAME_STATE__.buildings[g.building] || 0;
    } else if (g.type === 'recruit_any' && window.__GAME_STATE__) {
      current = window.__GAME_STATE__.units_ever_recruited || 0;
    } else if (g.type === 'recruit_cavalry' && window.__GAME_STATE__) {
      current = window.__GAME_STATE__.cavalry_recruited || 0;
    } else if (g.type === 'population' && window.__GAME_STATE__) {
      current = window.__GAME_STATE__.population || 0;
    } else {
      current = g.current || (g.done ? target : 0);
    }
    return { current: Math.min(current, target), target: target };
  }
  // ── Storage overfill check ────────────────────────────────────────────────
  function getStorageState() {
    var s = window.__VILLAGE_STATE__ || {};
    return { wood: s.wood||0, clay: s.clay||0, iron: s.iron||0, cap: s.cap||0 };
  }

  function wouldOverfill(reward) {
    var s = getStorageState();
    if (s.cap === 0) return false;
    return (s.wood + (reward.wood||0)  > s.cap) ||
           (s.clay + (reward.stone||0) > s.cap) ||
           (s.iron + (reward.iron||0)  > s.cap);
  }

  function updateOverfillWarnings() {
    $$('tr[data-rid]').forEach(function(row) {
      var rid = row.dataset.rid;
      var rew = claimableRews.find(function(r){ return r.id === rid; });
      var claimTd = row.querySelector('.ql-claim-btn') ? row.querySelector('.ql-claim-btn').parentElement : null;
      if (!claimTd) return;
      var existing = claimTd.querySelector('.ql-warn');
      if (rew && rew.reward && wouldOverfill(rew.reward)) {
        if (!existing) {
          var warn = document.createElement('div');
          warn.className = 'ql-warn small warn';
          warn.style.cssText = 'font-size:10px;color:#dc0000;margin-top:2px;white-space:normal;max-width:80px;';
          warn.textContent = 'Varování: příliš málo místa ve skladišti';
          claimTd.appendChild(warn);
        }
      } else {
        if (existing) existing.remove();
      }
    });
    // claim-all warnings
    $$('.ql-claim-all-btn').forEach(function(btn) {
      var building = btn.dataset.building;
      var totalRew = claimableRews
        .filter(function(r){ return r.id.startsWith(building+'_'); })
        .reduce(function(acc,r){ acc.wood+=(r.reward?r.reward.wood:0); acc.stone+=(r.reward?r.reward.stone:0); acc.iron+=(r.reward?r.reward.iron:0); return acc; }, {wood:0,stone:0,iron:0});
      var td = btn.parentElement;
      var existing = td.querySelector('.ql-warn');
      if (wouldOverfill(totalRew)) {
        if (!existing) {
          var warn = document.createElement('div');
          warn.className = 'ql-warn small warn';
          warn.style.cssText = 'font-size:10px;color:#dc0000;margin-top:2px;white-space:normal;max-width:80px;';
          warn.textContent = 'Varování: příliš málo místa ve skladišti';
          td.appendChild(warn);
        }
      } else {
        if (existing) existing.remove();
      }
    });
  }

  // ── State ─────────────────────────────────────────────────────────────────
  var questState    = window.__QUEST_STATE__       || [];
  var claimableRews = window.__CLAIMABLE_REWARDS__ || [];
  var activeQuestId = null;

  var questMap = {};
  questState.forEach(function (ql) {
    ql.quests.forEach(function (q) { q.questlineId = ql.id; questMap[q.id] = q; });
  });

  var overlay = document.getElementById('questlog-overlay');
  var popup   = document.getElementById('questlog-popup');

  function openPopup() {
    if (!overlay || !popup) return;
    overlay.style.display = 'block';
    popup.style.display   = 'block';
    $$('.quest-paladin').forEach(function(el) {
      el.style.background = 'no-repeat url('+PALADIN_IMG+')';
      el.style.backgroundSize = 'cover';
    });
    if (!activeQuestId) { var fl = $('.quest-link'); if (fl) fl.click(); }
    updateOverfillWarnings();
  }

  function closePopup() {
    if (!overlay || !popup) return;
    overlay.style.display = 'none';
    popup.style.display   = 'none';
    hideItemTooltip();
  }

  function activateTab(tabId) {
    $$('.qline-tab').forEach(function(li){ li.classList.toggle('selected-tab', li.dataset.tab===tabId); });
    $$('.tab').forEach(function(div){ div.classList.toggle('active-tab', div.id===tabId); });
    if (tabId === 'reward-tab') updateOverfillWarnings();
  }

  function toggleQuestline(header) {
    var li = header.closest('li');
    var ul = li ? li.querySelector('.quests') : null;
    if (!ul) return;
    var isOpen = ul.classList.contains('opened');
    ul.classList.toggle('opened', !isOpen);
    header.classList.toggle('header-opened', !isOpen);
  }

  function escHtml(s) {
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function renderDetail(questId) {
    var q = questMap[questId];
    if (!q) return;
    var ql = questState.find(function(x){ return x.id === q.questlineId; });

    var panel = document.getElementById('ql-detail-panel');
    if (panel) { panel.classList.remove('invisible'); panel.style.visibility = 'visible'; }

    var el;
    el = document.getElementById('ql-qlname');    if (el) el.textContent = ql ? ql.name : '';
    el = document.getElementById('ql-qtitle');    if (el) el.textContent = q.title;
    el = document.getElementById('ql-objective'); if (el) el.textContent = q.description || '';

    var qlRewEl = document.getElementById('ql-ql-reward');
    if (qlRewEl && ql && ql.questline_reward) {
      var rewardName = ql.questline_reward.name || '';
      var itemData   = ITEM_DATA[rewardName];
      var imgSrc     = itemData ? itemData.img : (CDN+'awards/frame4.webp');
      qlRewEl.style.backgroundImage  = 'url('+REWARD_CIRCLE+')';
      qlRewEl.style.backgroundSize   = 'contain';
      qlRewEl.style.backgroundRepeat = 'no-repeat';
      qlRewEl.style.cursor           = 'help';
      qlRewEl.innerHTML = '<img src="'+imgSrc+'" style="width:48px;margin:11px;" data-reward="'+escHtml(rewardName)+'">';
    }

    var goalsWrap = document.getElementById('ql-goals');
    if (goalsWrap) {
      goalsWrap.innerHTML = (q.goals||[]).map(function(g) {
        var imgUrl = g.image || getGoalImg(g);
        var prog   = goalProgress(g);
        var pct    = prog.target > 0 ? Math.min(100, Math.round(prog.current/prog.target*100)) : 0;
        var bar = '<div class="progress-bar progress-bar-alive"><span class="label">'+prog.current+'/'+prog.target+'</span><div style="width:'+pct+'%;"><span class="label" style="width:304px;">'+prog.current+'/'+prog.target+'</span></div></div>';
        return '<div class="goal">'+
          '<div class="goal-left" style="position:relative;">'+
            '<h5>'+escHtml(goalTitle(g))+'</h5>'+
            '<p>'+escHtml(goalDescription(g))+'</p>'+bar+
          '</div>'+
          (imgUrl ? '<div class="goal-image" style="background-image:url('+imgUrl+');"></div>' : '')+
          
        '</div>';
      }).join('');
    }

    var rewSum  = document.getElementById('ql-reward-summary');
    var rewImg  = document.getElementById('ql-reward-img');
    var rewDesc = document.getElementById('ql-reward-desc');
    if (q.rewards && q.rewards.length && !q.completed) {
      if (rewSum) rewSum.classList.remove('hidden');
      if (rewImg && q.rewards[0]) {
        var r0 = q.rewards[0];
        var rSrc = r0.type==='units' ? CDN+'unit/unit_'+r0.unit+'@2x.webp' :
                   (r0.type==='item' && ITEM_DATA[r0.name]) ? ITEM_DATA[r0.name].img :
                   (r0.type==='item' && r0.name && r0.name.toLowerCase().indexOf('vlajka')>-1) ? CDN+'flags/package1.webp' : '';
        rewImg.innerHTML = rSrc ? '<img src="'+rSrc+'" style="width:40px;margin:10px;">' : '';
      }
      if (rewDesc) rewDesc.innerHTML = q.rewards.map(function(r){
        return r.type === 'units' ? r.amount + ' ' + (UNIT_NAMES[r.unit] || r.unit) : r.type === 'item' ? r.name + (r.amount > 1 ? ' ×' + r.amount : '') : '';
      }).join('<br>');
    } else {
      if (rewSum) rewSum.classList.add('hidden');
    }

    var completeBtn = document.getElementById('ql-complete-btn');
    var skipBtn     = document.getElementById('ql-skip-btn');
    var skipNote    = document.getElementById('ql-skip-note');
    if (q.completed) {
      [completeBtn,skipBtn,skipNote].forEach(function(b){ if(b) b.classList.add('hidden'); });
    } else {
      var allDone = (q.goals||[]).length > 0 && (q.goals||[]).every(function(g){ return g.done; });
      if (allDone) {
        if (completeBtn) { completeBtn.classList.remove('hidden'); completeBtn.dataset.qid = q.id; }
        if (skipBtn)  skipBtn.classList.add('hidden');
        if (skipNote) skipNote.classList.add('hidden');
      } else {
        if (completeBtn) completeBtn.classList.add('hidden');
        if (skipBtn)  { skipBtn.classList.remove('hidden'); skipBtn.classList.add('btn'); skipBtn.dataset.qid = q.id; }
        if (skipNote) skipNote.classList.remove('hidden');
      }
    }

    $$('.quest-link').forEach(function(a){ a.classList.remove('selected'); });
    var al = $('.quest-link[data-quest-id="'+questId+'"]');
    if (al) al.classList.add('selected');
  }

  function updateBadge() {
    var badge = document.getElementById('questlog-badge');
    if (!badge) return;
    var ready = questState.reduce(function(acc,ql){
      return acc + ql.quests.filter(function(q){ return !q.completed; }).length;
    }, 0);
    badge.textContent = ready;
    badge.style.display = ready > 0 ? 'inline-block' : 'none';
  }

  // ── Claim reward ──────────────────────────────────────────────────────────
  function claimReward(rewardId) {
    fetch('/api/quest/claim', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rewardId:rewardId})})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d.error) { toast(d.error, true); return; }
        if (d.ok) {
          if (d.resources) updateResources(d.resources);
          toast('Odměna převzata!');
          // Remove claimed from local array
          claimableRews = claimableRews.filter(function(r){ return r.id !== rewardId; });
          // Find next unclaimed reward for same building
          var parts = rewardId.split('_');
          var claimedLevel = parseInt(parts.pop());
          var building = parts.join('_');
          var nextRew = claimableRews.find(function(r) {
            var rp = r.id.split('_'); var rl = parseInt(rp.pop()); var rb = rp.join('_');
            return rb === building && rl > claimedLevel;
          });
          var row = $('tr[data-rid="' + rewardId + '"]');
          if (row) {
            if (nextRew) {
              row.dataset.rid = nextRew.id;
              var cells = row.querySelectorAll('td');
              if (cells[1]) cells[1].innerHTML = '<strong>' + nextRew.level + '</strong>';
              if (cells[2]) cells[2].innerHTML = '<span class="icon header wood"></span>' + (nextRew.reward ? nextRew.reward.wood : 0);
              if (cells[3]) cells[3].innerHTML = '<span class="icon header stone"></span>' + (nextRew.reward ? nextRew.reward.stone : 0);
              if (cells[4]) cells[4].innerHTML = '<span class="icon header iron"></span>' + (nextRew.reward ? nextRew.reward.iron : 0);
              var claimBtn = row.querySelector('.ql-claim-btn');
              if (claimBtn) claimBtn.dataset.rid = nextRew.id;
            } else {
              row.remove();
            }
          }
          updateOverfillWarnings();
        }
      }).catch(function(){});
  }

  function updateResources(res) {
    // Update window state for future overfill checks
    if (window.__VILLAGE_STATE__) {
      if (res.wood  !== undefined) window.__VILLAGE_STATE__.wood  = res.wood;
      if (res.stone !== undefined) window.__VILLAGE_STATE__.clay  = res.stone;
      if (res.iron  !== undefined) window.__VILLAGE_STATE__.iron  = res.iron;
    }
  }

  function completeQuest(qid) {
    fetch('/api/quest/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questId:qid})}).catch(function(){});
    var q = questMap[qid];
    if (q) { q.completed = true; q.state = 'finished'; }
    toast('Úkol dokončen!');
    var ql = questState.find(function(x){ return x.id === (q && q.questlineId); });
    var nextQ = ql ? ql.quests.find(function(x){ return !x.completed; }) : null;
    var sidebarLink = $('.quest-link[data-questline-id="'+(q ? q.questlineId : '')+'"]');
    if (sidebarLink && nextQ) {
      sidebarLink.textContent = nextQ.title;
      sidebarLink.dataset.questId = nextQ.id;
      sidebarLink.closest('li').className = 'quest-state quest-state-new';
    } else if (sidebarLink) {
      sidebarLink.textContent = 'Úkolová řada dokončena';
      sidebarLink.dataset.questId = '';
      sidebarLink.closest('li').className = 'quest-state quest-state-finished completed';
    }
    if (nextQ) { activeQuestId = nextQ.id; renderDetail(nextQ.id); }
    else renderDetail(qid);
  }

  // ── Events ────────────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {

    document.addEventListener('mouseover', function(e){
      var img = e.target.closest('[data-reward]');
      if (!img) return;
      var item = ITEM_DATA[img.getAttribute('data-reward')];
      if (item) showItemTooltip(e, item);
    });
    document.addEventListener('mousemove', function(e){
      if (e.target.closest('[data-reward]')) positionTooltip(e);
    });
    document.addEventListener('mouseout', function(e){
      if (e.target.closest('[data-reward]')) hideItemTooltip();
    });

    document.addEventListener('click', function(e){
      if (e.target.closest('#new_quest, #questlog-btn')) { e.preventDefault(); openPopup(); }
    });
    document.addEventListener('click', function(e){
      if (e.target.closest('#questlog-close') || e.target.id==='questlog-overlay') { e.preventDefault(); closePopup(); }
    });
    document.addEventListener('keydown', function(e){
      if (e.key==='Escape' && popup && popup.style.display!=='none') closePopup();
    });
    document.addEventListener('click', function(e){
      var link = e.target.closest('.tab-link');
      if (!link) return;
      e.preventDefault();
      var li = link.closest('.qline-tab');
      if (li && li.dataset.tab) activateTab(li.dataset.tab);
    });
    document.addEventListener('click', function(e){
      var hdr = e.target.closest('.questline-header');
      if (!hdr) return;
      e.preventDefault();
      toggleQuestline(hdr);
    });
    document.addEventListener('click', function(e){
      var link = e.target.closest('.quest-link');
      if (!link) return;
      e.preventDefault();
      var qid = link.dataset.questId;
      if (qid) { activeQuestId = qid; renderDetail(qid); }
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('#ql-complete-btn');
      if (!btn) return;
      e.preventDefault();
      var qid = btn.dataset.qid;
      if (qid) {
        fetch('/api/quest/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questId:qid})})
          .then(function(r){ return r.json(); })
          .then(function(d){
            if (d.rewards && d.rewards.length) {
              var msg = 'Úkol dokončen! Získal/a jsi: ' + d.rewards.map(function(r){
                return r.type === 'units' ? r.amount + '× ' + (UNIT_NAMES[r.unit] || r.unit) : '';
              }).filter(Boolean).join(', ');
              toast(msg);
            } else {
              toast('Úkol dokončen!');
            }
          }).catch(function(){ toast('Úkol dokončen!'); });
        completeQuest(qid);
      }
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('#ql-skip-btn');
      if (!btn) return;
      e.preventDefault();
      var qid = btn.dataset.qid;
      if (!qid) return;
      var q = questMap[qid];
      if (q) { q.completed=true; q.state='finished'; }
      toast('Úkol přeskočen.');
      completeQuest(qid);
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('.ql-claim-btn');
      if (!btn) return;
      e.preventDefault();
      claimReward(btn.dataset.rid);
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('.ql-claim-all-btn');
      if (!btn) return;
      e.preventDefault();
      var building = btn.dataset.building;
      fetch('/api/quest/claim-all', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({building:building})})
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d.ok) {
            $$('tr[data-rid]').forEach(function(row){
              var rid = row.dataset.rid;
              if (rid && rid.startsWith(building+'_')) row.remove();
            });
            claimableRews = claimableRews.filter(function(r){ return !r.id.startsWith(building+'_'); });
            if (d.resources) updateResources(d.resources);
            toast('Odměny převzaty!');
            updateOverfillWarnings();
          }
        }).catch(function(){});
    });

    updateBadge();
    updateOverfillWarnings();
  });

})();