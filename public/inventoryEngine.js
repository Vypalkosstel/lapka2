/**
 * inventoryEngine.js
 * Client-side Inventory popup controller for TW Clone.
 *
 * Depends on: jQuery, inventory.css, inventory.ejs partial
 *
 * Add to village.ejs before </body>:
 *   <script src="/inventoryEngine.js"></script>
 *
 * Add to header.ejs wherever you want the trigger link:
 *   <a href="#" id="inventory-trigger" title="Inventář">
 *     🎒 <span id="inventory-badge" style="display:none">0</span>
 *   </a>
 */

(function ($) {
  'use strict';

  var Inventory = {
    // ─── State ──────────────────────────────────────────────────────────────
    allItems:      [],       // raw item array from server
    filteredItems: [],       // after search/category filter
    categories:    {},       // { id: name }
    selectedKey:   null,     // currently selected item_key
    currentPage:   0,
    itemsPerPage:  24,       // 6 cols × 4 rows
    filterName:    '',
    filterCat:     '',
    busy:          false,

    // ─── Init ────────────────────────────────────────────────────────────────
    init: function () {
      this.allItems   = window.__INV_DATA__ || [];
      this.categories = window.__INV_CATS__ || {};

      this._buildDOM();
      this._bindEvents();
      this._applyFilter();
      this._updateBadge();
    },

    _buildDOM: function () {
      // Make sure backdrop exists
      if (!$('#inventory-backdrop').length) {
        $('<div id="inventory-backdrop"></div>').appendTo('body');
      }
    },

    _bindEvents: function () {
      var self = this;

      // Trigger button
      $(document).on('click', '#inventory-trigger', function (e) {
        e.preventDefault();
        self.open();
      });

      // Close button & backdrop
      $(document).on('click', '#inv-close, #inventory-backdrop', function (e) {
        e.preventDefault();
        self.close();
      });

      // ESC key
      $(document).on('keydown.inventory', function (e) {
        if (e.key === 'Escape') self.close();
      });

      // Search
      $(document).on('input', '#inv-search', function () {
        self.filterName = $(this).val().trim().toLowerCase();
        self.currentPage = 0;
        self._applyFilter();
      });

      // Category filter
      $(document).on('change', '#inv-cat-filter', function () {
        self.filterCat = $(this).val();
        self.currentPage = 0;
        self._applyFilter();
      });

      // Item slot click (delegated)
      $(document).on('click', '.inv-slot', function () {
        var key = $(this).data('key');
        self.selectItem(key);
      });
    },

    // ─── Open / Close ────────────────────────────────────────────────────────
    open: function () {
      this.reload(false);
      $('#inventory_popup').addClass('visible');
      $('#inventory-backdrop').addClass('visible');
    },

    close: function () {
      $('#inventory_popup').removeClass('visible');
      $('#inventory-backdrop').removeClass('visible');
    },

    // ─── Reload from server ──────────────────────────────────────────────────
    reload: function (keepPage) {
      var self = this;
      if (!keepPage) this.currentPage = 0;
      this.selectedKey = null;

      $.get('/api/inventory/list', function (data) {
        self.allItems   = data.items   || [];
        self.categories = data.categories || {};
        self._updateCategoryDropdown();
        self._applyFilter();
        self._updateBadge();
        self._clearDetail();
      }).fail(function () {
        // Fallback to seed data already in window
        self._applyFilter();
      });
    },

    // ─── Filter ──────────────────────────────────────────────────────────────
    _applyFilter: function () {
      var self = this;
      this.filteredItems = this.allItems.filter(function (item) {
        if (self.filterName && item.name.toLowerCase().indexOf(self.filterName) === -1) return false;
        if (self.filterCat  && String(item.category) !== String(self.filterCat))     return false;
        return true;
      });
      this._renderGrid();
      this._renderPagination();
    },

    // ─── Grid rendering ──────────────────────────────────────────────────────
    _renderGrid: function () {
      var self = this;
      var $grid = $('#inv-grid');
      $grid.find('.inv-slot').remove();
      $('#inv-empty-msg').toggle(this.filteredItems.length === 0);

      var start = this.currentPage * this.itemsPerPage;
      var end   = start + this.itemsPerPage;
      var page  = this.filteredItems.slice(start, end);

      page.forEach(function (item) {
        var key    = item.item_id + '_' + (item.instance_id || '0');
        var count  = item.amount || 1;
        var rarity = item.rarity || 0;

        var $slot = $('<div class="inv-slot"></div>')
          .data('key', key)
          .attr('title', item.name);

        if (rarity) $slot.addClass('rarity-' + rarity);
        if (key === self.selectedKey) $slot.addClass('selected');

        var $img = $('<img alt="" />')
          .attr('src', item.image || '/graphic/inventory/unknown.png')
          .on('error', function () { $(this).attr('src', '/graphic/inventory/unknown.png'); });
        $slot.append($img);

        if (count > 1) {
          $slot.append($('<div class="inv-slot-count"></div>').text(count));
        }
        if (item.is_new) {
          $slot.append($('<div class="inv-slot-new">Nový</div>'));
        }

        $grid.append($slot);
      });
    },

    _renderPagination: function () {
      var self  = this;
      var total = Math.ceil(this.filteredItems.length / this.itemsPerPage);
      var $pag  = $('#inv-pagination').empty();

      if (total <= 1) { $pag.hide(); return; }
      $pag.show();

      for (var i = 0; i < total; i++) {
        if (i === this.currentPage) {
          $pag.append($('<strong></strong>').text('›' + (i + 1) + '‹'));
        } else {
          (function (page) {
            $('<a href="#"></a>').text('[' + (page + 1) + ']')
              .on('click', function (e) { e.preventDefault(); self.showPage(page); })
              .appendTo($pag);
          })(i);
        }
        $pag.append(' ');
      }
    },

    showPage: function (page) {
      this.currentPage = page;
      this._renderGrid();
      this._renderPagination();
    },

    // ─── Item selection & detail ─────────────────────────────────────────────
    selectItem: function (key) {
      this.selectedKey = key;
      $('.inv-slot').removeClass('selected');
      $('.inv-slot[data-key="' + key + '"]').addClass('selected');

      var item = this._getItem(key);
      if (!item) { this._clearDetail(); return; }

      var catName  = this.categories[item.category]  || '';
      var typeName = this._typeName(item.type);
      var count    = item.amount || 1;

      $('#inv-detail-img').attr('src', item.image || '/graphic/inventory/unknown.png');
      $('#inv-detail-name').text(item.name);
      $('#inv-detail-type').text(typeName);
      $('#inv-detail-cat').text(catName);
      $('#inv-detail-count').text('Počet: ' + count);

      // Descriptions
      var $desc = $('#inv-detail-desc').empty();
      if (item.descriptions && item.descriptions.length) {
        item.descriptions.forEach(function (d) {
          var $p = $('<p></p>').html(d.text || d);
          if (d.color) $p.css('color', d.color);
          $desc.append($p);
        });
      } else if (item.description) {
        $desc.html('<p>' + item.description + '</p>');
      }

      // Expiry
      if (item.expires_at) {
        $desc.append('<p style="color:#8b1a1a;font-size:10px;">Vyprší: ' + new Date(item.expires_at * 1000).toLocaleDateString('cs-CZ') + '</p>');
      }

      // Amount selector for stackable items
      var $actions = $('#inv-detail-actions').empty();
      if (item.category === 2 && count > 1) {
        var sel = '<div class="inv-amount-row"><label>Množství: </label><select id="inv-amount">';
        for (var n = 1; n <= count; n++) sel += '<option value="' + n + '">' + n + '</option>';
        sel += '</select></div>';
        $actions.append(sel);
      }

      // Use / action buttons
      var self = this;
      if (item.actions && item.actions.length) {
        item.actions.forEach(function (action) {
          // Skip sitter-restricted actions
          if (action.allow_sitter === false && window.game_data && parseInt(window.game_data.player.sitter)) return;
          var $btn = $('<a href="#" class="inv-btn"></a>').text(action.name);
          $btn.on('click', function (e) {
            e.preventDefault();
            if (action.dialog) {
              self.openItemDialog(key, action.dialog);
            } else {
              self.confirmConsume(key, action.name);
            }
          });
          $actions.append($btn);
        });
      } else {
        // Fallback generic use button
        $('<a href="#" class="inv-btn">Použít</a>')
          .on('click', function (e) { e.preventDefault(); self.confirmConsume(key, item.name); })
          .appendTo($actions);
      }

      // Destroy button
      $('<a href="#" class="inv-btn danger" style="margin-top:4px">Zničit předmět</a>')
        .on('click', function (e) { e.preventDefault(); self.confirmDestroy(key, item.name); })
        .appendTo($actions);

      $('#inv-detail-content').show();
      $('.inv-detail-placeholder').hide();
    },

    _clearDetail: function () {
      this.selectedKey = null;
      $('#inv-detail-content').hide();
      $('.inv-detail-placeholder').show();
    },

    // ─── Item dialog (server-rendered popup) ─────────────────────────────────
    openItemDialog: function (key, dialogType) {
      var self = this;
      if (this.busy) return;
      this.setBusy(true);

      $.get('/api/inventory/dialog', { item_key: key, dialog: dialogType })
        .done(function (data) {
          self.setBusy(false);
          if (data && data.dialog && typeof Dialog !== 'undefined') {
            Dialog.show('item_' + key, data.dialog, function () { self.reload(true); });
          }
        })
        .fail(function () { self.setBusy(false); });
    },

    // ─── Consume ─────────────────────────────────────────────────────────────
    confirmConsume: function (key, name) {
      var self   = this;
      var amount = parseInt($('#inv-amount').val() || 1);
      var msg    = 'Opravdu chceš použít: <strong>' + $('<span>').text(name).html() + '</strong>';
      if (amount > 1) msg += ' × ' + amount;
      msg += '?';

      if (typeof UI !== 'undefined' && UI.ConfirmationBox) {
        UI.ConfirmationBox(msg, [{
          text: 'OK',
          confirm: true,
          callback: function () { self.doConsume(key, amount); }
        }], false, []);
      } else {
        if (confirm(name + ' — použít?')) this.doConsume(key, amount);
      }
    },

    doConsume: function (key, amount) {
      var self = this;
      if (this.busy) return;
      this.setBusy(true);

      $.post('/api/inventory/consume', { item_key: key, amount: amount || 1 })
        .done(function (data) {
          self.setBusy(false);
          if (data.error) {
            if (typeof UI !== 'undefined') UI.ErrorMessage(data.error);
            return;
          }
          if (data.popup && typeof Dialog !== 'undefined') {
            Dialog.show('item_consume', data.popup, function () { self.reload(true); });
          } else if (data.redirect) {
            window.location = data.redirect;
          } else {
            self.reload(true);
            if (data.success && typeof UI !== 'undefined') UI.SuccessMessage(data.success);
          }
        })
        .fail(function () { self.setBusy(false); });
    },

    // ─── Destroy ─────────────────────────────────────────────────────────────
    confirmDestroy: function (key, name) {
      var self = this;
      var msg  = 'Opravdu chceš <strong>zničit</strong>: ' + $('<span>').text(name).html() + '?<br>Tato akce je nevratná.';

      if (typeof UI !== 'undefined' && UI.ConfirmationBox) {
        UI.ConfirmationBox(msg, [{
          text: 'Zničit',
          confirm: true,
          callback: function () { self.doDestroy(key); }
        }], false, []);
      } else {
        if (confirm('Zničit ' + name + '?')) this.doDestroy(key);
      }
    },

    doDestroy: function (key) {
      var self = this;
      if (this.busy) return;
      this.setBusy(true);

      $.post('/api/inventory/destroy', { item_key: key })
        .done(function (data) {
          self.setBusy(false);
          self.reload(false);
          if (typeof UI !== 'undefined') UI.SuccessMessage(data.success || 'Předmět byl zničen.');
        })
        .fail(function () { self.setBusy(false); });
    },

    // ─── Helpers ─────────────────────────────────────────────────────────────
    setBusy: function (val) {
      this.busy = val;
      $('#inv-detail-actions .inv-btn').prop('disabled', val);
    },

    _getItem: function (key) {
      return this.allItems.find(function (item) {
        var k = item.item_id + '_' + (item.instance_id || '0');
        return k === key;
      }) || null;
    },

    _typeName: function (type) {
      var names = { 1: 'Vlastnost', 2: 'Použitelné', 3: 'Pasivní', 4: 'Aktivovatelné' };
      return names[type] || '';
    },

    _updateCategoryDropdown: function () {
      var self = this;
      var $sel = $('#inv-cat-filter');
      $sel.find('option:not(:first-child)').remove();
      var counts = {};
      this.allItems.forEach(function (item) {
        counts[item.category] = (counts[item.category] || 0) + (item.amount || 1);
      });
      Object.keys(this.categories).forEach(function (id) {
        if (counts[id]) {
          $sel.append('<option value="' + id + '">' + self.categories[id] + ' (' + counts[id] + ')</option>');
        }
      });
    },

    _updateBadge: function () {
      var newCount = this.allItems.filter(function (i) { return i.is_new; }).length;
      var $badge = $('#inventory-badge');
      if (newCount > 0) {
        $badge.text(newCount).show();
      } else {
        $badge.hide();
      }
    }
  };

  // Auto-init on DOM ready
  $(function () {
    if ($('#inventory_popup').length) {
      Inventory.init();
    }
  });

  window.Inventory = Inventory;

})(jQuery);
