import { scanPage } from './scanner.js';

export function registerGeneratedActions(registry, definitions, document = globalThis.document) {
  for (const definition of definitions) {
    const {target, ...metadata} = definition;
    registry.register({...metadata, execute: async (args = {}) => {
      if (definition.name === 'read_page') {
        const {title,url,headings,content,links} = scanPage(document);
        return {title,url,headings,content,links};
      }
      const form = document.querySelector(target.selector);
      if (!form || form.localName !== 'form') throw new Error('Form changed. Rescan the page.');
      const current = scanPage(document).forms.find(item => item.selector === target.selector);
      if (!current?.supported || JSON.stringify(current.fields) !== JSON.stringify(target.fields)) throw new Error('Form fields changed. Rescan the page.');
      if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Expected an input object.');
      if (Object.keys(args).some(key => !Object.hasOwn(definition.inputSchema.properties,key))) throw new Error('Unknown input field.');
      const updates = target.fields.map(field => {
        const element = document.querySelector(field.selector);
        const value = args[field.name];
        if (field.required && (value === undefined || value === '' || (field.type === 'checkbox' && value !== true))) throw new Error(`Required field: ${field.name}`);
        if (value !== undefined && typeof value !== (field.type === 'checkbox' ? 'boolean' : 'string')) throw new Error(`Invalid type: ${field.name}`);
        if (value !== undefined && field.options && !field.options.includes(value)) throw new Error(`Invalid option: ${field.name}`);
        if (value !== undefined && field.type !== 'checkbox') {
          const clone = element.cloneNode(true);
          clone.value = value;
          if (!clone.checkValidity()) throw new Error(`Invalid value: ${field.name}`);
        }
        return {element,field,value};
      });
      // The runtime owns approval before invoking this irreversible action.
      for (const {element,field,value} of updates) {
        if (value === undefined) continue;
        if (field.type === 'checkbox') element.checked = value;
        else element.value = value;
        element.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}));
        element.dispatchEvent(new document.defaultView.Event('change',{bubbles:true}));
      }
      if (!form.checkValidity()) throw new Error('Form validation failed. Check the page.');
      const submitter = [...form.elements].find(element => element.type === 'submit');
      document.defaultView.HTMLFormElement.prototype.requestSubmit.call(form,submitter);
      return {status:'submission_requested',message:'Check the website confirmation. Completion has not been verified.'};
    }});
  }
}
