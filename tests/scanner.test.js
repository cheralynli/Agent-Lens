import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {scanPage,actionDefinitions} from '../src/scanner.js';
import {generateConfig} from '../src/generator.js';
import {registerGeneratedActions} from '../src/actions.js';
const setup = () => new JSDOM('<title>Books</title><h1>Books</h1><form><label>Name<input name="name" required></label><select name="book"><option value="dune">Dune</option></select><button>Reserve</button></form>',{url:'https://example.org/'}).window.document;
test('scan excludes values and exporter UI, generates reference tool wiring',()=>{
 const document=setup(); document.querySelector('input').value='Private';
 const scan=scanPage(document);
 assert.ok(!JSON.stringify(scan).includes('Private'));
 assert.equal(scan.forms[0].supported,true);
 const actions=actionDefinitions(scan,['submit_form_1']);
 const files=generateConfig(scan,actions);
 const manifest=JSON.parse(files['agent-manifest.json']);
 const network=JSON.parse(files['onetag_site.network.json']);
 assert.deepEqual(manifest.actions.agentTools,['read_page','submit_form_1']);
 assert.deepEqual(network.tools[0].tools,['website_read_page','website_submit_form_1']);
 assert.equal(actionDefinitions(scan).length,1);
});
test('adapter validates before mutations and submits through page handler',async()=>{
 const document=setup();const definitions=actionDefinitions(scanPage(document),['submit_form_1']);
 const registry=[];registerGeneratedActions({register:action=>registry.push(action)},definitions,document);
 let submitted=0;document.querySelector('form').addEventListener('submit',event=>{event.preventDefault();submitted++;});
 await assert.rejects(registry[1].execute({name:'Sam',book:'invalid'}));
 assert.equal(document.querySelector('input').value,'');assert.equal(submitted,0);
 const result=await registry[1].execute({name:'Sam',book:'dune'});
 assert.equal(submitted,1);assert.equal(result.status,'submission_requested');
 document.querySelector('input').required=false;
 await assert.rejects(registry[1].execute({name:'Sam'}),/changed/);
});
test('unsupported fields are flagged and cannot be selected',()=>{
 const document=setup();document.querySelector('input').type='password';
 const scan=scanPage(document);assert.equal(scan.forms[0].supported,false);
 assert.equal(actionDefinitions(scan,['submit_form_1']).length,1);
});
