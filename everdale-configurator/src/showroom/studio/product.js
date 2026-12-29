import { cabinetPDF } from './stock';
import { setupSteps, downloadDimensions } from './steps';
import { estimate } from './estimate';
import db from './data.json';
export function wire(host, mode, signal) {
  const find = (s) => host.querySelector(s),
    el = (id) => find('#' + id);
  const syncSteps = setupSteps(host, mode);
  host.dataset.package = mode;
  if (mode !== 'cabinet') find('.measureChoice').firstChild.textContent = 'Cabinet dimensions';
  const buttons = [...host.querySelectorAll('.order button')];
  const checkout = el('checkout'),
    dialog = find('.summarySheet'),
    body = dialog.querySelector('div');
  let current,
    code,
    invalid,
    stock,
    reset,
    metric = false;
  const special = () => host.dataset.special === 'true';
  const storage = 'vanity:review:v1';
  el('designTools').append(find('.saveRow'), el('shared'));
  el('environment').hidden = mode === 'cabinet';
  el('review').hidden = true;
  el('choose').style.display = 'none';
  const link = () => {
    const q = new URLSearchParams({
      mode,
      model: current.id,
      details: '1',
      order: special() ? 'special' : 'stock',
      mood: host.dataset.mood,
    });
    if (!invalid) q.set('design', code);
    return location.origin + '/showroom/view?' + q;
  };
  function sync() {
    if (
      current &&
      host.dataset.details === 'true' &&
      location.protocol !== 'file:'
    )
      history.replaceState(null, '', link() + (location.hash === '#fps' ? '#fps' : ''));
  }
  host.addEventListener('viewchange', sync, { signal });
  function channel(value) {
    host.dataset.special = String(value);
    {
      const stockUI = !value;
      host.classList.add('cabinetViewer');
      host.classList.toggle('stockUI', stockUI);
      host.classList.toggle('cabinetQuote',value);
      if (el('catalog').dataset.quote !== String(value)) {
        el('catalog').dataset.quote=String(value);
        el('assembly').querySelector('span').textContent=value?'PDF  ›':'Download PDF ↓';
        el('catalog').firstChild.textContent=value?'Product catalogue ':'Product catalog ';
        el('catalog').querySelector('span').textContent=value?'Download Brochure  ›':'Brochure PDF ↓';
      }
      const more = find('.moreTools');
      if (more.dataset.stock !== String(stockUI)) {
        more.open = stockUI;
        const room = el('environment');
        room.open = stockUI;
        room.querySelector('summary').hidden = stockUI;
        find('#moods label').textContent = stockUI ? 'Room atmosphere' : 'Lighting & surfaces';
        for (const id of ['dimensions','priceDetails','refs','restore','reference','reset']) el(id).hidden = stockUI;
        more.dataset.stock = String(stockUI);
      }
      const isolate = el('bathSwitch');
      if (isolate && isolate.parentElement !== find('.viewModes')) find('.viewModes').append(isolate);
      el('panel36').hidden = true;
    }
    if (value) syncSteps();
    buttons.forEach((b, i) =>
      b.setAttribute('aria-pressed', String(!!i === value)),
    );
    checkout.textContent = value ? 'Request to Quote' : 'Add to Cart';
    checkout.disabled = invalid || (!stock && !value);
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (special() === !!i) return;
        channel(!!i);
        reset();
        if (i && !invalid) draft();
        const scroll = find('.studioScroll');
        const panel = find('.configurator');
        scroll.scrollTop = 0;
        panel.scrollTop = 0;
      }),
  );
  function draft() {
    el('availability').textContent = 'Estimated price';
    sync();
  }
  function specs() {
    const width = metric
      ? (current.width_in * 25.4).toLocaleString('en-US') + ' mm'
      : current.width_in + '″';
    el('spec').textContent =
      current.collection +
      ' · Cabinet width ' +
      width +
      ' · 2 doors' +
      (current.drawers ? ' · ' + current.drawers + ' drawers' : '') +
      ' · ' +
      el('finishName').textContent;
    el('units').textContent = metric ? 'Show inches' : 'Show millimetres';
  }
  el('units').onclick = () => {
    metric = !metric;
    specs();
  };
  function download(data, name) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(
      new Blob([data], { type: 'text/plain;charset=utf-8' }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  el('exportSpec').onclick = () =>
    download(
      [
        el('packageName').textContent,
        el('spec').textContent,
        ...Array.from(el('lines').childNodes, (n) => n.textContent),
        el('configSku').textContent,
        el('total').textContent + ' USD estimate before tax and shipping',
        invalid ? 'Custom sample excluded' : code,
        'Design preview only. Dimensions and installation must be verified.',
      ].join('\n'),
      current.id + '-selection.txt',
    );
  const money = (n) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(n / 100);
  function node(tag, text) {
    const n = document.createElement(tag);
    n.textContent = text;
    return n;
  }
  let memory = [];
  try {
    memory = JSON.parse(localStorage.getItem(storage) || '[]');
    if (!Array.isArray(memory)) memory = [];
  } catch {}
  function persist() {
    try {
      localStorage.setItem(storage, JSON.stringify(memory));
      return true;
    } catch {
      return false;
    }
  }
  function list() {
    dialog.querySelector('h2').textContent = 'Saved estimates';
    body.replaceChildren();
    if (!memory.length) body.append(node('p', 'No cart or quote drafts yet.'));
    memory.forEach((v, i) => {
      const del = node('button', 'Remove');
      del.onclick = () => {
        memory.splice(i, 1);
        persist();
        list();
      };
      const row = node(
        'p',
        v.sku + ' · ' + v.order + ' × ' + v.quantity + ' · ' + money(v.total),
      );
      row.append(del);
      body.append(row, node('p', v.code));
    });
    if (!dialog.open) dialog.showModal();
  }
  const view = node('button', 'Cart & quote drafts');
  view.onclick = list;
  el('designTools').append(view);
  checkout.onclick = () => {
    const item = {
      mode,
      code,
      market: 'US',
      revision: 1,
      order: special() ? 'special' : 'stock',
    };
    dialog.querySelector('h2').textContent = special()
      ? 'Quote preview'
      : 'Cart preview';
    const qty = node('input', '');
    qty.type = 'number';
    qty.min = '1';
    qty.max = '99';
    qty.value = '1';
    const label = node('label', 'Quantity');
    label.append(qty);
    const lines = node('section', ''),
      msg = node('p', ''),
      save = node(
        'button',
        special() ? 'Save quote draft' : 'Add to preview cart',
      );
    msg.setAttribute('role', 'status');
    body.replaceChildren(
      node('strong', el('spec').textContent),
      label,
      lines,
      msg,
      save,
    );
    let ticket = 0,
      result;
    async function check() {
      const turn = ++ticket;
      save.disabled = true;
      result = null;
      const input = { ...item, quantity: qty.valueAsNumber };
      try {
        let data = estimate(input, db);
        if (location.protocol !== 'file:') {
          const response = await fetch('/api/showroom/estimate', {
            method: 'POST',
            body: JSON.stringify(input),
            headers: { 'Content-Type': 'application/json' },
            signal,
          });
          if (!response.ok)
            throw Error('Estimate unavailable. Check the local server.');
          data = await response.json();
        }
        if (turn !== ticket) return;
        result = data;
        lines.replaceChildren(
          node('p', data.sku + ' · ' + money(data.base)),
          ...data.parts.map((x) =>
            node('p', x.description + (x.cents ? ' +' + money(x.cents) : '')),
          ),
          node('strong', money(data.total) + ' USD · estimate'),
        );
        msg.textContent = 'Tax and shipping excluded.';
        save.disabled = false;
      } catch (e) {
        if (turn === ticket) {
          lines.replaceChildren();
          msg.textContent = e.message;
        }
      }
    }
    qty.oninput = check;
    save.onclick = () => {
      if (!result) return;
      memory.push(result);
      const saved = persist();
      list();
      if (!saved)
        body.prepend(node('p', 'Session only. Local storage unavailable.'));
    };
    dialog.showModal();
    check();
  };
  dialog.querySelector('button').onclick = () => dialog.close();
  return {
    get key() {
      return 'showroom-design:' + mode + ':' + current.collection;
    },
    link,
    sync,
    channel,
    update(row, value, bad, available) {
      current = row;
      code = value;
      invalid = bad;
      stock = available;
      el('exportSpec').disabled = bad;
      channel(special());
      if (special() && !invalid) draft();
      specs();
      sync();
    },
    bind(row, resetOptions, size) {
      for (const id of ['assembly','catalog']) el(id).onclick = () =>
        cabinetPDF(id, row, size, el('finishName').textContent, host, mode);
      el('dimensions').onclick = () => downloadDimensions(row, size);
      reset = resetOptions;
      const wrap = el('widths'),
        title = node('div', 'Cabinet width'),
        group = node('div', '');
      title.className = 'row';
      title.append(node('span', row.width_in + '″'));
      group.className = 'widthButtons';
      for (const opt of el('size').options) {
        const b = node('button', opt.text);
        b.setAttribute('aria-pressed', String(opt.selected));
        b.onclick = () => {
          if (opt.selected) return;
          const next = db.rows.find((x) => x.id === opt.value);
          const fields = code.split('.');
          fields[1] = opt.value;
          if (!next.drawers) {
            fields[4] = '0';
            fields[7] = '0';
          }
          el('code').value = fields.join('.');
          if (invalid) {
            el('size').value = opt.value;
            el('size').onchange();
          } else el('restoreDesign').click();
        };
        group.append(b);
      }
      wrap.replaceChildren(title, group);
      el('model').textContent = row.collection;
      el('status').textContent = '';
    },
  };
}
