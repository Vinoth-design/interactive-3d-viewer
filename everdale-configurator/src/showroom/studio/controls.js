import { fields, refs } from './fields';
function select(id, name) {
  return (
    '<label for="' +
    id +
    '">' +
    name +
    '</label><select id="' +
    id +
    '">' +
    fields[id] +
    '</select>'
  );
}
export function controlsHTML() {
  return `

 <div id="stage" aria-label="Interactive vanity"></div>
 <div class="workbench">
 <div id="tools36" class="glass">
 <button id="showStore"><svg viewBox="0 0 24 24"><path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10"/></svg>Showroom</button>
 <button id="arView"><svg viewBox="0 0 24 24"><path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M12 6l-5 3v6l5 3 5-3V9zM7 9l5 3 5-3m-5 3v6"/></svg>View in AR</button>
 <button id="returnPhoto" aria-label="View room render and film">Studio</button><button id="full" aria-label="Toggle fullscreen">⛶</button><select id="camera36" aria-label="Camera preset">${fields.camera36}</select>
 <button id="out36" aria-label="Zoom out">−</button><button id="in36" aria-label="Zoom in">+</button>
 <button id="home36" aria-label="Reset camera">↺</button></div>
 <div class="viewModes glass"><button data-shot="home">Room view</button><button data-shot="front">Front view</button><button data-shot="detail">Close-up</button></div>
 <div id="bar" class="glass"><button id="toggle" disabled>Open all</button><button id="parts36" aria-controls="panel36" aria-expanded="false">Parts</button><button hidden id="focusView">Details</button></div>
 <div id="panel36" class="glass" hidden>
 <div class="row"><strong>Cabinet parts</strong><button id="hide36" aria-label="Close parts">×</button></div>
 <div id="grid36"></div><div class="duo"><button id="open36">Open all</button><button id="close36">Close all</button></div>
 <p>Tap a door or drawer to move it. Drag to rotate and pinch to zoom.</p></div>
 </div><div class="waiting" role="status">Loading showroom…</div>
 <aside class="glass configurator" aria-label="Personalize your vanity">
 <div class="studioHead">
 <div class="row"><div><small id="packageName"></small><h1 id="model">Your vanity</h1></div>
 <button id="like" aria-label="Save cabinet size">♡</button></div>
 <div id="status" role="status"></div>
 <div class="order"><button aria-pressed="true">In Stock</button><button aria-pressed="false">Special Order</button></div>
 </div>
 <div class="studioScroll" role="region" tabindex="0" aria-label="Configuration options">
 <div id="widths"></div><div hidden id="choose"><div class="duo"><div>${select('family', 'Collection')}</div><div>${select('size', 'Cabinet width')}</div></div></div>
 <div id="options">
 <div hidden>${select('set', 'Package')}</div>
 <section class="finish"><div class="row"><strong>Finish</strong><span id="finishName"></span></div><div id="sw"></div></section>
 <label class="measureChoice">Product dimensions<input type="checkbox" role="switch" name="measure" value="on"></label>
 <section class="personal">
 <h2>Personalization</h2>
 <div class="steps" role="tablist" aria-label="Personalization"></div>
 <div class="stepContent" id="cabinetStep">
 <div>${select('metal', 'Hardware color')}</div>
 <div><div>${select('pull', 'Handle type')}</div><div>${select('knob', 'Knob type')}</div></div>
 <p id="drill" hidden>Confirm hole spacing before ordering replacement hardware.</p>
 <div>${select('interior', 'Storage')}</div>
 <button id="extend" hidden>Extend tray</button><div>${select('storage', 'Top drawers')}</div>
 </div>
 <div id="topPanel"><div class="stepContent" id="topStep">
 <div>${select('topType', 'Top design')}</div><div>${select('stone', 'Top finish')}</div>
 <div>${select('splash', 'Backsplash')}</div>
 <div><label id="bowlLabel" for="bowl">Vessel bowl</label><select id="bowl">${fields.bowl}</select></div>
 <p id="topNote"></p><button id="topZoom">View top ↗</button></div></div>
 <div id="bathOptions"><div id="fixtures">
 <div id="faucetStep" class="stepContent"><div>${select('faucet', 'Faucet type')}</div><div>${select('tap', 'Faucet finish')}</div></div>
 <div id="mirrorStep" class="stepContent"><div>${select('mirror', 'Mirror shape')}</div><div>${select('frameFinish', 'Frame finish')}</div></div>
 </div></div></section>
 <div class="documents"><h2>Documentation</h2>
 <button id="assembly">Assembly guide <span>Download PDF ↓</span></button>
 <button id="catalog">Product catalog <span>Brochure PDF ↓</span></button>
 <button id="dimensions">Vanity dimensions <span>PDF　›</span></button></div>
 <details class="moreTools"><summary>More options</summary>
 <div class="personalExtras">
 <details><summary>Custom texture</summary><p>Preview a JPG, PNG or WebP under 12 MB. Choose a catalog finish to save or share.</p>
 <input type="file" id="custom" aria-label="Upload finish texture" accept="image/jpeg,image/png,image/webp"><p id="feedback" role="status"></p></details>
 </div><details id="environment"><summary>Room atmosphere</summary><div id="moods"><label for="styleChoice">Lighting & surfaces</label></div><p>Room styling is for visualization only.</p></details>
 <details id="productInfo"><summary>Product information</summary><p id="spec"></p><button id="units">Show millimetres</button><button id="exportSpec">Download selection</button></details>
 <details id="priceDetails"><summary>Price & SKU breakdown</summary><div id="lines"></div><small>Configuration SKU</small><p id="configSku"></p></details>
 <details id="restore"><summary>Save & share design</summary><div id="designTools"></div><label for="code">V35 design code</label><input id="code"><button id="restoreDesign">Apply code</button></details>
 <button id="reference">Original studio render ↗</button>${refs}
 <details id="review"><summary>Model review</summary>
<label for="reviewState">Review status</label>
<select id="reviewState"><option>Pending</option><option>Looks good</option><option>Needs changes</option></select>
<label for="note">Notes for this size</label><textarea id="note" rows="3" maxlength="4000"></textarea>
<p id="reviewResult" role="status"></p><button id="exportNotes">Download reviews (JSON)</button></details>
<button id="reset">Reset personalization</button><button hidden id="jump"></button></details></div></div>
 <div class="studioFoot">
 <div class="saveRow"><button id="saveDesign">Save</button><button id="loadDesign">Load</button><button id="copyDesign">Share</button></div>
 <input id="shared" aria-label="Design code" hidden readonly><p id="result" role="status"></p>
 <div class="row"><strong id="total">—</strong><span id="availability"></span></div>
 <button class="gold" id="checkout" disabled>Add to Cart</button>
 <p>Preview · USD estimates exclude tax & shipping</p></div>
 </aside>
 <dialog class="summarySheet"><button aria-label="Close preview">×</button><h2></h2><div></div><p>No order or quote has been submitted.</p></dialog>
 `;
}
