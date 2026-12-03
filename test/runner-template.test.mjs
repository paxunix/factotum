import assert from 'node:assert/strict';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

import { buildUserScriptSources } from '../src/sw/runner_template.js';

function buildSources({
  debug = false,
  code = 'async function main(argv, ctx) { ctx.out.info(argv.tokens); return 7; }'
} = {}) {
  return buildUserScriptSources({
    invocation: {
      invocationId: 'inv-1',
      argv: {
        tokens: debug ? ['--debug'] : [],
        positionals: [],
        options: debug ? { debug: true } : {}
      },
      nonce: 'nonce-1',
      command: {
        name: 'demo',
        id: 'fixture.runner',
        code
      }
    },
    controlType: 'fcmd_control',
    startupErrorMessage: 'The command script did not start.',
    requires: [
      {
        url: 'chrome-extension://ext/requires/demo.js',
        kind: 'module',
        world: 'user_script'
      }
    ],
    markerIds: {
      completion: 'completion-marker',
      cancel: 'cancel-marker',
      output: 'output-marker'
    },
    rpcUnsupported: {
      denylistedNamespaces: ['debugger', 'management'],
      eventMethods: ['addListener'],
      denylistedMethods: ['connect']
    }
  });
}

test('builds parseable runner code with user source before runtime wrapper', () => {
  const [, { code }] = buildSources();

  assert.doesNotThrow(() => new Function(code));
  assert.ok(code.indexOf('BEGIN USER COMMAND SOURCE') < code.indexOf('async function main(argv, ctx)'));
  assert.ok(code.indexOf('async function main(argv, ctx)') < code.indexOf('END USER COMMAND SOURCE'));
  assert.ok(code.indexOf('END USER COMMAND SOURCE') < code.indexOf('const __factotumMeta'));
});

test('embeds debug stop, metadata, RPC control type, and sourceURL', () => {
  const [, { code }] = buildSources({ debug: true });

  assert.match(code, /if \(true\) \{/);
  assert.match(code, /Factotum built-in --debug stop/);
  assert.match(code, /debugger;/);
  assert.match(code, /type: 'fcmd_control'/);
  assert.match(code, /# sourceURL=demo@fixture\.runner/);
  assert.match(code, /"completionMarkerId":"completion-marker"/);
  assert.match(code, /"cancelMarkerId":"cancel-marker"/);
  assert.match(code, /"outputMarkerId":"output-marker"/);
  assert.match(code, /"url":"chrome-extension:\/\/ext\/requires\/demo\.js"/);
  assert.match(code, /"denylistedNamespaces":\["debugger","management"\]/);
});

test('reports a parse error with the command source location and removes the startup listener', () => {
  const badLine = '  console.log(7;';
  const [watch, runner, finish] = buildSources({
    code: `async function main() {\r\n${badLine}\n}`
  });
  let onError;
  const window = {
    addEventListener(type, listener) {
      assert.equal(type, 'error');
      onError = listener;
    },
    removeEventListener(type, listener) {
      assert.equal(type, 'error');
      assert.equal(listener, onError);
      onError = undefined;
    }
  };
  const context = createContext({ window });
  runInContext(watch.code, context);
  assert.throws(() => runInContext(runner.code, context), { name: 'SyntaxError' });

  // Chrome dispatches an ErrorEvent when it cannot parse an injected script.
  onError({
    error: new SyntaxError('missing ) after argument list'),
    lineno: runner.code.split('\n').indexOf(badLine) + 1,
    colno: badLine.indexOf('7') + 1
  });

  const error = runInContext(finish.code, context);
  assert.equal(error.name, 'SyntaxError');
  assert.equal(error.message, 'missing ) after argument list');
  assert.equal(error.details.source, 'demo@fixture.runner');
  assert.equal(error.details.line, 2);
  assert.equal(error.details.column, 15);
  assert.equal(runInContext(finish.code, context), undefined);
  assert.equal(onError, undefined);
});

test('labels a location outside the command as a generated script location', () => {
  const [watch, runner, finish] = buildSources({ code: '/*' });
  const window = new EventTarget();
  const context = createContext({ window });
  runInContext(watch.code, context);
  const generatedLine = runner.code.split('\n').length;
  window.dispatchEvent(Object.assign(new Event('error'), {
    error: new SyntaxError('Unexpected end of input'),
    lineno: generatedLine,
    colno: 1
  }));
  const { details } = runInContext(finish.code, context);
  assert.equal(details.generatedLine, generatedLine);
  assert.equal(details.generatedColumn, 1);
  assert.equal(details.line, undefined);
  assert.equal(details.column, undefined);
});
