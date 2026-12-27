import {scanPage,actionDefinitions} from './scanner.js';
import {generateConfig} from './generator.js';

export function mountExporter(document = globalThis.document) {
  if (document.querySelector('[data-onetag-ui]')) return;
  const host = document.createElement('aside');
  host.dataset.onetagUi = '';
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    :host{position:fixed;right:20px;bottom:20px;z-index:99999;font:14px system-ui;color:#17242b}
    section{background:#fff;border:1px solid #ccd8d8;border-radius:16px;padding:20px;width:min(380px,80vw);max-height:75vh;overflow:auto;box-shadow:0 12px 48px #17242b30}
    h2{margin:0 0 8px}p{line-height:1.5}button{background:#155e59;color:white;border:0;border-radius:6px;padding:10px;margin:4px;cursor:pointer}label{display:block;margin:12px 0}pre{white-space:pre-wrap;font-size:11px;max-height:180px;overflow:auto}summary{cursor:pointer}
  </style><section><h2>OneTag developer tools</h2><p>Review detected forms before exporting. Submission actions require runtime consent.</p><button id="scan">Scan page</button><div id="forms"></div><p id="status" role="status"></p><div id="downloads"></div><details><summary>Inspect scan</summary><pre></pre></details></section>`;
  const refresh = () => {
    const scan = scanPage(document);
    const forms = root.querySelector('#forms');
    forms.replaceChildren();
    for (const form of scan.forms) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox'; input.value = form.name; input.disabled = !form.supported;
      label.append(input,document.createTextNode(` ${form.description}${form.supported ? '' : ` — ${form.reasons.join(', ')}`}`));
      forms.append(label);
    }
    root.querySelector('pre').textContent = JSON.stringify(scan,null,2);
    const update = () => {
      const selected = [...forms.querySelectorAll('input:checked')].map(input => input.value);
      const files = generateConfig(scan,actionDefinitions(scan,selected));
      root.querySelector('#status').textContent = `${scan.forms.length} forms, ${scan.buttons.length} buttons, ${scan.links.length} links. ${selected.length} submission actions selected.`;
      const downloads = root.querySelector('#downloads');
      downloads.replaceChildren();
      for (const [name,content] of Object.entries(files)) {
        const button = document.createElement('button'); button.textContent = `Download ${name}`;
        button.onclick = () => {
          const url = URL.createObjectURL(new Blob([content],{type:name.endsWith('.json')?'application/json':'text/javascript'}));
          const link = document.createElement('a'); link.href = url; link.download = name; link.click();
          setTimeout(() => URL.revokeObjectURL(url),1000);
        };
        downloads.append(button);
      }
    };
    forms.onchange = update;
    update();
  };
  root.querySelector('#scan').onclick = refresh;
  refresh();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',() => mountExporter(),{once:true});
else mountExporter();
