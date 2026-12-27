# OneTag + AgentLens

Browser scanner, configuration generator and Site Action adapters.

## Run

```sh
npm install
npm test
npm run dev
```

Open http://localhost:8000/demo/ and use the OneTag developer panel. Select supported forms, then download the manifest, network JSON and generated Site Actions module.

Embed the developer exporter on a site with:

```html
<script type="module" src="./src/onetag.js"></script>
```

Copy `src/` to that site's root. Put the three downloaded files at the same root. The exported module imports `./src/actions.js`. Files are generated locally and must be hosted by the owner. The exporter should be mounted only during developer setup.

## Runtime integration

`scanPage(document)` returns page facts, links, buttons and form metadata. It does not export input values. `actionDefinitions(scan, selectedFormNames)` returns a read action plus explicitly selected supported form actions. `generateConfig(scan, actions)` returns a filename-to-content object.

The generated `site-actions.js` exports `registerActions(registry)`, following Cognizant's reference interface. The runtime calls this export and supplies its registry. Tool names are `website_<action name>`. Form actions use the reference `irreversible` effect so the reference runtime requests confirmation. AgentLens must enforce its own consent flow for every write and cross-site call before execution. Direct invocation of an adapter is a low-level operation and does not show consent UI.

Configuration shape was checked against Cognizant's `examples/marrow_point_pizza_agentified` on implementation. This module does not include the browser runtime, bridge page, peer configuration, CORS hosting or LLM calls. Validate those integrations against the chosen reference version. The manifest deliberately omits a bridge URL until that page exists.

## Supported scope

Ordinary labelled HTML inputs, single selects, textareas and checkboxes are supported. Password/file fields, radio groups, repeated names, multiple submit controls and multi-selects require custom adapters and are reported as unsupported. Buttons and links are inventoried, but arbitrary clicks are not inferred as actions. Product data is returned as page text, without guessing product schemas. Use `data-onetag-ignore` on private page sections. Read results include selected page text, so owners must review the scan before publishing.

Selectors and field metadata are checked again at execution. Rescan and export after changing page structure. Custom framework controls and shadow DOM need explicit integration. Submission adapters trigger the real form handler and return `submission_requested`; the runtime must inspect a site-specific receipt to confirm completion and must not automatically retry an uncertain submission. The demo records an in-page message only.

The developer panel uses a shadow root to keep styles separate. It does not persist selections across rescans.

## Reference

https://github.com/cognizant-ai-labs/agentic-web