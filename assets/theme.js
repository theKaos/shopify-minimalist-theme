/* HINWEIS: Fallback-Build. Diese Datei wird von 'npm run build'
   (Vite, Quelle: src/theme.js) überschrieben. */
/* minimalist — globales JS
   Progressive Enhancement: alles funktioniert auch ohne JS über
   native Formulare; JS ergänzt AJAX-Warenkorb, Drawer und Live-Feedback. */
(function () {
  'use strict';

  var strings = window.themeStrings || {};

  /* ---------- Helpers ---------- */
  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function formatMoney(cents) {
    var value = (cents / 100).toLocaleString(document.documentElement.lang || 'de', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
    return (window.themeMoneyFormat || '{{amount}} €').replace(/\{\{\s*amount[^}]*\}\}/, value);
  }

  /* ---------- Toast (aria-live Feedback) ---------- */
  var toastRegion = qs('#ToastRegion');
  var toastTimer = null;
  function showToast(message, variant) {
    if (!toastRegion) return;
    var icon = variant === 'error' ? '⚠' : '✓';
    toastRegion.innerHTML =
      '<div class="toast"><span class="toast__icon" aria-hidden="true">' + icon +
      '</span><span>' + message + '</span></div>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastRegion.innerHTML = ''; }, 5000);
  }

  /* ---------- Dialog / Drawer (natives <dialog>) ---------- */
  function setupDialogTriggers() {
    qsa('[data-dialog-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dlg = qs('#' + btn.getAttribute('data-dialog-open'));
        if (dlg && typeof dlg.showModal === 'function') {
          dlg.showModal();
          var focusTarget = qs('[autofocus]', dlg) || qs('input, button:not([data-dialog-close])', dlg);
          if (focusTarget) focusTarget.focus();
        }
      });
    });
    qsa('dialog').forEach(function (dlg) {
      qsa('[data-dialog-close]', dlg).forEach(function (btn) {
        btn.addEventListener('click', function () { dlg.close(); });
      });
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) dlg.close(); /* Klick auf Backdrop */
      });
    });
  }

  /* ---------- Menge (Quantity Stepper) ---------- */
  function setupQty(root) {
    qsa('.qty', root).forEach(function (el) {
      if (el.dataset.qtyReady) return;
      el.dataset.qtyReady = 'true';
      var input = qs('.qty__input', el);
      var minus = qs('[data-qty-minus]', el);
      var plus = qs('[data-qty-plus]', el);
      if (!input) return;
      function clamp(v) {
        var min = parseInt(input.min || '0', 10);
        var max = input.max ? parseInt(input.max, 10) : Infinity;
        return Math.max(min, Math.min(max, v));
      }
      function set(v, announce) {
        var c = clamp(v);
        if (String(c) !== input.value) {
          input.value = c;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (minus) minus.disabled = c <= parseInt(input.min || '0', 10);
        if (plus && input.max) plus.disabled = c >= parseInt(input.max, 10);
      }
      if (minus) minus.addEventListener('click', function () { set(parseInt(input.value || '1', 10) - 1, true); });
      if (plus) plus.addEventListener('click', function () { set(parseInt(input.value || '1', 10) + 1, true); });
      input.addEventListener('change', function () { set(parseInt(input.value || '1', 10) || 1, false); });
    });
  }

  /* ---------- Warenkorb: Anzahl im Header + Drawer neu rendern ---------- */
  function updateCartCount(count) {
    qsa('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.hidden = count === 0;
    });
    qsa('[data-cart-count-label]').forEach(function (el) {
      el.setAttribute('aria-label', (strings.cartLabel || 'Warenkorb, {{ count }} Artikel').replace('{{ count }}', count));
    });
  }

  function refreshCartDrawer(openAfter) {
    return fetch(window.location.pathname + '?section_id=cart-drawer')
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var fresh = qs('#CartDrawer .drawer__content-wrap', doc);
        var target = qs('#CartDrawer .drawer__content-wrap');
        if (fresh && target) {
          target.innerHTML = fresh.innerHTML;
          setupQty(target);
          bindCartForms(target);
        }
        var countEl = qs('[data-drawer-cart-count]', doc);
        if (countEl) updateCartCount(parseInt(countEl.getAttribute('data-drawer-cart-count'), 10) || 0);
        if (openAfter) {
          var dlg = qs('#CartDrawer');
          if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.showModal();
            var closeBtn = qs('[data-dialog-close]', dlg);
            if (closeBtn) closeBtn.focus();
          }
        }
      });
  }

  /* ---------- Produktformular: AJAX-Add-to-Cart ---------- */
  function bindProductForms() {
    qsa('form[data-product-form]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        if (!window.fetch) return; /* Fallback: normales Submit */
        e.preventDefault();
        var submitBtn = qs('[type="submit"]', form);
        if (submitBtn) submitBtn.setAttribute('aria-disabled', 'true');
        fetch('/cart/add.js', {
          method: 'POST',
          body: new FormData(form),
          headers: { 'Accept': 'application/json' }
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.description || res.data.message || (strings.addError || 'Das hat leider nicht geklappt.'), 'error');
              return;
            }
            showToast(strings.addedToCart || 'In den Warenkorb gelegt.');
            if (window.themeCartType === 'drawer') {
              refreshCartDrawer(true);
            } else {
              fetch('/cart.js').then(function (r) { return r.json(); }).then(function (cart) {
                updateCartCount(cart.item_count);
              });
            }
          })
          .catch(function () {
            showToast(strings.addError || 'Das hat leider nicht geklappt.', 'error');
          })
          .finally(function () {
            if (submitBtn) submitBtn.removeAttribute('aria-disabled');
          });
      });
    });
  }

  /* ---------- Warenkorb-Zeilen (Seite + Drawer): Menge ändern / entfernen ---------- */
  function changeLine(line, quantity, root) {
    return fetch('/cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ line: line, quantity: quantity })
    })
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        updateCartCount(cart.item_count);
        if (root && root.closest('dialog')) {
          refreshCartDrawer(false);
        } else if (qs('[data-cart-page]')) {
          window.location.reload();
        }
        if (quantity === 0) showToast(strings.removedFromCart || 'Artikel entfernt.');
      });
  }

  function bindCartForms(root) {
    qsa('[data-cart-line]', root || document).forEach(function (lineEl) {
      if (lineEl.dataset.lineReady) return;
      lineEl.dataset.lineReady = 'true';
      var line = parseInt(lineEl.getAttribute('data-cart-line'), 10);
      var input = qs('.qty__input', lineEl);
      if (input) {
        input.addEventListener('change', function () {
          changeLine(line, parseInt(input.value, 10) || 0, lineEl);
        });
      }
      var removeBtn = qs('[data-cart-remove]', lineEl);
      if (removeBtn) {
        removeBtn.addEventListener('click', function (e) {
          e.preventDefault();
          changeLine(line, 0, lineEl);
        });
      }
    });
  }

  /* ---------- Varianten-Auswahl (PDP) ---------- */
  function bindVariantPicker() {
    var picker = qs('[data-variant-picker]');
    if (!picker) return;
    var productDataEl = qs('#ProductJson');
    if (!productDataEl) return;
    var product;
    try { product = JSON.parse(productDataEl.textContent); } catch (e) { return; }
    var form = qs('form[data-product-form]');
    var idInput = form ? qs('input[name="id"]', form) : null;
    var priceEl = qs('[data-pdp-price]');
    var submitBtn = form ? qs('[type="submit"]', form) : null;
    var live = qs('[data-variant-live]');

    function currentOptions() {
      return qsa('fieldset', picker).map(function (fs) {
        var checked = qs('input:checked', fs);
        return checked ? checked.value : null;
      });
    }
    function findVariant(opts) {
      return product.variants.find(function (v) {
        return v.options.every(function (o, i) { return o === opts[i]; });
      });
    }
    picker.addEventListener('change', function () {
      var variant = findVariant(currentOptions());
      qsa('[data-selected-option]', picker).forEach(function (el) {
        var fs = el.closest('fieldset');
        var checked = fs ? qs('input:checked', fs) : null;
        if (checked) el.textContent = checked.value;
      });
      if (!variant) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = strings.unavailable || 'Nicht verfügbar';
        }
        return;
      }
      if (idInput) idInput.value = variant.id;
      if (priceEl) {
        var html = '';
        if (variant.compare_at_price && variant.compare_at_price > variant.price) {
          html = '<span class="price__sale">' + formatMoney(variant.price) + '</span>' +
            '<s class="price__compare">' + formatMoney(variant.compare_at_price) + '</s>' +
            '<span class="visually-hidden">' +
            (strings.saleFrom || 'Reduziert von {{ from }} auf {{ to }}')
              .replace('{{ from }}', formatMoney(variant.compare_at_price))
              .replace('{{ to }}', formatMoney(variant.price)) +
            '</span>';
        } else {
          html = '<span>' + formatMoney(variant.price) + '</span>';
        }
        priceEl.innerHTML = html;
      }
      if (submitBtn) {
        submitBtn.disabled = !variant.available;
        submitBtn.textContent = variant.available
          ? (strings.addToCart || 'In den Warenkorb')
          : (strings.soldOut || 'Ausverkauft');
      }
      if (live) {
        live.textContent = variant.available
          ? (strings.variantSelected || 'Ausgewählt: {{ title }}').replace('{{ title }}', variant.title)
          : (strings.variantSoldOut || '{{ title }} ist ausverkauft').replace('{{ title }}', variant.title);
      }
      var url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());
    });
  }

  /* ---------- Filter (PLP): Auto-Submit bei Änderung ---------- */
  function bindFilters() {
    qsa('form[data-filter-form]').forEach(function (form) {
      form.addEventListener('change', function (e) {
        if (e.target.matches('input[type="checkbox"], input[type="radio"], select')) {
          form.submit();
        }
      });
    });
  }

  /* ---------- Sortierung ---------- */
  function bindSort() {
    qsa('[data-sort-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var url = new URL(window.location.href);
        url.searchParams.set('sort_by', sel.value);
        url.searchParams.delete('page');
        window.location.href = url.toString();
      });
    });
  }

  /* ---------- Externe Links im RTE kennzeichnen? (nein — keine Automagie) ---------- */

  /* ---------- Init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    setupDialogTriggers();
    setupQty(document);
    bindProductForms();
    bindCartForms(document);
    bindVariantPicker();
    bindFilters();
    bindSort();
  });
})();
