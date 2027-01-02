/**
 * ROLE 3: AgentLens UI, Chat Widget & Consent Guard
 * Renders:
 * 1. Floating chat widget + BYO LLM key settings
 * 2. Consent Guard modal for 'write' actions & cross-site peer loads
 * 3. AgentLens drawer (Manifest inspector, sly_data policy toggle, live execution log, JSON export)
 */

export function mountOneTagUI({ runtime, manifest, network, onDownload }) {
  const tools = Array.isArray(network?.agents?.[0]?.tools) ? network.agents[0].tools : [];
  const actionCountLabel = `${tools.length} ${tools.length === 1 ? 'action' : 'actions'}`;

  const host = document.createElement('div');
  host.id = 'onetag-root';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host {
        --ot-bg: #ffffff;
        --ot-surface: #fafaf9;
        --ot-surface-alt: #f6f6f4;
        --ot-border: #e5e5e2;
        --ot-border-strong: #d4d4ce;
        --ot-text: #18181b;
        --ot-text-secondary: #3f3f46;
        --ot-muted: #626269;
        --ot-accent: #0f766e;
        --ot-accent-hover: #115e59;
        --ot-accent-soft: #f0fdfa;
        --ot-accent-border: #99f6e4;
        --ot-danger: #b42318;
        --ot-danger-hover: #912018;
        --ot-danger-soft: #fef3f2;
        --ot-danger-border: #fecdca;
        --ot-success: #166534;
        --ot-radius: 6px;
        --ot-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
        --ot-shadow-panel: 0 4px 16px rgba(0, 0, 0, 0.1);
        --ot-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        --ot-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-family: var(--ot-font-sans);
        font-size: 14px;
        color: var(--ot-text);
        -webkit-font-smoothing: antialiased;
      }

      *, *::before, *::after { box-sizing: border-box; }

      .fab {
        position: fixed;
        bottom: 16px;
        right: 12px;
        z-index: 9999;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #141413;
        color: #f4f4f5;
        border: 1px solid #272725;
        border-radius: 8px;
        padding: 9px 13px;
        font-family: var(--ot-font-sans);
        font-size: 13px;
        font-weight: 600;
        letter-spacing: -0.01em;
        cursor: pointer;
        box-shadow: var(--ot-shadow);
        transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease, transform 80ms ease;
      }
      .fab:hover { background: #222220; border-color: #383834; }
      .fab:active { background: #0c0c0b; transform: scale(0.98); }
      .fab:focus-visible { outline: 2px solid var(--ot-accent); outline-offset: 2px; }
      .fab:disabled { opacity: 0.55; cursor: not-allowed; }
      .fab-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 4px;
        background: #222220;
        border: 1px solid #383834;
        color: #e4e4e7;
        flex-shrink: 0;
      }

      .panel {
        position: fixed;
        bottom: 68px;
        right: 12px;
        width: min(380px, calc(100vw - 24px));
        max-height: min(560px, calc(100dvh - 84px));
        background: var(--ot-bg);
        border: 1px solid var(--ot-border-strong);
        border-radius: 8px;
        box-shadow: var(--ot-shadow-panel);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 9999;
        color: var(--ot-text);
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: scale(0.97) translateY(6px);
        transform-origin: bottom right;
        transition: opacity 140ms ease-out, transform 140ms ease-out;
      }
      .panel.open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: scale(1) translateY(0);
      }

      .header {
        background: #141413;
        color: #f4f4f5;
        padding: 10px 12px 10px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        flex-shrink: 0;
        border-bottom: 1px solid #272725;
      }
      .header-title {
        font-weight: 600;
        letter-spacing: -0.01em;
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .header-icon {
        display: inline-flex;
        color: #e4e4e7;
        flex-shrink: 0;
      }
      .header-meta {
        font-family: var(--ot-font-mono);
        font-size: 11px;
        color: #d4d4d8;
        background: #222220;
        border: 1px solid #383834;
        border-radius: 4px;
        padding: 2px 6px;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .close-btn {
        background: transparent;
        color: #d4d4d8;
        border: 1px solid transparent;
        border-radius: 5px;
        width: 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 120ms ease, color 120ms ease;
      }
      .close-btn:hover { background: #272725; color: #ffffff; }
      .close-btn:active { background: #383834; }
      .close-btn:focus-visible { outline: 2px solid #5eead4; outline-offset: 1px; }

      .tabs {
        display: flex;
        border-bottom: 1px solid var(--ot-border);
        background: var(--ot-surface);
        padding: 0 8px;
        gap: 4px;
        flex-shrink: 0;
      }
      .tab {
        flex: 1;
        padding: 10px 8px;
        border: none;
        border-bottom: 2px solid transparent;
        background: transparent;
        cursor: pointer;
        font-family: var(--ot-font-sans);
        font-size: 12.5px;
        font-weight: 600;
        color: var(--ot-muted);
        transition: color 120ms ease, background-color 120ms ease;
      }
      .tab:hover { color: var(--ot-text); background: var(--ot-surface-alt); }
      .tab:active { background: var(--ot-border); }
      .tab:focus-visible { outline: 2px solid var(--ot-accent); outline-offset: -2px; border-radius: 4px; }
      .tab.active {
        color: var(--ot-accent);
        border-bottom-color: var(--ot-accent);
        background: transparent;
      }

      .body {
        padding: 14px;
        overflow-y: auto;
        flex: 1;
        font-size: 14px;
        line-height: 1.45;
        background: var(--ot-bg);
      }
      .body[hidden] { display: none; }

      .messages {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 196px;
      }
      .msg {
        padding: 9px 12px;
        border-radius: 8px;
        max-width: 88%;
        font-size: 13.5px;
        line-height: 1.45;
        word-break: break-word;
      }
      .msg.user {
        background: var(--ot-accent);
        color: #ffffff;
        align-self: flex-end;
      }
      .msg.bot {
        background: var(--ot-surface-alt);
        border: 1px solid var(--ot-border);
        color: var(--ot-text);
        align-self: flex-start;
      }
      .msg.pending {
        background: var(--ot-surface);
        color: var(--ot-muted);
        border: 1px dashed var(--ot-border-strong);
        font-style: italic;
        align-self: flex-start;
      }
      .msg.error {
        background: var(--ot-danger-soft);
        color: var(--ot-danger);
        border: 1px solid var(--ot-danger-border);
        align-self: flex-start;
      }
      .retry-btn {
        margin-top: 6px;
        display: inline-block;
        padding: 4px 10px;
        font-family: var(--ot-font-sans);
        font-size: 12px;
        font-weight: 600;
        color: var(--ot-danger);
        background: #ffffff;
        border: 1px solid #fca5a5;
        border-radius: 6px;
        cursor: pointer;
      }
      .retry-btn:hover { background: #fee2e2; }
      .retry-btn:focus-visible { outline: 2px solid var(--ot-danger); outline-offset: 1px; }

      .input-row {
        display: flex;
        gap: 8px;
        padding: 10px 12px;
        border-top: 1px solid var(--ot-border);
        background: var(--ot-surface);
        flex-shrink: 0;
      }
      .input-row[hidden] { display: none; }
      .input-row input {
        flex: 1;
        min-width: 0;
        padding: 8px 10px;
        border: 1px solid var(--ot-border-strong);
        border-radius: var(--ot-radius);
        font-family: var(--ot-font-sans);
        font-size: 14px;
        color: var(--ot-text);
        background: var(--ot-bg);
        transition: border-color 120ms ease;
      }
      .input-row input::placeholder { color: var(--ot-muted); }
      .input-row input:hover:not(:disabled) { border-color: #a1a1aa; }
      .input-row input:focus-visible {
        outline: 2px solid var(--ot-accent);
        outline-offset: 1px;
        border-color: var(--ot-accent);
      }
      .input-row input:disabled {
        background: var(--ot-surface-alt);
        color: var(--ot-muted);
        cursor: not-allowed;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        background: var(--ot-accent);
        color: #ffffff;
        border: 1px solid transparent;
        border-radius: var(--ot-radius);
        padding: 8px 13px;
        cursor: pointer;
        font-family: var(--ot-font-sans);
        font-size: 13px;
        font-weight: 600;
        line-height: 1.2;
        transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease, transform 80ms ease;
      }
      .btn:hover:not(:disabled) { background: var(--ot-accent-hover); }
      .btn:active:not(:disabled) { background: #134e4a; transform: scale(0.98); }
      .btn:focus-visible { outline: 2px solid var(--ot-accent); outline-offset: 2px; }
      .btn:disabled { opacity: 0.5; cursor: not-allowed; }

      .btn.secondary {
        background: var(--ot-bg);
        color: var(--ot-text);
        border: 1px solid var(--ot-border-strong);
      }
      .btn.secondary:hover:not(:disabled) { background: var(--ot-surface); border-color: #a1a1aa; }
      .btn.secondary:active:not(:disabled) { background: var(--ot-surface-alt); }

      .btn.danger {
        background: var(--ot-danger);
        color: #ffffff;
      }
      .btn.danger:hover:not(:disabled) { background: var(--ot-danger-hover); }
      .btn.danger:active:not(:disabled) { background: #7f1d1d; }
      .btn.danger:focus-visible { outline: 2px solid var(--ot-danger); outline-offset: 2px; }

      .export-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .export-row .btn {
        flex: 1;
        min-width: 120px;
        font-size: 12.5px;
        padding: 7px 10px;
      }

      .toggle-group {
        padding: 10px 12px;
        border: 1px solid var(--ot-border);
        border-radius: var(--ot-radius);
        background: var(--ot-surface);
        margin-top: 2px;
      }
      .toggle-label {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin: 0;
        font-size: 13px;
        font-weight: 600;
        color: var(--ot-text);
        cursor: pointer;
        line-height: 1.35;
      }
      .toggle-label input {
        margin-top: 2px;
        accent-color: var(--ot-accent);
      }
      .helper-text {
        margin: 3px 0 0 22px;
        font-size: 12px;
        color: var(--ot-muted);
      }

      .section-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin: 16px 0 6px;
      }
      .section-title {
        margin: 0;
        font-family: var(--ot-font-mono);
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--ot-muted);
      }
      .link-btn {
        background: transparent;
        border: none;
        padding: 2px 6px;
        font-family: var(--ot-font-sans);
        font-size: 12px;
        font-weight: 600;
        color: var(--ot-accent);
        border-radius: 4px;
        cursor: pointer;
      }
      .link-btn:hover:not(:disabled) { background: var(--ot-accent-soft); }
      .link-btn:focus-visible { outline: 2px solid var(--ot-accent); outline-offset: 1px; }
      .link-btn:disabled { color: var(--ot-muted); opacity: 0.5; cursor: not-allowed; }

      .action-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .action-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 7px 10px;
        border: 1px solid var(--ot-border);
        border-radius: 6px;
        background: var(--ot-surface);
        font-size: 12px;
      }
      .action-name {
        font-family: var(--ot-font-mono);
        color: var(--ot-text);
        font-weight: 500;
        word-break: break-word;
      }
      .action-effect {
        font-family: var(--ot-font-mono);
        font-size: 11px;
        font-weight: 500;
        color: var(--ot-muted);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      .effect-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .effect-dot.read { background: #71717a; }
      .effect-dot.write { background: var(--ot-danger); }

      .logs-container {
        max-height: 150px;
        overflow-y: auto;
        border: 1px solid var(--ot-border);
        border-radius: 6px;
        background: var(--ot-surface);
      }
      .empty-state {
        padding: 14px 12px;
        font-size: 12px;
        color: var(--ot-muted);
        text-align: center;
      }
      .log-item {
        font-family: var(--ot-font-mono);
        font-size: 12px;
        line-height: 1.45;
        padding: 7px 9px;
        border-bottom: 1px solid var(--ot-border);
        color: var(--ot-text-secondary);
        font-variant-numeric: tabular-nums;
        word-break: break-word;
        overflow-wrap: anywhere;
      }
      .log-item:last-child { border-bottom: none; }

      pre {
        background: var(--ot-surface);
        border: 1px solid var(--ot-border);
        padding: 9px 10px;
        border-radius: 6px;
        overflow-x: auto;
        overflow-y: auto;
        font-family: var(--ot-font-mono);
        font-size: 12px;
        line-height: 1.45;
        color: var(--ot-text-secondary);
        white-space: pre-wrap;
        word-break: break-word;
        overflow-wrap: anywhere;
        margin: 0;
      }
      .manifest-pre { max-height: 180px; }

      .field-label {
        display: block;
        margin-top: 12px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--ot-text);
      }
      .field-label:first-child { margin-top: 0; }
      .field {
        width: 100%;
        padding: 8px 10px;
        margin-top: 5px;
        border: 1px solid var(--ot-border-strong);
        border-radius: var(--ot-radius);
        font-family: var(--ot-font-mono);
        font-size: 12.5px;
        color: var(--ot-text);
        background: var(--ot-bg);
        transition: border-color 120ms ease;
      }
      .field::placeholder { color: var(--ot-muted); }
      .field:hover:not(:disabled) { border-color: #a1a1aa; }
      .field:focus-visible {
        outline: 2px solid var(--ot-accent);
        outline-offset: 1px;
        border-color: var(--ot-accent);
      }
      .field:disabled {
        background: var(--ot-surface-alt);
        color: var(--ot-muted);
        cursor: not-allowed;
      }
      .save-row {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 14px;
      }
      .feedback {
        font-size: 12px;
        font-weight: 500;
        color: var(--ot-success);
        margin-top: 6px;
        min-height: 16px;
      }
      .feedback:empty { display: none; }
      .feedback.error { color: var(--ot-danger); }
      .save-row .feedback { margin-top: 0; }
      .save-row .feedback:empty { display: none; }
      .field-helper {
        margin: 8px 0 0;
        font-size: 12px;
        color: var(--ot-muted);
      }

      .modal-backdrop {
        position: fixed;
        inset: 0;
        padding: 16px;
        background: rgba(20, 20, 19, 0.45);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transition: opacity 140ms ease-out;
      }
      .modal-backdrop.open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
      }
      .modal {
        background: var(--ot-bg);
        border: 1px solid var(--ot-border-strong);
        border-radius: 8px;
        width: min(380px, calc(100vw - 32px));
        max-height: calc(100dvh - 48px);
        overflow-y: auto;
        box-shadow: var(--ot-shadow-panel);
        color: var(--ot-text);
        transform: scale(0.97);
        transition: transform 140ms ease-out;
      }
      .modal-backdrop.open .modal { transform: scale(1); }
      .modal-head {
        display: block;
        padding: 14px 16px 12px;
        border-bottom: 1px solid var(--ot-border);
        border-left: 3px solid var(--ot-accent);
      }
      .modal-head.danger {
        border-left-color: var(--ot-danger);
      }
      .modal-title {
        margin: 0 0 3px;
        font-size: 14.5px;
        font-weight: 650;
        letter-spacing: -0.015em;
        color: var(--ot-text);
      }
      .modal-head.danger .modal-title {
        color: var(--ot-danger);
      }
      .modal-desc {
        font-size: 13px;
        line-height: 1.45;
        color: var(--ot-muted);
        margin: 0;
        word-break: break-word;
      }
      .modal-body {
        padding: 14px 18px;
      }
      .modal-payload-label {
        font-family: var(--ot-font-mono);
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--ot-muted);
        margin: 0 0 6px;
      }
      .consent-details { max-height: 200px; }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 12px 18px;
        border-top: 1px solid var(--ot-border);
        background: var(--ot-surface);
        flex-wrap: wrap;
      }

      @media (max-width: 640px) {
        .input-row input,
        .field {
          font-size: 16px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after {
          transition: none !important;
          animation: none !important;
        }
      }
    </style>

    <button class="fab" id="toggle-btn" type="button" aria-expanded="false" aria-controls="panel">
      <span class="fab-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 9V5a1 1 0 0 1 1-1h4"></path>
          <path d="M20 9V5a1 1 0 0 0-1-1h-4"></path>
          <path d="M4 15v4a1 1 0 0 0 1 1h4"></path>
          <path d="M20 15v4a1 1 0 0 1-1 1h-4"></path>
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"></circle>
        </svg>
      </span>
      <span>OneTag + AgentLens</span>
    </button>

    <div class="panel" id="panel" role="dialog" aria-labelledby="panel-title">
      <div class="header">
        <div class="header-title">
          <span class="header-icon" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 9V5a1 1 0 0 1 1-1h4"></path>
              <path d="M20 9V5a1 1 0 0 0-1-1h-4"></path>
              <path d="M4 15v4a1 1 0 0 0 1 1h4"></path>
              <path d="M20 15v4a1 1 0 0 1-1 1h-4"></path>
              <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"></circle>
            </svg>
          </span>
          <span id="panel-title">OneTag + AgentLens</span>
          <span class="header-meta" id="action-count">${actionCountLabel}</span>
        </div>
        <button class="close-btn" id="close-btn" type="button" aria-label="Close panel">&times;</button>
      </div>

      <div class="tabs" role="tablist" aria-label="AgentLens views">
        <button class="tab active" id="tab-btn-chat" type="button" role="tab" aria-selected="true" aria-controls="tab-chat" tabindex="0" data-tab="chat">Chat</button>
        <button class="tab" id="tab-btn-lens" type="button" role="tab" aria-selected="false" aria-controls="tab-lens" tabindex="-1" data-tab="lens">AgentLens</button>
        <button class="tab" id="tab-btn-settings" type="button" role="tab" aria-selected="false" aria-controls="tab-settings" tabindex="-1" data-tab="settings">Settings</button>
      </div>

      <div class="body" id="tab-chat" role="tabpanel" aria-labelledby="tab-btn-chat">
        <div class="messages" id="messages" aria-live="polite">
          <div class="msg bot">Ready. Ask me to search this page or run an action.</div>
        </div>
      </div>

      <div class="body" id="tab-lens" role="tabpanel" aria-labelledby="tab-btn-lens" hidden>
        <div class="export-row">
          <button class="btn secondary" id="dl-manifest" type="button" title="Download agent-manifest.json" aria-label="Export agent-manifest.json">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            Manifest JSON
          </button>
          <button class="btn secondary" id="dl-network" type="button" title="Download network.json" aria-label="Export network.json">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            Network JSON
          </button>
        </div>
        <div class="feedback" id="export-feedback" role="status" aria-live="polite"></div>

        <div class="toggle-group">
          <label class="toggle-label" for="sly-toggle">
            <input type="checkbox" id="sly-toggle" />
            <span>Share private context (sly_data) with peer sites</span>
          </label>
          <p class="helper-text">Off by default.</p>
        </div>

        <div class="section-head">
          <h4 class="section-title">Detected Actions</h4>
        </div>
        <ul class="action-list" id="action-list"></ul>

        <div class="section-head">
          <h4 class="section-title">Live Execution Log</h4>
          <button class="link-btn" id="clear-logs" type="button" disabled>Clear</button>
        </div>
        <div class="logs-container" id="lens-logs" aria-live="polite">
          <div class="empty-state" id="logs-empty">No events recorded yet.</div>
        </div>

        <div class="section-head">
          <h4 class="section-title">Generated Manifest</h4>
        </div>
        <pre class="manifest-pre" id="manifest-preview"></pre>
      </div>

      <div class="body" id="tab-settings" role="tabpanel" aria-labelledby="tab-btn-settings" hidden>
        <label class="field-label" for="llm-endpoint">LLM Endpoint (OpenAI-compatible / Otari)</label>
        <input class="field" id="llm-endpoint" value="https://api.openai.com/v1/chat/completions" />
        <label class="field-label" for="llm-model">Model</label>
        <input class="field" id="llm-model" value="gpt-4o-mini" />
        <label class="field-label" for="llm-key">API Key (BYOK, optional for demo)</label>
        <input class="field" id="llm-key" type="password" placeholder="sk-..." />
        <p class="field-helper">Optional. Leave blank to use the local demo runtime.</p>
        <div class="save-row">
          <button class="btn" id="save-settings" type="button">Save Settings</button>
          <span class="feedback" id="settings-feedback" role="status" aria-live="polite"></span>
        </div>
      </div>

      <form class="input-row" id="chat-input-row">
        <input id="chat-input" type="text" aria-label="Ask the site agent" placeholder="Ask the site agent..." />
        <button class="btn" id="send-btn" type="submit">Send</button>
      </form>
    </div>

    <div class="modal-backdrop" id="consent-modal" role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-desc">
      <div class="modal">
        <div class="modal-head" id="consent-head">
          <h3 class="modal-title" id="consent-title">Confirm Action</h3>
          <p class="modal-desc" id="consent-desc"></p>
        </div>
        <div class="modal-body">
          <p class="modal-payload-label">Payload Details</p>
          <pre class="consent-details" id="consent-details"></pre>
        </div>
        <div class="modal-actions">
          <button class="btn secondary" id="consent-deny" type="button">Deny</button>
          <button class="btn" id="consent-allow" type="button">Allow</button>
        </div>
      </div>
    </div>
  `;

  const toggleBtn = shadow.getElementById('toggle-btn');
  const closeBtn = shadow.getElementById('close-btn');
  const panel = shadow.getElementById('panel');

  const setPanelOpen = (isOpen) => {
    panel.classList.toggle('open', isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    if (!isOpen) {
      toggleBtn.focus();
    }
  };
  toggleBtn.onclick = () => setPanelOpen(!panel.classList.contains('open'));
  closeBtn.onclick = () => setPanelOpen(false);

  // Tabs with roving tabindex and ArrowLeft/ArrowRight/Home/End support
  const tabs = Array.from(shadow.querySelectorAll('.tab'));
  const tabBodies = {
    chat: shadow.getElementById('tab-chat'),
    lens: shadow.getElementById('tab-lens'),
    settings: shadow.getElementById('tab-settings'),
  };
  const inputRow = shadow.getElementById('chat-input-row');

  const activateTab = (tabBtn, moveFocus = false) => {
    const key = tabBtn.dataset.tab;
    tabs.forEach((t) => {
      const selected = t === tabBtn;
      t.classList.toggle('active', selected);
      t.setAttribute('aria-selected', String(selected));
      t.setAttribute('tabindex', selected ? '0' : '-1');
    });
    Object.entries(tabBodies).forEach(([k, el]) => {
      el.hidden = k !== key;
    });
    inputRow.hidden = key !== 'chat';
    if (moveFocus) tabBtn.focus();
  };

  tabs.forEach((t, idx) => {
    t.onclick = () => activateTab(t, false);
    t.onkeydown = (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        activateTab(tabs[nextIdx], true);
      }
    };
  });

  // Detected actions summary with read/write badges
  const actionListEl = shadow.getElementById('action-list');
  if (tools.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'empty-state';
    emptyLi.textContent = 'No actions detected on this page.';
    actionListEl.appendChild(emptyLi);
  } else {
    tools.forEach((tool) => {
      const effect = tool.effect === 'write' ? 'write' : 'read';
      const li = document.createElement('li');
      li.className = 'action-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'action-name';
      nameSpan.textContent = tool.name || 'unnamed_action';

      const effectSpan = document.createElement('span');
      effectSpan.className = 'action-effect';
      const dot = document.createElement('span');
      dot.className = `effect-dot ${effect}`;
      dot.setAttribute('aria-hidden', 'true');
      effectSpan.append(dot, document.createTextNode(effect));

      li.append(nameSpan, effectSpan);
      actionListEl.appendChild(li);
    });
  }

  // Manifest preview & export with feedback
  shadow.getElementById('manifest-preview').textContent = JSON.stringify(manifest, null, 2);
  const exportFeedback = shadow.getElementById('export-feedback');
  const setFeedback = (el, text, isError = false) => {
    el.textContent = text;
    el.classList.toggle('error', isError);
  };

  const handleExport = (filename, data) => {
    try {
      onDownload(filename, data);
      setFeedback(exportFeedback, `Exported ${filename}.`, false);
    } catch (err) {
      setFeedback(exportFeedback, `Failed to export ${filename}: ${err?.message || 'unknown error'}`, true);
    }
  };

  shadow.getElementById('dl-manifest').onclick = () => handleExport('agent-manifest.json', manifest);
  shadow.getElementById('dl-network').onclick = () => handleExport('network.json', network);
  shadow.getElementById('sly-toggle').onchange = (e) => runtime.setSlyDataPolicy(e.target.checked);

  // Settings with saved confirmation
  const settingsFeedback = shadow.getElementById('settings-feedback');
  shadow.getElementById('save-settings').onclick = () => {
    try {
      runtime.setLlmConfig({
        endpoint: shadow.getElementById('llm-endpoint').value.trim(),
        model: shadow.getElementById('llm-model').value.trim(),
        apiKey: shadow.getElementById('llm-key').value,
      });
      setFeedback(settingsFeedback, 'Settings saved.', false);
    } catch (err) {
      setFeedback(settingsFeedback, `Could not save: ${err?.message || 'error'}`, true);
    }
  };

  // Chat with pending state, duplicate-submit guard, and retryable error handling
  const messagesEl = shadow.getElementById('messages');
  const chatInput = shadow.getElementById('chat-input');
  const sendBtn = shadow.getElementById('send-btn');
  let isSending = false;

  const addMsg = (text, variant) => {
    const div = document.createElement('div');
    div.className = `msg ${variant}`;
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  };

  const addErrorWithRetry = (errorText, retryText) => {
    const div = document.createElement('div');
    div.className = 'msg error';
    const msgP = document.createElement('div');
    msgP.textContent = errorText;
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'retry-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.onclick = () => {
      div.remove();
      sendMessage(retryText, true);
    };
    div.append(msgP, retryBtn);
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const setChatBusy = (busy) => {
    isSending = busy;
    chatInput.disabled = busy;
    sendBtn.disabled = busy;
  };

  const sendMessage = async (overrideText, isRetry = false) => {
    if (isSending) return;
    const text = (overrideText ?? chatInput.value).trim();
    if (!text) return;

    if (!isRetry) {
      chatInput.value = '';
      addMsg(text, 'user');
    }

    setChatBusy(true);
    const pendingEl = addMsg('Thinking...', 'pending');

    try {
      const res = await runtime.chat(text);
      pendingEl.remove();
      addMsg(res?.reply ?? 'Done.', 'bot');
    } catch (err) {
      pendingEl.remove();
      addErrorWithRetry(`Request failed: ${err?.message || 'Unable to reach agent runtime.'}`, text);
    } finally {
      setChatBusy(false);
      if (panel.classList.contains('open') && !inputRow.hidden) {
        chatInput.focus();
      }
    }
  };

  inputRow.onsubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  // Consent Guard modal with focus trap, Escape handling, and focus restoration
  const modal = shadow.getElementById('consent-modal');
  const consentHeadEl = shadow.getElementById('consent-head');
  const consentTitleEl = shadow.getElementById('consent-title');
  const consentDescEl = shadow.getElementById('consent-desc');
  const consentDetailsEl = shadow.getElementById('consent-details');
  const denyBtn = shadow.getElementById('consent-deny');
  const allowBtn = shadow.getElementById('consent-allow');

  let activeModalCleanup = null;

  const requestConsent = ({ title, description, details, effect }) =>
    new Promise((resolve) => {
      if (activeModalCleanup) {
        activeModalCleanup(false);
      }

      const previousFocus =
        (shadow.activeElement instanceof HTMLElement && shadow.activeElement) ||
        (document.activeElement instanceof HTMLElement && document.activeElement) ||
        null;

      const isDestructiveWrite =
        effect === 'write' || /write/i.test(title || '');

      consentTitleEl.textContent = title || 'Confirm Action';
      consentDescEl.textContent = description || '';
      consentDetailsEl.textContent = JSON.stringify(details ?? {}, null, 2);
      allowBtn.classList.toggle('danger', isDestructiveWrite);
      consentHeadEl.classList.toggle('danger', isDestructiveWrite);

      modal.classList.add('open');

      // Focus Deny by default for destructive write actions, Allow otherwise
      (isDestructiveWrite ? denyBtn : allowBtn).focus();

      const focusable = [denyBtn, allowBtn];
      let closed = false;

      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(false);
        } else if (e.key === 'Tab') {
          const current = shadow.activeElement;
          const idx = focusable.indexOf(current);
          if (e.shiftKey) {
            e.preventDefault();
            focusable[idx <= 0 ? focusable.length - 1 : idx - 1].focus();
          } else {
            e.preventDefault();
            focusable[idx === focusable.length - 1 ? 0 : idx + 1].focus();
          }
        }
      };

      const cleanup = (val) => {
        if (closed) return;
        closed = true;
        if (activeModalCleanup === cleanup) {
          activeModalCleanup = null;
        }
        modal.classList.remove('open');
        document.removeEventListener('keydown', onKeyDown);
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
        resolve(val);
      };

      activeModalCleanup = cleanup;
      allowBtn.onclick = () => cleanup(true);
      denyBtn.onclick = () => cleanup(false);
      document.addEventListener('keydown', onKeyDown);
    });

  // Live AgentLens log appender with empty state & clear control
  const logsEl = shadow.getElementById('lens-logs');
  const logsEmptyEl = shadow.getElementById('logs-empty');
  const clearLogsBtn = shadow.getElementById('clear-logs');

  const appendLog = (evt) => {
    logsEmptyEl.hidden = true;
    clearLogsBtn.disabled = false;
    const row = document.createElement('div');
    row.className = 'log-item';
    const time = typeof evt?.timestamp === 'string' ? evt.timestamp.slice(11, 19) : '--:--:--';
    row.textContent = `[${time}] ${evt?.type ?? 'event'}: ${JSON.stringify(evt?.payload ?? {})}`;
    logsEl.prepend(row);
  };

  clearLogsBtn.onclick = () => {
    logsEl.querySelectorAll('.log-item').forEach((el) => el.remove());
    logsEmptyEl.hidden = false;
    clearLogsBtn.disabled = true;
  };

  return { requestConsent, appendLog };
}
