/**
 * ROLE 3: AgentLens UI, Chat Widget & Consent Guard
 * Renders:
 * 1. Floating chat widget + BYO LLM key settings
 * 2. Consent Guard modal for 'write' actions & cross-site peer loads
 * 3. AgentLens drawer (Manifest inspector, sly_data policy toggle, live execution log, JSON export)
 */

export function mountOneTagUI({ runtime, manifest, network, onDownload }) {
  const host = document.createElement('div');
  host.id = 'onetag-root';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host { font-family: system-ui, -apple-system, sans-serif; }
      .fab {
        position: fixed; bottom: 20px; right: 20px; z-index: 9999;
        background: #111827; color: #fff; border: none; border-radius: 999px;
        padding: 12px 18px; font-weight: 600; cursor: pointer;
        box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      }
      .panel {
        position: fixed; bottom: 76px; right: 20px; width: 360px; max-height: 520px;
        background: #fff; border: 1px solid #e5e7eb; border-radius: 12px;
        box-shadow: 0 12px 32px rgba(0,0,0,0.18); display: none; flex-direction: column;
        overflow: hidden; z-index: 9999; color: #111827;
      }
      .panel.open { display: flex; }
      .header {
        background: #111827; color: #fff; padding: 10px 14px;
        display: flex; justify-content: space-between; align-items: center; font-size: 14px;
      }
      .tabs { display: flex; border-bottom: 1px solid #e5e7eb; background: #f9fafb; }
      .tab {
        flex: 1; padding: 8px; border: none; background: none; cursor: pointer;
        font-size: 12px; font-weight: 600; color: #6b7280;
      }
      .tab.active { color: #111827; border-bottom: 2px solid #2563eb; background: #fff; }
      .body { padding: 12px; overflow-y: auto; flex: 1; font-size: 13px; }
      .messages { display: flex; flex-direction: column; gap: 8px; min-height: 200px; }
      .msg { padding: 8px 10px; border-radius: 8px; max-width: 85%; line-height: 1.4; }
      .msg.user { background: #2563eb; color: #fff; align-self: flex-end; }
      .msg.bot { background: #f3f4f6; color: #111827; align-self: flex-start; }
      .input-row { display: flex; gap: 6px; padding: 10px; border-top: 1px solid #e5e7eb; }
      .input-row input { flex: 1; padding: 8px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 13px; }
      .btn { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 8px 12px; cursor: pointer; font-size: 12px; font-weight: 600; }
      .btn.secondary { background: #e5e7eb; color: #111827; }
      .log-item { font-family: monospace; font-size: 11px; padding: 6px; border-bottom: 1px solid #f3f4f6; }
      pre { background: #f3f4f6; padding: 8px; border-radius: 6px; overflow-x: auto; font-size: 11px; }
      .modal-backdrop {
        position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 10000;
        display: none; align-items: center; justify-content: center;
      }
      .modal-backdrop.open { display: flex; }
      .modal {
        background: #fff; padding: 18px; border-radius: 12px; width: 340px;
        box-shadow: 0 16px 40px rgba(0,0,0,0.25); color: #111827;
      }
      .modal h3 { margin: 0 0 8px; font-size: 16px; }
      .modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
      label { display: block; margin-top: 8px; font-size: 12px; font-weight: 600; }
      .field { width: 100%; box-sizing: border-box; padding: 6px 8px; margin-top: 4px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 12px; }
    </style>

    <button class="fab" id="toggle-btn">OneTag + AgentLens</button>

    <div class="panel" id="panel">
      <div class="header">
        <span>OneTag + AgentLens</span>
        <span style="font-size:11px;opacity:0.8;">MVP 0.3</span>
      </div>
      <div class="tabs">
        <button class="tab active" data-tab="chat">Chat</button>
        <button class="tab" data-tab="lens">AgentLens</button>
        <button class="tab" data-tab="settings">Settings</button>
      </div>

      <div class="body" id="tab-chat">
        <div class="messages" id="messages">
          <div class="msg bot">Hi! I auto-scanned this page. Ask me to search or submit a form.</div>
        </div>
      </div>

      <div class="body" id="tab-lens" style="display:none;">
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button class="btn secondary" id="dl-manifest">Export agent-manifest.json</button>
          <button class="btn secondary" id="dl-network">Export network.json</button>
        </div>
        <label><input type="checkbox" id="sly-toggle" /> Allow cross-site sly_data (default: deny)</label>
        <h4 style="margin:12px 0 4px;">Live Execution Log</h4>
        <div id="lens-logs"></div>
        <h4 style="margin:12px 0 4px;">Generated Manifest</h4>
        <pre id="manifest-preview"></pre>
      </div>

      <div class="body" id="tab-settings" style="display:none;">
        <label>LLM Endpoint (OpenAI-compatible / Otari)</label>
        <input class="field" id="llm-endpoint" value="https://api.openai.com/v1/chat/completions" />
        <label>Model</label>
        <input class="field" id="llm-model" value="gpt-4o-mini" />
        <label>API Key (BYOK, optional for demo)</label>
        <input class="field" id="llm-key" type="password" placeholder="sk-..." />
        <button class="btn" id="save-settings" style="margin-top:10px;">Save Settings</button>
      </div>

      <div class="input-row" id="chat-input-row">
        <input id="chat-input" placeholder="Ask the site agent..." />
        <button class="btn" id="send-btn">Send</button>
      </div>
    </div>

    <div class="modal-backdrop" id="consent-modal">
      <div class="modal">
        <h3 id="consent-title">Confirm Action</h3>
        <p id="consent-desc" style="font-size:13px;margin:0 0 8px;"></p>
        <pre id="consent-details"></pre>
        <div class="modal-actions">
          <button class="btn secondary" id="consent-deny">Deny</button>
          <button class="btn" id="consent-allow">Allow</button>
        </div>
      </div>
    </div>
  `;

  const panel = shadow.getElementById('panel');
  shadow.getElementById('toggle-btn').onclick = () => panel.classList.toggle('open');

  // Tabs
  const tabs = shadow.querySelectorAll('.tab');
  const tabBodies = {
    chat: shadow.getElementById('tab-chat'),
    lens: shadow.getElementById('tab-lens'),
    settings: shadow.getElementById('tab-settings'),
  };
  const inputRow = shadow.getElementById('chat-input-row');

  tabs.forEach((t) => {
    t.onclick = () => {
      tabs.forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      Object.entries(tabBodies).forEach(([k, el]) => {
        el.style.display = k === t.dataset.tab ? 'block' : 'none';
      });
      inputRow.style.display = t.dataset.tab === 'chat' ? 'flex' : 'none';
    };
  });

  // Manifest preview & export
  shadow.getElementById('manifest-preview').textContent = JSON.stringify(manifest, null, 2);
  shadow.getElementById('dl-manifest').onclick = () => onDownload('agent-manifest.json', manifest);
  shadow.getElementById('dl-network').onclick = () => onDownload('network.json', network);
  shadow.getElementById('sly-toggle').onchange = (e) => runtime.setSlyDataPolicy(e.target.checked);

  // Settings
  shadow.getElementById('save-settings').onclick = () => {
    runtime.setLlmConfig({
      endpoint: shadow.getElementById('llm-endpoint').value,
      model: shadow.getElementById('llm-model').value,
      apiKey: shadow.getElementById('llm-key').value,
    });
  };

  // Chat
  const messagesEl = shadow.getElementById('messages');
  const chatInput = shadow.getElementById('chat-input');
  const addMsg = (text, who) => {
    const div = document.createElement('div');
    div.className = `msg ${who}`;
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const sendMessage = async () => {
    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = '';
    addMsg(text, 'user');
    const res = await runtime.chat(text);
    addMsg(res.reply, 'bot');
  };
  shadow.getElementById('send-btn').onclick = sendMessage;
  chatInput.onkeydown = (e) => { if (e.key === 'Enter') sendMessage(); };

  // Consent Guard modal helper
  const modal = shadow.getElementById('consent-modal');
  const requestConsent = ({ title, description, details }) =>
    new Promise((resolve) => {
      shadow.getElementById('consent-title').textContent = title;
      shadow.getElementById('consent-desc').textContent = description;
      shadow.getElementById('consent-details').textContent = JSON.stringify(details, null, 2);
      modal.classList.add('open');

      const cleanup = (val) => {
        modal.classList.remove('open');
        resolve(val);
      };
      shadow.getElementById('consent-allow').onclick = () => cleanup(true);
      shadow.getElementById('consent-deny').onclick = () => cleanup(false);
    });

  // Live AgentLens log appender
  const logsEl = shadow.getElementById('lens-logs');
  const appendLog = (evt) => {
    const row = document.createElement('div');
    row.className = 'log-item';
    row.textContent = `[${evt.timestamp.slice(11, 19)}] ${evt.type}: ${JSON.stringify(evt.payload)}`;
    logsEl.prepend(row);
  };

  return { requestConsent, appendLog };
}
