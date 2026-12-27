/* Small, allow-listed Arduino-like interpreter. Sketch source is parsed into a restricted syntax tree. */
(function (root) {
  'use strict';

  const TYPES = new Set(['void', 'int', 'unsigned', 'long', 'float', 'double', 'byte', 'bool', 'boolean', 'char']);
  const PRECEDENCE = {
    '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1,
    '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6,
    '==': 7, '!=': 7, '<': 8, '<=': 8, '>': 8, '>=': 8,
    '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11
  };
  const STOP = Object.freeze({ stopped: true });
  const LIMITS = Object.freeze({ stringLength: 4096, arrayLength: 256, totalDataUnits: 8192, parserDepth: 100 });

  function tokenize(source) {
    if (source.length > 20000) throw new Error('Der Sketch ist zu lang (maximal 20.000 Zeichen).');
    const tokens = [];
    let i = 0;
    const push = (type, value) => {
      if (tokens.length >= 12000) throw new Error('Der Sketch enthält zu viele Sprachelemente.');
      tokens.push({ type, value });
    };
    while (i < source.length) {
      const c = source[i];
      if (/\s/.test(c)) { i++; continue; }
      if (source.startsWith('//', i)) { i = source.indexOf('\n', i); if (i < 0) break; continue; }
      if (source.startsWith('/*', i)) {
        const end = source.indexOf('*/', i + 2);
        if (end < 0) throw new Error('Nicht abgeschlossener Kommentar.');
        i = end + 2; continue;
      }
      if (c === '"' || c === "'") {
        const quote = c; let value = ''; i++;
        while (i < source.length && source[i] !== quote) {
          if (source[i] === '\\' && i + 1 < source.length) { i++; const escaped = source[i++]; value += escaped === 'n' ? '\n' : escaped === 't' ? '\t' : escaped; }
          else value += source[i++];
        }
        if (source[i] !== quote) throw new Error('Nicht abgeschlossene Zeichenkette.');
        if (value.length > LIMITS.stringLength) throw new Error('Eine Zeichenkette ist zu lang (maximal 4.096 Zeichen).');
        i++; push('string', value); continue;
      }
      const number = source.slice(i).match(/^(?:0[xX][0-9a-fA-F]+|0[bB][01]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)/);
      if (number) { push('number', Number(number[0])); i += number[0].length; continue; }
      const word = source.slice(i).match(/^[A-Za-z_]\w*/);
      if (word) { push('word', word[0]); i += word[0].length; continue; }
      const op = ['++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>'].find(x => source.startsWith(x, i));
      if (op) { push('symbol', op); i += op.length; continue; }
      if ('{}[]();,.? :+-*/%<>=!~&|^'.includes(c)) { push('symbol', c); i++; continue; }
      throw new Error('Nicht unterstütztes Zeichen im Sketch: ' + c);
    }
    push('eof', '(Ende)');
    return tokens;
  }

  function preprocess(source) {
    source = source.replace(/\bB([01]{8})\b/g, '0b$1');
    return source.split(/\r?\n/).map(line => {
      const define = line.match(/^\s*#define\s+([A-Za-z_]\w*)\s+(.+?)\s*$/);
      if (define) return 'const int ' + define[1] + ' = ' + define[2] + ';';
      if (/^\s*#/.test(line)) throw new Error('Diese Präprozessor-Anweisung wird nicht unterstützt.');
      return line;
    }).join('\n');
  }

  function parse(source) {
    const tokens = tokenize(preprocess(source));
    let pos = 0;
    const peek = (value) => tokens[pos].value === value;
    const take = () => tokens[pos++];
    const expect = value => { if (!peek(value)) throw new Error('Erwartet wurde "' + value + '", gefunden wurde "' + tokens[pos].value + '".'); return take(); };
    const isType = () => TYPES.has(tokens[pos].value) || (peek('const'));
    const parseType = () => {
      let isConst = false;
      if (peek('const')) { take(); isConst = true; }
      if (peek('unsigned')) take();
      if (!TYPES.has(tokens[pos].value)) throw new Error('Unbekannter Datentyp: ' + tokens[pos].value);
      const type = take().value;
      return { type, isConst };
    };
    const parseVariable = (typeInfo, name) => {
      let isArray = false;
      if (peek('[')) { take(); isArray = true; if (!peek(']')) expression(); expect(']'); }
      let init = null;
      if (peek('=')) {
        take();
        if (isArray && peek('{')) {
          take(); const values = [];
          if (!peek('}')) { do { values.push(expression()); if (!peek(',')) break; take(); } while (!peek('}')); }
          expect('}'); init = { kind: 'array', values };
        } else init = expression();
      } else if (isArray && peek('{')) {
        take(); const values = [];
        if (!peek('}')) { do { values.push(expression()); if (!peek(',')) break; take(); } while (!peek('}')); }
        expect('}'); init = { kind: 'array', values };
      }
      return { kind: 'declare', name, init, isConst: typeInfo.isConst };
    };
    const primary = () => {
      if (peek('(')) { take(); const node = expression(); expect(')'); return node; }
      if (peek('{')) {
        take(); const values = [];
        if (!peek('}')) { do { values.push(expression()); if (!peek(',')) break; take(); } while (!peek('}')); }
        expect('}'); return { kind: 'array', values };
      }
      const t = take();
      if (t.type === 'number' || t.type === 'string') return { kind: 'literal', value: t.value };
      if (t.type === 'word') {
        if (t.value === 'true') return { kind: 'literal', value: 1 };
        if (t.value === 'false') return { kind: 'literal', value: 0 };
        return { kind: 'identifier', name: t.value };
      }
      throw new Error('Unerwarteter Ausdruck: ' + t.value);
    };
    let prefixDepth = 0;
    const prefix = () => {
      if (++prefixDepth > LIMITS.parserDepth) { prefixDepth--; throw new Error('Der Sketch ist syntaktisch zu tief verschachtelt.'); }
      try {
        if (['!', '~', '+', '-', '++', '--'].includes(tokens[pos].value)) return { kind: 'unary', op: take().value, value: prefix() };
        let node = primary();
        while (true) {
          if (peek('[')) { take(); const index = expression(); expect(']'); node = { kind: 'index', object: node, index }; continue; }
          if (peek('(')) {
            take(); const args = [];
            if (!peek(')')) { do { args.push(expression()); if (!peek(',')) break; take(); } while (!peek(')')); }
            expect(')'); node = { kind: 'call', callee: node, args }; continue;
          }
          if (peek('.')) { take(); const member = take(); if (member.type !== 'word') throw new Error('Ungültiger Methodenname.'); node = { kind: 'member', object: node, name: member.value }; continue; }
          if (peek('++') || peek('--')) { node = { kind: 'postfix', op: take().value, target: node }; continue; }
          break;
        }
        return node;
      } finally { prefixDepth--; }
    };
    let expressionDepth = 0;
    const expression = (min = 1) => {
      if (++expressionDepth > 100) { expressionDepth--; throw new Error('Der Sketch ist syntaktisch zu tief verschachtelt.'); }
      try {
        let left = prefix();
        while (PRECEDENCE[tokens[pos].value] >= min) {
          const op = take().value, prec = PRECEDENCE[op];
          const right = expression(prec + (prec === 1 ? 0 : 1));
          left = { kind: prec === 1 ? 'assign' : 'binary', op, left, right };
        }
        if (min === 1 && peek('?')) {
          take(); const yes = expression(); expect(':'); const no = expression();
          left = { kind: 'conditional', test: left, yes, no };
        }
        return left;
      } finally { expressionDepth--; }
    };
    let statementDepth = 0;
    const statement = () => {
      if (++statementDepth > LIMITS.parserDepth) { statementDepth--; throw new Error('Der Sketch ist syntaktisch zu tief verschachtelt.'); }
      try {
        if (peek(';')) { take(); return { kind: 'empty' }; }
        if (peek('{')) { take(); const body = []; while (!peek('}') && tokens[pos].type !== 'eof') body.push(statement()); expect('}'); return { kind: 'block', body }; }
        if (peek('if')) { take(); expect('('); const test = expression(); expect(')'); const yes = statement(); const no = peek('else') ? (take(), statement()) : null; return { kind: 'if', test, yes, no }; }
        if (peek('for')) {
          take(); expect('('); let init = null;
          if (!peek(';')) init = isType() ? declaration(false) : { kind: 'expression', value: expression() };
          expect(';'); const test = peek(';') ? null : expression(); expect(';'); const update = peek(')') ? null : expression(); expect(')');
          return { kind: 'for', init, test, update, body: statement() };
        }
        if (peek('while')) { take(); expect('('); const test = expression(); expect(')'); return { kind: 'while', test, body: statement() }; }
        if (peek('return')) { take(); const value = peek(';') ? null : expression(); expect(';'); return { kind: 'return', value }; }
        if (peek('break')) { take(); expect(';'); return { kind: 'break' }; }
        if (peek('continue')) { take(); expect(';'); return { kind: 'continue' }; }
        if (isType()) return declaration(true);
        const value = expression(); expect(';'); return { kind: 'expression', value };
      } finally { statementDepth--; }
    };
    const declaration = (withSemicolon = true) => {
      const typeInfo = parseType(), name = take();
      if (name.type !== 'word') throw new Error('Variablenname fehlt.');
      const vars = [parseVariable(typeInfo, name.value)];
      while (peek(',')) { take(); const next = take(); if (next.type !== 'word') throw new Error('Variablenname fehlt.'); vars.push(parseVariable(typeInfo, next.value)); }
      if (withSemicolon) expect(';');
      return vars.length === 1 ? vars[0] : { kind: 'declarations', vars };
    };

    const program = { globals: [], functions: Object.create(null) };
    while (tokens[pos].type !== 'eof') {
      if (!isType()) throw new Error('Auf oberster Ebene wird eine Funktions- oder Variablendeklaration erwartet.');
      const typeInfo = parseType(), name = take();
      if (name.type !== 'word') throw new Error('Name fehlt.');
      if (peek('(')) {
        take(); const params = [];
        if (!peek(')')) {
          do {
            const pType = parseType(), pName = take();
            if (pName.type !== 'word') throw new Error('Parametername fehlt.');
            params.push(pName.value);
            if (!peek(',')) break; take();
          } while (!peek(')'));
        }
        expect(')');
        if (program.functions[name.value]) throw new Error('Funktion doppelt definiert: ' + name.value);
        program.functions[name.value] = { params, body: statement() };
      } else {
        const first = parseVariable(typeInfo, name.value);
        program.globals.push(first);
        while (peek(',')) { take(); const next = take(); if (next.type !== 'word') throw new Error('Variablenname fehlt.'); program.globals.push(parseVariable(typeInfo, next.value)); }
        expect(';');
      }
    }
    return program;
  }

  function createEnvironment(parent) { return { values: Object.create(null), constants: new Set(), parent }; }
  function findEnvironment(env, name) { for (let current = env; current; current = current.parent) if (Object.prototype.hasOwnProperty.call(current.values, name)) return current; return null; }

  async function run(source, api, token) {
    const program = parse(source);
    const global = createEnvironment(null);
    let dataUnits = 0;
    const reserveData = units => {
      dataUnits += units;
      if (dataUnits > LIMITS.totalDataUnits) throw new Error('Der Sketch benötigt zu viele Daten. Bitte Zeichenketten, Arrays oder Variablen reduzieren.');
    };
    const validateValue = value => {
      if (typeof value === 'string' && value.length > LIMITS.stringLength) throw new Error('Eine Zeichenkette ist zu lang (maximal 4.096 Zeichen).');
      if (Array.isArray(value) && value.length > LIMITS.arrayLength) throw new Error('Ein Array ist zu groß (maximal 256 Einträge).');
      return value;
    };
    const safeDelay = ms => new Promise(resolve => {
      let done = false;
      const finish = () => { if (!done) { done = true; clearTimeout(timer); resolve(); } };
      const timer = setTimeout(finish, Math.max(0, Math.min(60000, Number(ms) || 0)));
      const checkStop = () => { if (token.stop) finish(); else if (!done) setTimeout(checkStop, 20); };
      checkStop();
    });
    const builtins = Object.assign(Object.create(null), api, {
      delay: safeDelay,
      constrain: (x, a, b) => Math.min(b, Math.max(a, x)),
      map: (x, a, b, c, d) => (x - a) * (d - c) / (b - a) + c,
      abs: Math.abs, min: Math.min, max: Math.max,
      random: (a, b) => b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a)),
      bitRead: (value, bit) => (value >> bit) & 1
    });
    let steps = 0, depth = 0;
    const tick = () => {
      if (token.stop) throw STOP;
      if (++steps > 100000) throw new Error('Zu viele Rechenschritte ohne ausreichende Verzögerung. Bitte eine delay()-Anweisung ergänzen.');
    };
    const get = (env, name) => {
      const found = findEnvironment(env, name);
      if (found) return found.values[name];
      if (Object.prototype.hasOwnProperty.call(builtins, name)) return builtins[name];
      throw new Error('Unbekannter Name: ' + name);
    };
    const set = (env, name, value) => {
      const found = findEnvironment(env, name);
      if (!found) throw new Error('Nicht deklarierte Variable: ' + name);
      if (found.constants.has(name)) throw new Error('Konstante darf nicht geändert werden: ' + name);
      found.values[name] = validateValue(value); return value;
    };
    const evaluate = async (node, env) => {
      tick();
      switch (node.kind) {
        case 'literal': return node.value;
        case 'identifier': return get(env, node.name);
        case 'array': {
          if (node.values.length > LIMITS.arrayLength) throw new Error('Ein Array ist zu groß (maximal 256 Einträge).');
          const values = [];
          for (const item of node.values) values.push(await evaluate(item, env));
          reserveData(values.length);
          return values;
        }
        case 'index': {
          const object = await evaluate(node.object, env), index = await evaluate(node.index, env);
          if (!Array.isArray(object) || !Number.isInteger(index) || index < 0 || index >= object.length) throw new Error('Ungültiger Array-Zugriff.');
          return object[index];
        }
        case 'member': throw new Error('Objektzugriffe sind nicht erlaubt; nur Serial.print()/println()/begin() werden unterstützt.');
        case 'unary': {
          const value = await evaluate(node.value, env);
          if (node.op === '!') return value ? 0 : 1;
          if (node.op === '~') return ~value;
          if (node.op === '+') return +value;
          if (node.op === '-') return -value;
          if (node.op === '++' || node.op === '--') return update(node.value, node.op, env, false);
          break;
        }
        case 'postfix': return update(node.target, node.op, env, true);
        case 'assign': {
          const right = await evaluate(node.right, env);
          if (node.left.kind === 'identifier') {
            const old = node.op === '=' ? undefined : get(env, node.left.name);
            const value = node.op === '=' ? right : applyBinary(node.op[0], old, right);
            return set(env, node.left.name, value);
          }
          if (node.left.kind === 'index') {
            const object = await evaluate(node.left.object, env), index = await evaluate(node.left.index, env);
            if (!Array.isArray(object) || !Number.isInteger(index) || index < 0 || index >= object.length) throw new Error('Ungültiger Array-Zugriff.');
            object[index] = validateValue(node.op === '=' ? right : applyBinary(node.op[0], object[index], right)); return object[index];
          }
          throw new Error('Dieses Ziel kann nicht beschrieben werden.');
        }
        case 'conditional': return await evaluate(node.test, env) ? evaluate(node.yes, env) : evaluate(node.no, env);
        case 'binary': {
          const left = await evaluate(node.left, env);
          if (node.op === '&&') return left ? (await evaluate(node.right, env) ? 1 : 0) : 0;
          if (node.op === '||') return left ? 1 : (await evaluate(node.right, env) ? 1 : 0);
          return validateValue(applyBinary(node.op, left, await evaluate(node.right, env)));
        }
        case 'call': {
          const args = [];
          for (const arg of node.args) args.push(await evaluate(arg, env));
          if (node.callee.kind === 'member' && node.callee.object.kind === 'identifier' && node.callee.object.name === 'Serial') {
            if (!['begin', 'print', 'println'].includes(node.callee.name)) throw new Error('Serial.' + node.callee.name + '() wird nicht unterstützt.');
            const method = api.Serial && api.Serial[node.callee.name];
            if (typeof method !== 'function') throw new Error('Serial.' + node.callee.name + '() ist nicht verfügbar.');
            args.forEach(validateValue);
            return method(...args);
          }
          if (node.callee.kind !== 'identifier') throw new Error('Nur freigegebene Arduino-Funktionen und eigene Sketch-Funktionen dürfen aufgerufen werden.');
          const name = node.callee.name;
          if (Object.prototype.hasOwnProperty.call(program.functions, name)) return callUserFunction(name, args);
          const fn = builtins[name];
          if (typeof fn !== 'function') throw new Error('Nicht freigegebener Funktionsaufruf: ' + name);
          args.forEach(validateValue);
          return validateValue(fn(...args));
        }
      }
      throw new Error('Nicht unterstützter Ausdruck.');
    };
    const applyBinary = (op, a, b) => {
      switch (op) {
        case '+': {
          const value = a + b;
          if (typeof value === 'string') {
            if (value.length > LIMITS.stringLength) throw new Error('Eine Zeichenkette ist zu lang (maximal 4.096 Zeichen).');
            reserveData(value.length);
          }
          return value;
        }
        case '-': return a - b; case '*': return a * b;
        case '/': return a / b; case '%': return a % b;
        case '<': return a < b ? 1 : 0; case '<=': return a <= b ? 1 : 0;
        case '>': return a > b ? 1 : 0; case '>=': return a >= b ? 1 : 0;
        case '==': return a == b ? 1 : 0; case '!=': return a != b ? 1 : 0;
        case '&': return a & b; case '|': return a | b; case '^': return a ^ b;
        case '<<': return a << b; case '>>': return a >> b;
        default: throw new Error('Operator nicht unterstützt: ' + op);
      }
    };
    const update = async (target, op, env, postfix) => {
      if (target.kind !== 'identifier') throw new Error('++/-- ist hier nur für Variablen erlaubt.');
      const old = get(env, target.name);
      if (typeof old !== 'number') throw new Error('++/-- ist nur für numerische Variablen erlaubt.');
      const value = old + (op === '++' ? 1 : -1);
      set(env, target.name, value); return postfix ? old : value;
    };
    const execute = async (node, env) => {
      tick();
      switch (node.kind) {
        case 'empty': return;
        case 'block': {
          const local = createEnvironment(env);
          for (const child of node.body) await execute(child, local);
          return;
        }
        case 'declare': {
          const value = validateValue(node.init ? await evaluate(node.init, env) : 0);
          if (Object.prototype.hasOwnProperty.call(env.values, node.name)) throw new Error('Variable doppelt deklariert: ' + node.name);
          reserveData(1);
          env.values[node.name] = value;
          if (node.isConst) env.constants.add(node.name);
          return;
        }
        case 'declarations': for (const item of node.vars) await execute(item, env); return;
        case 'expression': await evaluate(node.value, env); return;
        case 'if': if (await evaluate(node.test, env)) await execute(node.yes, env); else if (node.no) await execute(node.no, env); return;
        case 'for': {
          const local = createEnvironment(env);
          if (node.init) await execute(node.init, local);
          while (!node.test || await evaluate(node.test, local)) {
            tick();
            try { await execute(node.body, local); }
            catch (signal) { if (signal && signal.breakLoop) break; if (!(signal && signal.continueLoop)) throw signal; }
            if (node.update) await evaluate(node.update, local);
          }
          return;
        }
        case 'while':
          while (await evaluate(node.test, env)) {
            tick();
            try { await execute(node.body, env); }
            catch (signal) { if (signal && signal.breakLoop) break; if (!(signal && signal.continueLoop)) throw signal; }
          }
          return;
        case 'return': throw { returnValue: node.value ? await evaluate(node.value, env) : undefined };
        case 'break': throw { breakLoop: true };
        case 'continue': throw { continueLoop: true };
        default: throw new Error('Nicht unterstützte Anweisung.');
      }
    };
    async function callUserFunction(name, args) {
      if (++depth > 32) { depth--; throw new Error('Zu viele verschachtelte Funktionsaufrufe.'); }
      const fn = program.functions[name], env = createEnvironment(global);
      reserveData(fn.params.length);
      fn.params.forEach((param, index) => { env.values[param] = validateValue(args[index] === undefined ? 0 : args[index]); });
      try { await execute(fn.body, env); return undefined; }
      catch (result) {
        if (result && Object.prototype.hasOwnProperty.call(result, 'returnValue')) return result.returnValue;
        throw result;
      } finally { depth--; }
    }
    for (const declaration of program.globals) await execute(declaration, global);
    if (!program.functions.setup || !program.functions.loop) throw new Error('Der Sketch benötigt setup() und loop().');
    const runFunction = async name => {
      steps = 0;
      try { await callUserFunction(name, []); }
      catch (result) { if (result !== STOP) throw result; }
    };
    await runFunction('setup');
    while (!token.stop) {
      await runFunction('loop');
      if (!token.stop) await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  root.ArduinoInterpreter = { run };
})(window);
