/* =========================================================================
   AHMEDCARE · In-browser SQL engine (MySQL dialect subset)
   Tokenizer → recursive-descent parser → executor over Store's tables.
   Supports: SELECT [DISTINCT] … FROM … [INNER|LEFT|RIGHT|CROSS] JOIN … ON,
   WHERE, GROUP BY, HAVING, ORDER BY, LIMIT/OFFSET, UNION [ALL], derived
   tables, scalar / IN / EXISTS subqueries (correlated too), CASE, 60+
   functions, INSERT, UPDATE, DELETE with real foreign-key enforcement,
   SHOW TABLES, DESCRIBE, SHOW CREATE TABLE, EXPLAIN (with live row counts).
   ========================================================================= */
(function () {
  class SqlError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }

  const SQL_TYPE = { pk: 'int', fk: 'int', int: 'int', money: 'decimal(10,2)', text: 'varchar(255)', select: 'varchar(50)', phone: 'varchar(30)', email: 'varchar(120)', textarea: 'text', date: 'date', time: 'time', datetime: 'datetime' };
  const DB_NAME = 'ahmedcare_hospital';

  /* Clause words that can never be an implicit alias */
  const RESERVED = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER', 'CROSS', 'ON', 'USING', 'UNION', 'AND', 'OR', 'NOT', 'AS', 'SET', 'VALUES', 'INTO', 'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC', 'IS', 'IN', 'LIKE', 'BETWEEN', 'NULL', 'CASE', 'DISTINCT', 'NATURAL', 'REGEXP', 'DIV', 'MOD', 'SEPARATOR']);
  const KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET', 'JOIN', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN', 'IS NULL', 'IS NOT NULL', 'LIKE', 'BETWEEN', 'DISTINCT', 'UNION', 'UNION ALL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'EXISTS', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'ASC', 'DESC', 'NULL', 'SHOW TABLES', 'DESCRIBE', 'EXPLAIN', 'INTERVAL', 'SHOW CREATE TABLE'];

  /* ------------------------------- Tokenizer ------------------------------- */
  const RE_NUM = /\d*\.?\d+(?:e[+-]?\d+)?/iy, RE_ID = /[A-Za-z_][A-Za-z0-9_$]*/y;
  function tokenize(src) {
    const toks = []; let i = 0; const n = src.length;
    while (i < n) {
      const c = src[i];
      if (c === ' ' || c === '\n' || c === '\t' || c === '\r') { i++; continue; }
      if ((c === '-' && src[i + 1] === '-') || c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      const s = i;
      if (c === "'" || c === '"') {
        let v = ''; i++;
        for (;;) {
          if (i >= n) throw new SqlError('Unterminated string literal', s);
          if (src[i] === c) { if (src[i + 1] === c) { v += c; i += 2; continue; } break; }
          if (src[i] === '\\' && i + 1 < n) { const x = src[i + 1]; v += x === 'n' ? '\n' : x === 't' ? '\t' : x; i += 2; continue; }
          v += src[i++];
        }
        i++; toks.push({ t: 'str', v, s, e: i }); continue;
      }
      if (c === '`') { const e = src.indexOf('`', i + 1); if (e < 0) throw new SqlError('Unterminated `identifier`', s); toks.push({ t: 'id', v: src.slice(i + 1, e), u: '', q: true, s, e: e + 1 }); i = e + 1; continue; }
      if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) { RE_NUM.lastIndex = i; const m = RE_NUM.exec(src); i += m[0].length; toks.push({ t: 'num', v: +m[0], s, e: i }); continue; }
      if (/[A-Za-z_]/.test(c)) { RE_ID.lastIndex = i; const m = RE_ID.exec(src); i += m[0].length; toks.push({ t: 'id', v: m[0], u: m[0].toUpperCase(), s, e: i }); continue; }
      const two = src.substr(i, 2);
      if (['<=', '>=', '<>', '!=', '||', '&&', '=='].includes(two)) { toks.push({ t: 'op', v: two === '==' ? '=' : two, s, e: i + 2 }); i += 2; continue; }
      if ('=<>+-*/%(),.;'.includes(c)) { toks.push({ t: 'op', v: c, s, e: i + 1 }); i++; continue; }
      throw new SqlError(`Unexpected character '${c}'`, i);
    }
    toks.push({ t: 'eof', v: 'end of input', s: n, e: n });
    return toks;
  }

  /* -------------------------------- Parser -------------------------------- */
  class Parser {
    constructor(src, toks) { this.src = src; this.toks = toks; this.i = 0; }
    peek(k = 0) { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; }
    next() { return this.toks[this.i++]; }
    get prevE() { return this.toks[this.i - 1] ? this.toks[this.i - 1].e : 0; }
    err(msg, tok = this.peek()) { throw new SqlError(msg, tok.s); }
    near(tok = this.peek()) { return tok.t === 'eof' ? 'end of input' : `'${this.src.slice(tok.s, Math.min(tok.s + 24, this.src.length)).split('\n')[0]}'`; }
    isKw(w, k = 0) { const t = this.peek(k); return t.t === 'id' && !t.q && t.u === w; }
    acceptKw(...ws) { for (const w of ws) if (this.isKw(w)) { this.i++; return w; } return null; }
    expectKw(w) { if (!this.acceptKw(w)) this.err(`Expected ${w} near ${this.near()}`); }
    isOp(v, k = 0) { const t = this.peek(k); return t.t === 'op' && t.v === v; }
    acceptOp(v) { if (this.isOp(v)) { this.i++; return true; } return false; }
    expectOp(v) { if (!this.acceptOp(v)) this.err(`Expected '${v}' near ${this.near()}`); }
    ident(what = 'identifier') { const t = this.peek(); if (t.t !== 'id') this.err(`Expected ${what} near ${this.near()}`); this.i++; return t.v; }
    fin(node, s) { node.s = s; node.e = this.prevE; return node; }

    statement() {
      const s = this.peek().s;
      let st;
      if (this.acceptKw('EXPLAIN')) { const q = this.selectUnion(); st = { type: 'explain', q }; }
      else if (this.isKw('SELECT') || this.isOp('(')) st = { type: 'select', q: this.selectUnion() };
      else if (this.acceptKw('INSERT')) st = this.insert();
      else if (this.acceptKw('UPDATE')) st = this.update();
      else if (this.acceptKw('DELETE')) st = this.del();
      else if (this.acceptKw('SHOW')) st = this.show();
      else if (this.acceptKw('DESCRIBE', 'DESC')) st = { type: 'describe', table: this.ident('table name') };
      else if (this.acceptKw('USE')) { this.ident(); st = { type: 'noop', msg: `Database changed — you are always connected to \`${DB_NAME}\`` }; }
      else if (this.isKw('BEGIN') || this.isKw('START') || this.isKw('COMMIT') || this.isKw('ROLLBACK')) { while (!this.isOp(';') && this.peek().t !== 'eof') this.i++; st = { type: 'noop', msg: 'Every statement here runs in its own transaction (autocommit).' }; }
      else if (['CREATE', 'DROP', 'ALTER', 'TRUNCATE', 'RENAME'].some((w) => this.isKw(w))) this.err(`${this.peek().u} is disabled: the schema mirrors your ER diagram and is read-only. Data statements (INSERT, UPDATE, DELETE) work.`);
      else this.err(`You have an error in your SQL syntax near ${this.near()}`);
      st.s = s; st.e = this.prevE; return st;
    }

    selectUnion() {
      let q = this.selectCore();
      while (this.acceptKw('UNION')) {
        const all = !!this.acceptKw('ALL'); this.acceptKw('DISTINCT');
        const right = this.selectCore();
        q = { union: true, left: q, right, all };
      }
      if (q.union) { /* trailing ORDER/LIMIT applies to the union */
        const r = q.right; if (r.orderBy.length || r.limit != null) { q.orderBy = r.orderBy; q.limit = r.limit; q.offset = r.offset; r.orderBy = []; r.limit = null; r.offset = 0; }
      }
      return q;
    }

    selectCore() {
      if (this.acceptOp('(')) { const q = this.selectUnion(); this.expectOp(')'); return q; }
      const s0 = this.peek().s;
      this.expectKw('SELECT');
      const q = { distinct: false, cols: [], from: null, joins: [], where: null, groupBy: [], having: null, orderBy: [], limit: null, offset: 0 };
      if (this.acceptKw('DISTINCT')) q.distinct = true; else this.acceptKw('ALL');
      do {
        const s = this.peek().s;
        if (this.isOp('*')) { this.i++; q.cols.push({ star: true }); continue; }
        if (this.peek().t === 'id' && this.isOp('.', 1) && this.isOp('*', 2)) { const tb = this.next().v; this.i += 2; q.cols.push({ star: true, table: tb }); continue; }
        const expr = this.expr();
        let alias = null;
        if (this.acceptKw('AS')) { const t = this.next(); if (t.t !== 'id' && t.t !== 'str') this.err('Expected alias after AS', t); alias = t.v; }
        else if ((this.peek().t === 'id' && (this.peek().q || !RESERVED.has(this.peek().u))) || this.peek().t === 'str') alias = this.next().v;
        q.cols.push({ expr, alias, text: this.src.slice(s, expr.e).trim() });
      } while (this.acceptOp(','));
      if (this.acceptKw('FROM')) {
        q.from = this.tableRef();
        for (;;) {
          if (this.acceptOp(',')) { q.joins.push({ kind: 'CROSS', src: this.tableRef(), on: null }); continue; }
          let kind = null;
          if (this.acceptKw('JOIN')) kind = 'INNER';
          else if (this.isKw('INNER') && this.isKw('JOIN', 1)) { this.i += 2; kind = 'INNER'; }
          else if (this.isKw('CROSS') && this.isKw('JOIN', 1)) { this.i += 2; kind = 'CROSS'; }
          else if (this.isKw('LEFT') || this.isKw('RIGHT')) { kind = this.next().u; this.acceptKw('OUTER'); this.expectKw('JOIN'); }
          if (!kind) break;
          const src = this.tableRef(); let on = null, using = null;
          if (this.acceptKw('ON')) on = this.expr();
          else if (this.acceptKw('USING')) { this.expectOp('('); using = []; do using.push(this.ident('column')); while (this.acceptOp(',')); this.expectOp(')'); }
          else if (kind !== 'CROSS' && kind !== 'INNER') this.err(`${kind} JOIN needs an ON condition`);
          q.joins.push({ kind, src, on, using });
        }
      }
      if (this.acceptKw('WHERE')) q.where = this.expr();
      if (this.isKw('GROUP')) { this.i++; this.expectKw('BY'); do q.groupBy.push(this.expr()); while (this.acceptOp(',')); }
      if (this.acceptKw('HAVING')) q.having = this.expr();
      if (this.isKw('ORDER')) { this.i++; this.expectKw('BY'); do { const e = this.expr(); const d = this.acceptKw('ASC', 'DESC'); q.orderBy.push({ expr: e, desc: d === 'DESC' }); } while (this.acceptOp(',')); }
      if (this.acceptKw('LIMIT')) {
        const a = this.intLit('LIMIT');
        if (this.acceptOp(',')) { q.offset = a; q.limit = this.intLit('LIMIT'); } else { q.limit = a; if (this.acceptKw('OFFSET')) q.offset = this.intLit('OFFSET'); }
      }
      q.s = s0; q.e = this.prevE;
      return q;
    }
    intLit(w) { const t = this.next(); if (t.t !== 'num' || t.v < 0 || t.v % 1) this.err(`${w} expects a whole number`, t); return t.v; }

    tableRef() {
      if (this.acceptOp('(')) {
        const sub = this.selectUnion(); this.expectOp(')'); this.acceptKw('AS');
        if (this.peek().t !== 'id') this.err('Every derived table must have its own alias');
        return { sub, alias: this.next().v };
      }
      let name = this.ident('table name');
      if (this.acceptOp('.')) name = this.ident('table name'); /* db.table */
      let alias = name;
      if (this.acceptKw('AS')) alias = this.ident('alias');
      else if (this.peek().t === 'id' && (this.peek().q || !RESERVED.has(this.peek().u))) alias = this.next().v;
      return { name, alias };
    }

    insert() {
      this.acceptKw('INTO');
      const table = this.ident('table name');
      let cols = null;
      if (this.acceptOp('(')) { cols = []; do cols.push(this.ident('column')); while (this.acceptOp(',')); this.expectOp(')'); }
      const rows = [];
      if (this.acceptKw('VALUES', 'VALUE')) {
        do { this.expectOp('('); const r = []; do r.push(this.expr()); while (this.acceptOp(',')); this.expectOp(')'); rows.push(r); } while (this.acceptOp(','));
        return { type: 'insert', table, cols, rows };
      }
      if (this.acceptKw('SET')) {
        cols = []; const r = [];
        do { cols.push(this.ident('column')); this.expectOp('='); r.push(this.expr()); } while (this.acceptOp(','));
        return { type: 'insert', table, cols, rows: [r] };
      }
      if (this.isKw('SELECT')) return { type: 'insert', table, cols, select: this.selectUnion() };
      this.err(`Expected VALUES, SET or SELECT near ${this.near()}`);
    }
    update() {
      const ref = this.tableRef(); this.expectKw('SET');
      const sets = [];
      do { let c = this.ident('column'); if (this.acceptOp('.')) c = this.ident('column'); this.expectOp('='); sets.push({ col: c, expr: this.expr() }); } while (this.acceptOp(','));
      const st = { type: 'update', ref, sets, where: null, orderBy: [], limit: null };
      if (this.acceptKw('WHERE')) st.where = this.expr();
      if (this.isKw('ORDER')) { this.i++; this.expectKw('BY'); do { const e = this.expr(); st.orderBy.push({ expr: e, desc: this.acceptKw('ASC', 'DESC') === 'DESC' }); } while (this.acceptOp(',')); }
      if (this.acceptKw('LIMIT')) st.limit = this.intLit('LIMIT');
      return st;
    }
    del() {
      this.expectKw('FROM');
      const ref = this.tableRef();
      const st = { type: 'delete', ref, where: null, orderBy: [], limit: null };
      if (this.acceptKw('WHERE')) st.where = this.expr();
      if (this.isKw('ORDER')) { this.i++; this.expectKw('BY'); do { const e = this.expr(); st.orderBy.push({ expr: e, desc: this.acceptKw('ASC', 'DESC') === 'DESC' }); } while (this.acceptOp(',')); }
      if (this.acceptKw('LIMIT')) st.limit = this.intLit('LIMIT');
      return st;
    }
    show() {
      this.acceptKw('FULL');
      if (this.acceptKw('TABLES')) { if (this.acceptKw('FROM', 'IN')) this.ident(); let like = null; if (this.acceptKw('LIKE')) like = this.next().v; return { type: 'showTables', like }; }
      if (this.acceptKw('DATABASES', 'SCHEMAS')) return { type: 'showDatabases' };
      if (this.acceptKw('COLUMNS', 'FIELDS')) { this.expectKw('FROM'); return { type: 'describe', table: this.ident('table name') }; }
      if (this.acceptKw('CREATE')) { this.expectKw('TABLE'); return { type: 'showCreate', table: this.ident('table name') }; }
      if (this.acceptKw('INDEX', 'INDEXES', 'KEYS')) { this.acceptKw('FROM', 'IN'); return { type: 'showIndex', table: this.ident('table name') }; }
      if (this.acceptKw('TABLE')) { this.expectKw('STATUS'); return { type: 'tableStatus' }; }
      this.err(`Unsupported SHOW statement near ${this.near()}`);
    }

    /* ---- expressions (lowest → highest precedence) ---- */
    expr() { return this.or(); }
    or() { const s = this.peek().s; let l = this.and(); while (this.acceptKw('OR', 'XOR') || this.acceptOp('||')) { const op = this.toks[this.i - 1].u === 'XOR' ? 'XOR' : 'OR'; l = this.fin({ k: 'bin', op, l, r: this.and() }, s); } return l; }
    and() { const s = this.peek().s; let l = this.not(); while (this.acceptKw('AND') || this.acceptOp('&&')) l = this.fin({ k: 'bin', op: 'AND', l, r: this.not() }, s); return l; }
    not() { const s = this.peek().s; if (this.acceptKw('NOT') || (this.isOp('!') && this.next())) return this.fin({ k: 'not', a: this.not() }, s); return this.cmp(); }
    cmp() {
      const s = this.peek().s;
      let l = this.add();
      for (;;) {
        const t = this.peek();
        if (t.t === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(t.v)) { this.i++; l = this.fin({ k: 'bin', op: t.v === '!=' ? '<>' : t.v, l, r: this.add() }, s); continue; }
        if (this.acceptKw('IS')) { const neg = !!this.acceptKw('NOT'); const w = this.acceptKw('NULL', 'TRUE', 'FALSE'); if (!w) this.err('Expected NULL, TRUE or FALSE after IS'); l = this.fin({ k: 'is', a: l, what: w, neg }, s); continue; }
        let neg = false;
        if (this.isKw('NOT') && (this.isKw('LIKE', 1) || this.isKw('IN', 1) || this.isKw('BETWEEN', 1) || this.isKw('REGEXP', 1))) { this.i++; neg = true; }
        if (this.acceptKw('LIKE')) { l = this.fin({ k: 'like', a: l, p: this.add(), neg }, s); continue; }
        if (this.acceptKw('REGEXP', 'RLIKE')) { l = this.fin({ k: 'regexp', a: l, p: this.add(), neg }, s); continue; }
        if (this.acceptKw('BETWEEN')) { const lo = this.add(); this.expectKw('AND'); l = this.fin({ k: 'between', a: l, lo, hi: this.add(), neg }, s); continue; }
        if (this.acceptKw('IN')) {
          this.expectOp('(');
          if (this.isKw('SELECT')) { const q = this.selectUnion(); this.expectOp(')'); l = this.fin({ k: 'insub', a: l, q, neg }, s); continue; }
          const list = []; do list.push(this.expr()); while (this.acceptOp(',')); this.expectOp(')');
          l = this.fin({ k: 'in', a: l, list, neg }, s); continue;
        }
        if (neg) this.err('Expected LIKE, IN or BETWEEN after NOT');
        return l;
      }
    }
    add() { const s = this.peek().s; let l = this.mul(); for (;;) { const t = this.peek(); if (t.t === 'op' && (t.v === '+' || t.v === '-')) { this.i++; l = this.fin({ k: 'bin', op: t.v, l, r: this.mul() }, s); } else return l; } }
    mul() {
      const s = this.peek().s; let l = this.unary();
      for (;;) {
        const t = this.peek();
        if (t.t === 'op' && ['*', '/', '%'].includes(t.v)) { this.i++; l = this.fin({ k: 'bin', op: t.v, l, r: this.unary() }, s); }
        else if (this.acceptKw('DIV')) l = this.fin({ k: 'bin', op: 'DIV', l, r: this.unary() }, s);
        else if (this.acceptKw('MOD')) l = this.fin({ k: 'bin', op: '%', l, r: this.unary() }, s);
        else return l;
      }
    }
    unary() { const s = this.peek().s; if (this.acceptOp('-')) return this.fin({ k: 'neg', a: this.unary() }, s); if (this.acceptOp('+')) return this.unary(); return this.primary(); }
    primary() {
      const s = this.peek().s; const t = this.peek();
      if (t.t === 'num') { this.i++; return this.fin({ k: 'lit', v: t.v }, s); }
      if (t.t === 'str') { this.i++; return this.fin({ k: 'lit', v: t.v }, s); }
      if (t.t === 'op' && t.v === '(') {
        this.i++;
        if (this.isKw('SELECT')) { const q = this.selectUnion(); this.expectOp(')'); return this.fin({ k: 'subq', q }, s); }
        const e = this.expr(); this.expectOp(')'); return this.fin({ k: 'paren', a: e }, s);
      }
      if (t.t === 'op' && t.v === '*') this.err(`Unexpected '*' — use COUNT(*) or SELECT *`);
      if (t.t !== 'id') this.err(`Unexpected ${this.near()}`);
      if (!t.q) {
        if (t.u === 'NULL') { this.i++; return this.fin({ k: 'lit', v: null }, s); }
        if (t.u === 'TRUE' || t.u === 'FALSE') { this.i++; return this.fin({ k: 'lit', v: t.u === 'TRUE' ? 1 : 0 }, s); }
        if (t.u === 'EXISTS') { this.i++; this.expectOp('('); const q = this.selectUnion(); this.expectOp(')'); return this.fin({ k: 'exists', q }, s); }
        if (t.u === 'CASE') {
          this.i++; let base = null; if (!this.isKw('WHEN')) base = this.expr();
          const whens = []; while (this.acceptKw('WHEN')) { const w = this.expr(); this.expectKw('THEN'); whens.push([w, this.expr()]); }
          if (!whens.length) this.err('CASE needs at least one WHEN');
          let els = null; if (this.acceptKw('ELSE')) els = this.expr(); this.expectKw('END');
          return this.fin({ k: 'case', base, whens, els }, s);
        }
        if (t.u === 'INTERVAL') { this.i++; const n = this.add(); const u = this.ident('interval unit').toUpperCase().replace(/S$/, ''); if (!UNITS[u]) this.err(`Unknown interval unit ${u}`); return this.fin({ k: 'interval', n, unit: u }, s); }
        if (['CURRENT_DATE', 'CURRENT_TIMESTAMP', 'CURRENT_TIME', 'LOCALTIME', 'LOCALTIMESTAMP'].includes(t.u) && !this.isOp('(', 1)) { this.i++; return this.fin({ k: 'fn', name: t.u === 'CURRENT_DATE' ? 'CURDATE' : t.u === 'CURRENT_TIME' ? 'CURTIME' : 'NOW', args: [] }, s); }
      }
      this.i++;
      if (this.isOp('(') && !t.q) {
        this.i++;
        const name = t.u; const fn = { k: 'fn', name, args: [], distinct: false };
        if (name === 'CAST' || name === 'CONVERT') {
          fn.args.push(this.expr()); if (!this.acceptKw('AS') && !this.acceptOp(',')) this.err('Expected AS in CAST');
          fn.type = this.ident('type').toUpperCase(); if (this.acceptOp('(')) { while (!this.acceptOp(')')) this.next(); }
          this.expectOp(')'); return this.fin(fn, s);
        }
        if (name === 'TIMESTAMPDIFF' || name === 'TIMESTAMPADD' || name === 'EXTRACT') {
          fn.unit = this.ident('unit').toUpperCase(); if (name === 'EXTRACT') this.expectKw('FROM'); else this.expectOp(',');
        }
        if (this.acceptOp('*')) fn.args.push({ k: 'star' });
        else if (!this.isOp(')')) {
          if (this.acceptKw('DISTINCT')) fn.distinct = true;
          do fn.args.push(this.expr()); while (this.acceptOp(','));
          if (name === 'GROUP_CONCAT') {
            if (this.isKw('ORDER')) { this.i++; this.expectKw('BY'); fn.order = { expr: this.expr(), desc: this.acceptKw('ASC', 'DESC') === 'DESC' }; }
            if (this.acceptKw('SEPARATOR')) { const sep = this.next(); fn.sep = sep.v; }
          }
        }
        this.expectOp(')');
        if (!FN[name] && !AGG.has(name) && !SPECIAL_FN.has(name)) throw new SqlError(`FUNCTION ${DB_NAME}.${t.v} does not exist`, t.s);
        return this.fin(fn, s);
      }
      if (this.acceptOp('.')) { const c = this.peek(); if (c.t !== 'id') this.err('Expected column name after "."'); this.i++; return this.fin({ k: 'col', table: t.v, name: c.v }, s); }
      return this.fin({ k: 'col', name: t.v }, s);
    }
  }

  function parse(src) {
    const toks = tokenize(src); const P = new Parser(src, toks); const out = [];
    while (P.peek().t !== 'eof') {
      if (P.acceptOp(';')) continue;
      const st = P.statement(); st.text = src.slice(st.s, st.e).trim(); out.push(st);
      if (!P.acceptOp(';') && P.peek().t !== 'eof') P.err(`You have an error in your SQL syntax near ${P.near()}`);
    }
    return out;
  }

  /* ------------------------------- Values ------------------------------- */
  const isNull = (v) => v === null || v === undefined;
  const UNITS = { SECOND: 1, MINUTE: 60, HOUR: 3600, DAY: 86400, WEEK: 604800, MONTH: 'M', QUARTER: 'Q', YEAR: 'Y' };
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const RE_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;
  function toDate(v) {
    if (isNull(v)) return null; if (v instanceof Date) return v;
    const m = RE_DATE.exec(String(v)); if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  const hasTime = (v) => /\d{2}:\d{2}/.test(String(v)) && RE_DATE.test(String(v)) && String(v).length > 10;
  const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmtDT = (d) => `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  function addInterval(v, n, unit, sign = 1) {
    const d = toDate(v); if (!d || isNull(n)) return null; n = +n * sign;
    const u = UNITS[unit];
    if (u === 'M' || u === 'Q' || u === 'Y') { const months = n * (u === 'M' ? 1 : u === 'Q' ? 3 : 12); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + months); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    else d.setTime(d.getTime() + n * u * 1000);
    return hasTime(v) || (typeof u === 'number' && u < 86400) ? fmtDT(d) : fmtDate(d);
  }
  const num = (v) => { if (isNull(v)) return null; if (typeof v === 'number') return v; if (typeof v === 'boolean') return +v; const m = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(String(v)); return m ? +m[0] : 0; };
  const truthy = (v) => !isNull(v) && num(v) !== 0;
  const bool = (b) => (b === null ? null : b ? 1 : 0);
  const str = (v) => (isNull(v) ? null : typeof v === 'number' ? String(Math.round(v * 1e10) / 1e10) : String(v));
  function cmp(a, b) {
    if (isNull(a) || isNull(b)) return null;
    if (typeof a === 'number' || typeof b === 'number') {
      const x = num(a), y = num(b);
      if (typeof a !== 'number' && isNaN(+a) && !/^\s*[-+.\d]/.test(a)) return String(a).toLowerCase() < String(y) ? -1 : 1;
      return x < y ? -1 : x > y ? 1 : 0;
    }
    const x = String(a).toLowerCase(), y = String(b).toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  /* ORDER BY comparator: NULLs first ascending, like MySQL */
  function sortCmp(a, b) { if (isNull(a)) return isNull(b) ? 0 : -1; if (isNull(b)) return 1; if (typeof a === 'number' && typeof b === 'number') return a - b; return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }); }
  const likeRe = (p) => new RegExp('^' + String(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '[\\s\\S]*').replace(/_/g, '[\\s\\S]') + '$', 'i');
  const reCache = new Map();
  const cachedRe = (key, make) => { let r = reCache.get(key); if (!r) { r = make(); if (reCache.size > 300) reCache.clear(); reCache.set(key, r); } return r; };

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const nn = (f) => (...a) => (a.some(isNull) ? null : f(...a));
  const dpart = (f) => (v) => { const d = toDate(v); return d ? f(d) : null; };
  const FN = {
    UPPER: nn((s) => str(s).toUpperCase()), UCASE: nn((s) => str(s).toUpperCase()), LOWER: nn((s) => str(s).toLowerCase()), LCASE: nn((s) => str(s).toLowerCase()),
    LENGTH: nn((s) => new TextEncoder().encode(str(s)).length), CHAR_LENGTH: nn((s) => [...str(s)].length), CHARACTER_LENGTH: nn((s) => [...str(s)].length),
    CONCAT: (...a) => (a.some(isNull) ? null : a.map(str).join('')), CONCAT_WS: (sep, ...a) => (isNull(sep) ? null : a.filter((x) => !isNull(x)).map(str).join(str(sep))),
    SUBSTRING: nn((s, p, l) => { s = str(s); p = num(p); const st = p > 0 ? p - 1 : p < 0 ? s.length + p : s.length; return l === undefined ? s.slice(st) : s.substr(st, Math.max(0, num(l))); }),
    LEFT: nn((s, n) => str(s).slice(0, Math.max(0, num(n)))), RIGHT: nn((s, n) => (num(n) <= 0 ? '' : str(s).slice(-num(n)))),
    TRIM: nn((s) => str(s).trim()), LTRIM: nn((s) => str(s).replace(/^\s+/, '')), RTRIM: nn((s) => str(s).replace(/\s+$/, '')),
    REPLACE: nn((s, a, b) => str(s).split(str(a)).join(str(b))), REVERSE: nn((s) => [...str(s)].reverse().join('')),
    LPAD: nn((s, n, p) => { s = str(s); n = num(n); return s.length >= n ? s.slice(0, n) : (str(p).repeat(n) + s).slice(-n); }),
    RPAD: nn((s, n, p) => { s = str(s); n = num(n); return s.length >= n ? s.slice(0, n) : (s + str(p).repeat(n)).slice(0, n); }),
    INSTR: nn((s, sub) => str(s).toLowerCase().indexOf(str(sub).toLowerCase()) + 1), LOCATE: nn((sub, s) => str(s).toLowerCase().indexOf(str(sub).toLowerCase()) + 1),
    REPEAT: nn((s, n) => str(s).repeat(Math.max(0, num(n)))), SPACE: nn((n) => ' '.repeat(Math.max(0, num(n)))),
    ROUND: (x, d = 0) => (isNull(x) ? null : Math.round(num(x) * 10 ** num(d)) / 10 ** num(d)), TRUNCATE: nn((x, d) => Math.trunc(num(x) * 10 ** num(d)) / 10 ** num(d)),
    FLOOR: nn((x) => Math.floor(num(x))), CEIL: nn((x) => Math.ceil(num(x))), CEILING: nn((x) => Math.ceil(num(x))), ABS: nn((x) => Math.abs(num(x))),
    SIGN: nn((x) => Math.sign(num(x))), SQRT: nn((x) => (num(x) < 0 ? null : Math.sqrt(num(x)))), POW: nn((a, b) => num(a) ** num(b)), POWER: nn((a, b) => num(a) ** num(b)),
    MOD: nn((a, b) => (num(b) === 0 ? null : num(a) % num(b))), EXP: nn((x) => Math.exp(num(x))), LN: nn((x) => Math.log(num(x))), LOG10: nn((x) => Math.log10(num(x))), PI: () => Math.PI,
    RAND: () => Math.random(), GREATEST: (...a) => (a.some(isNull) ? null : a.reduce((m, x) => (cmp(x, m) > 0 ? x : m))), LEAST: (...a) => (a.some(isNull) ? null : a.reduce((m, x) => (cmp(x, m) < 0 ? x : m))),
    FORMAT: nn((x, d) => num(x).toLocaleString('en-US', { minimumFractionDigits: num(d), maximumFractionDigits: num(d) })),
    COALESCE: (...a) => { const v = a.find((x) => !isNull(x)); return v === undefined ? null : v; }, IFNULL: (a, b) => (isNull(a) ? b : a), NULLIF: (a, b) => (cmp(a, b) === 0 ? null : a),
    IF: (c, a, b) => (truthy(c) ? a : b),
    NOW: () => fmtDT(new Date()), SYSDATE: () => fmtDT(new Date()), CURDATE: () => fmtDate(new Date()), CURTIME: () => fmtDT(new Date()).slice(11), UTC_DATE: () => new Date().toISOString().slice(0, 10),
    DATE: dpart(fmtDate), TIME: (v) => { if (isNull(v)) return null; const m = /(\d{2}:\d{2}(?::\d{2})?)/.exec(String(v)); return m ? (m[1].length === 5 ? m[1] + ':00' : m[1]) : null; },
    YEAR: dpart((d) => d.getFullYear()), MONTH: dpart((d) => d.getMonth() + 1), DAY: dpart((d) => d.getDate()), DAYOFMONTH: dpart((d) => d.getDate()),
    HOUR: (v) => { if (isNull(v)) return null; const m = /(\d{2}):(\d{2})/.exec(String(v)); return m ? +m[1] : null; }, MINUTE: (v) => { if (isNull(v)) return null; const m = /(\d{2}):(\d{2})/.exec(String(v)); return m ? +m[2] : null; },
    DAYNAME: dpart((d) => DAYS[d.getDay()]), MONTHNAME: dpart((d) => MONTHS[d.getMonth()]), DAYOFWEEK: dpart((d) => d.getDay() + 1), WEEKDAY: dpart((d) => (d.getDay() + 6) % 7),
    DAYOFYEAR: dpart((d) => Math.round((d - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1), QUARTER: dpart((d) => Math.floor(d.getMonth() / 3) + 1),
    WEEK: dpart((d) => { const j = new Date(d.getFullYear(), 0, 1); return Math.floor(((d - j) / 864e5 + j.getDay()) / 7); }),
    LAST_DAY: dpart((d) => fmtDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))),
    DATEDIFF: (a, b) => { const x = toDate(a), y = toDate(b); if (!x || !y) return null; return Math.round((new Date(x.getFullYear(), x.getMonth(), x.getDate()) - new Date(y.getFullYear(), y.getMonth(), y.getDate())) / 864e5); },
    DATE_ADD: (d, iv) => (isNull(iv) ? null : iv && iv.__iv ? addInterval(d, iv.n, iv.unit) : addInterval(d, iv, 'DAY')),
    ADDDATE: (d, iv) => FN.DATE_ADD(d, iv), DATE_SUB: (d, iv) => (isNull(iv) ? null : iv && iv.__iv ? addInterval(d, iv.n, iv.unit, -1) : addInterval(d, iv, 'DAY', -1)), SUBDATE: (d, iv) => FN.DATE_SUB(d, iv),
    DATE_FORMAT: (v, f) => {
      const d = toDate(v); if (!d || isNull(f)) return null;
      const map = { Y: d.getFullYear(), y: pad(d.getFullYear() % 100), m: pad(d.getMonth() + 1), c: d.getMonth() + 1, d: pad(d.getDate()), e: d.getDate(), H: pad(d.getHours()), k: d.getHours(), h: pad(d.getHours() % 12 || 12), I: pad(d.getHours() % 12 || 12), i: pad(d.getMinutes()), s: pad(d.getSeconds()), S: pad(d.getSeconds()), p: d.getHours() < 12 ? 'AM' : 'PM', M: MONTHS[d.getMonth()], b: MONTHS[d.getMonth()].slice(0, 3), W: DAYS[d.getDay()], a: DAYS[d.getDay()].slice(0, 3), j: pad(FN.DAYOFYEAR(v), 3), '%': '%' };
      return String(f).replace(/%(.)/g, (m, c) => (c in map ? map[c] : c));
    },
    STR_TO_DATE: nn((s) => { const d = toDate(s); return d ? fmtDate(d) : null; }),
    UNIX_TIMESTAMP: (v) => Math.floor((v === undefined ? new Date() : toDate(v) || new Date(NaN)) / 1000) || null,
    MD5: nn((s) => { let h = 0; for (const c of str(s)) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0; return (h >>> 0).toString(16).padStart(8, '0').repeat(4); }),
    DATABASE: () => DB_NAME, SCHEMA: () => DB_NAME, VERSION: () => '8.0.36-ahmedcare', USER: () => 'frontdesk@localhost', CURRENT_USER: () => 'frontdesk@localhost', CONNECTION_ID: () => 7,
    LAST_INSERT_ID: () => Sql._lastInsertId || 0, ROW_COUNT: () => Sql._rowCount || 0,
  };
  const SPECIAL_FN = new Set(['TIMESTAMPDIFF', 'TIMESTAMPADD', 'EXTRACT', 'CAST', 'CONVERT']);
  const AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP_CONCAT', 'STD', 'STDDEV', 'VARIANCE', 'BIT_AND', 'BIT_OR']);

  function hasAgg(e) {
    if (!e || typeof e !== 'object') return false;
    if (e.k === 'fn' && AGG.has(e.name)) return true;
    if (e.k === 'subq' || e.k === 'exists' || e.k === 'insub') return e.k === 'insub' ? hasAgg(e.a) : false;
    for (const key of ['a', 'l', 'r', 'lo', 'hi', 'p', 'base', 'els', 'n']) if (hasAgg(e[key])) return true;
    if (e.args && e.args.some(hasAgg)) return true;
    if (e.list && e.list.some(hasAgg)) return true;
    if (e.whens && e.whens.some(([w, t]) => hasAgg(w) || hasAgg(t))) return true;
    return false;
  }

  /* ------------------------------ Evaluation ------------------------------ */
  function resolveCol(e, ctx) {
    const nm = e.name.toLowerCase();
    if (!e.table && ctx.aliasVals && ctx.aliasVals.has(nm) && !(ctx.meta.colIndex.has(nm) && ctx.preferCols)) return ctx.aliasVals.get(nm);
    for (let c = ctx; c; c = c.parent) {
      const m = c.meta; let alias = null;
      if (e.table) { const a = e.table.toLowerCase(); if (m.aliases.has(a)) { if (!m.keys[a].has(nm)) throw new SqlError(`Unknown column '${e.table}.${e.name}' in '${ctx.clause || 'field list'}'${didYouMean(nm, [...m.keys[a].values()])}`, e.s); alias = a; } }
      else { const owners = m.colIndex.get(nm); if (owners) { if (owners.length > 1) throw new SqlError(`Column '${e.name}' is ambiguous — it exists in ${owners.map((o) => m.display[o]).join(' and ')}. Write ${m.display[owners[0]]}.${e.name}`, e.s); alias = owners[0]; } }
      if (alias) {
        if (c !== ctx) for (let d = ctx; d !== c; d = d.parent) d.meta.correlated = true;
        const r = c.j[alias]; if (!r) return null; const v = r[m.keys[alias].get(nm)]; return v === undefined ? null : v;
      }
    }
    if (e.table) throw new SqlError(`Unknown table '${e.table}' in '${ctx.clause || 'field list'}'`, e.s);
    const known = []; for (let c = ctx; c; c = c.parent) known.push(...c.meta.colIndex.keys()); if (ctx.aliasVals) known.push(...ctx.aliasVals.keys());
    throw new SqlError(`Unknown column '${e.name}' in '${ctx.clause || 'field list'}'${didYouMean(nm, known)}`, e.s);
  }
  function didYouMean(name, list) { let best = null, bd = 4; list.forEach((c) => { const d = lev(String(c).toLowerCase(), name); if (d < bd) { bd = d; best = c; } }); return best && bd <= Math.max(2, name.length / 3) ? ` — did you mean \`${best}\`?` : ''; }

  function evalAgg(e, ctx) {
    const rows = ctx.group;
    if (!rows) throw new SqlError(`Invalid use of group function ${e.name}()`);
    const sub = (r) => ({ j: r, meta: ctx.meta, parent: ctx.parent, ex: ctx.ex, clause: ctx.clause });
    if (e.name === 'COUNT' && e.args[0] && e.args[0].k === 'star') return rows.length;
    let vals = rows.map((r) => evaluate(e.args[0], sub(r))).filter((v) => !isNull(v));
    if (e.distinct) { const seen = new Set(); vals = vals.filter((v) => { const k = typeof v === 'string' ? v.toLowerCase() : v; if (seen.has(k)) return false; seen.add(k); return true; }); }
    switch (e.name) {
      case 'COUNT': return vals.length;
      case 'SUM': return vals.length ? Math.round(vals.reduce((a, v) => a + num(v), 0) * 1e6) / 1e6 : null;
      case 'AVG': return vals.length ? vals.reduce((a, v) => a + num(v), 0) / vals.length : null;
      case 'MIN': return vals.length ? vals.reduce((m, v) => (cmp(v, m) < 0 ? v : m)) : null;
      case 'MAX': return vals.length ? vals.reduce((m, v) => (cmp(v, m) > 0 ? v : m)) : null;
      case 'STD': case 'STDDEV': case 'VARIANCE': {
        if (!vals.length) return null; const n = vals.map(num); const mu = n.reduce((a, v) => a + v, 0) / n.length; const vr = n.reduce((a, v) => a + (v - mu) ** 2, 0) / n.length;
        return e.name === 'VARIANCE' ? vr : Math.sqrt(vr);
      }
      case 'GROUP_CONCAT': {
        if (!vals.length) return null;
        let items = rows.map((r) => ({ v: evaluate(e.args[0], sub(r)), o: e.order ? evaluate(e.order.expr, sub(r)) : 0 })).filter((x) => !isNull(x.v));
        if (e.order) items.sort((a, b) => sortCmp(a.o, b.o) * (e.order.desc ? -1 : 1));
        let out = items.map((x) => str(x.v)); if (e.distinct) out = [...new Set(out)];
        return out.join(e.sep !== undefined ? e.sep : ',');
      }
      default: return null;
    }
  }

  function evaluate(e, ctx) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'col': return resolveCol(e, ctx);
      case 'paren': return evaluate(e.a, ctx);
      case 'neg': { const v = evaluate(e.a, ctx); return isNull(v) ? null : -num(v); }
      case 'not': { const v = evaluate(e.a, ctx); return isNull(v) ? null : bool(!truthy(v)); }
      case 'interval': return { __iv: true, n: num(evaluate(e.n, ctx)), unit: e.unit };
      case 'bin': {
        if (e.op === 'AND') { const a = evaluate(e.l, ctx); if (!isNull(a) && !truthy(a)) return 0; const b = evaluate(e.r, ctx); if (!isNull(b) && !truthy(b)) return 0; return isNull(a) || isNull(b) ? null : 1; }
        if (e.op === 'OR') { const a = evaluate(e.l, ctx); if (truthy(a)) return 1; const b = evaluate(e.r, ctx); if (truthy(b)) return 1; return isNull(a) || isNull(b) ? null : 0; }
        const a = evaluate(e.l, ctx), b = evaluate(e.r, ctx);
        if (e.op === 'XOR') return isNull(a) || isNull(b) ? null : bool(truthy(a) !== truthy(b));
        if (b && b.__iv && (e.op === '+' || e.op === '-')) return addInterval(a, b.n, b.unit, e.op === '-' ? -1 : 1);
        if (a && a.__iv && e.op === '+') return addInterval(b, a.n, a.unit);
        if (isNull(a) || isNull(b)) return null;
        switch (e.op) {
          case '=': return bool(cmp(a, b) === 0); case '<>': return bool(cmp(a, b) !== 0);
          case '<': return bool(cmp(a, b) < 0); case '>': return bool(cmp(a, b) > 0);
          case '<=': return bool(cmp(a, b) <= 0); case '>=': return bool(cmp(a, b) >= 0);
          case '+': return num(a) + num(b); case '-': return num(a) - num(b); case '*': return num(a) * num(b);
          case '/': return num(b) === 0 ? null : num(a) / num(b);
          case 'DIV': return num(b) === 0 ? null : Math.trunc(num(a) / num(b));
          case '%': return num(b) === 0 ? null : num(a) % num(b);
        }
        throw new SqlError('Unknown operator ' + e.op);
      }
      case 'is': {
        const v = evaluate(e.a, ctx);
        const r = e.what === 'NULL' ? isNull(v) : e.what === 'TRUE' ? truthy(v) : !isNull(v) && !truthy(v);
        return bool(e.neg ? !r : r);
      }
      case 'like': { const v = evaluate(e.a, ctx), p = evaluate(e.p, ctx); if (isNull(v) || isNull(p)) return null; const r = cachedRe('L' + p, () => likeRe(p)).test(str(v)); return bool(e.neg ? !r : r); }
      case 'regexp': { const v = evaluate(e.a, ctx), p = evaluate(e.p, ctx); if (isNull(v) || isNull(p)) return null; let re; try { re = cachedRe('R' + p, () => new RegExp(p, 'i')); } catch { throw new SqlError(`Invalid regular expression '${p}'`); } const r = re.test(str(v)); return bool(e.neg ? !r : r); }
      case 'between': { const v = evaluate(e.a, ctx), lo = evaluate(e.lo, ctx), hi = evaluate(e.hi, ctx); if (isNull(v) || isNull(lo) || isNull(hi)) return null; const r = cmp(v, lo) >= 0 && cmp(v, hi) <= 0; return bool(e.neg ? !r : r); }
      case 'in': {
        const v = evaluate(e.a, ctx); if (isNull(v)) return null;
        let sawNull = false;
        for (const x of e.list) { const w = evaluate(x, ctx); if (isNull(w)) { sawNull = true; continue; } if (cmp(v, w) === 0) return bool(!e.neg); }
        return sawNull ? null : bool(e.neg);
      }
      case 'insub': {
        const v = evaluate(e.a, ctx); if (isNull(v)) return null;
        const res = runSub(e, ctx);
        if (res.columns.length !== 1) throw new SqlError('Operand should contain 1 column(s)');
        if (!res.set) { res.set = new Set(); res.hasNull = false; res.rows.forEach((r) => (isNull(r[0]) ? (res.hasNull = true) : res.set.add(typeof r[0] === 'string' ? r[0].toLowerCase() : num(r[0])))); }
        const key = typeof v === 'string' && isNaN(+v) ? v.toLowerCase() : num(v);
        const hit = res.set.has(key) || (typeof v === 'string' && res.set.has(v.toLowerCase()));
        if (hit) return bool(!e.neg);
        return res.hasNull ? null : bool(e.neg);
      }
      case 'exists': return bool(runSub(e, ctx, 1).rows.length > 0);
      case 'subq': {
        const res = runSub(e, ctx);
        if (res.columns.length !== 1) throw new SqlError('Operand should contain 1 column(s)');
        if (res.rows.length > 1) throw new SqlError('Subquery returns more than 1 row');
        return res.rows.length ? res.rows[0][0] : null;
      }
      case 'case': {
        if (e.base) { const b = evaluate(e.base, ctx); for (const [w, t] of e.whens) if (cmp(b, evaluate(w, ctx)) === 0) return evaluate(t, ctx); }
        else for (const [w, t] of e.whens) if (truthy(evaluate(w, ctx))) return evaluate(t, ctx);
        return e.els ? evaluate(e.els, ctx) : null;
      }
      case 'fn': {
        if (AGG.has(e.name)) return evalAgg(e, ctx);
        const args = e.args.map((a) => evaluate(a, ctx));
        if (e.name === 'CAST' || e.name === 'CONVERT') {
          const v = args[0]; if (isNull(v)) return null;
          if (/^(SIGNED|UNSIGNED|INT|INTEGER)$/.test(e.type)) return Math.trunc(num(v));
          if (/^(DECIMAL|FLOAT|DOUBLE|REAL)$/.test(e.type)) return num(v);
          if (e.type === 'DATE') { const d = toDate(v); return d ? fmtDate(d) : null; }
          if (e.type === 'DATETIME') { const d = toDate(v); return d ? fmtDT(d) : null; }
          return str(v);
        }
        if (e.name === 'TIMESTAMPDIFF') {
          const a = toDate(args[0]), b = toDate(args[1]); if (!a || !b) return null; const u = e.unit.replace(/S$/, '');
          if (u === 'YEAR' || u === 'MONTH' || u === 'QUARTER') {
            let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
            if (m > 0 && (b.getDate() < a.getDate() || (b.getDate() === a.getDate() && b.getTime() % 864e5 < a.getTime() % 864e5))) m--;
            else if (m < 0 && b.getDate() > a.getDate()) m++;
            return u === 'MONTH' ? m : u === 'QUARTER' ? Math.trunc(m / 3) : Math.trunc(m / 12);
          }
          if (!UNITS[u]) throw new SqlError('Unknown unit ' + e.unit);
          return Math.trunc((b - a) / 1000 / UNITS[u]);
        }
        if (e.name === 'TIMESTAMPADD') return addInterval(args[1], args[0], e.unit.replace(/S$/, ''));
        if (e.name === 'EXTRACT') { const u = e.unit; const f = FN[u === 'DAY' ? 'DAY' : u]; if (!f) throw new SqlError('Unknown unit ' + u); return f(args[0]); }
        if (ctx.ex) ctx.ex.calls++;
        return FN[e.name](...args);
      }
      case 'star': return 1;
    }
    throw new SqlError('Cannot evaluate expression');
  }

  function runSub(e, ctx, limit) {
    const ex = ctx.ex; const cached = ex.subCache.get(e);
    if (cached) { ex.subHits++; return cached; }
    const res = runQuery(e.q, ctx, ex, null);
    ex.subRuns++;
    if (!res.meta || !res.meta.correlated) ex.subCache.set(e, res); else ex.correlated.add(e);
    return res;
  }

  /* ------------------------------ Execution ------------------------------ */
  function tableName(name) {
    if (SCHEMA[name]) return name;
    const hit = SCHEMA_ORDER.find((t) => t.toLowerCase() === String(name).toLowerCase());
    if (!hit) {
      const close = SCHEMA_ORDER.filter((t) => lev(t.toLowerCase(), String(name).toLowerCase()) <= 3);
      throw new SqlError(`Table '${DB_NAME}.${name}' doesn't exist${close.length ? ` — did you mean \`${close[0]}\`?` : ''}`);
    }
    return hit;
  }
  function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
  const colsOf = (t) => SCHEMA[t].fields.map((f) => f.key);

  /* Split an expression into AND-ed conjuncts */
  const conj = (e) => (e && e.k === 'bin' && e.op === 'AND' ? [...conj(e.l), ...conj(e.r)] : e ? [e] : []);
  const exprText = (e, src) => (e && src ? src.slice(e.s, e.e) : '');

  function loadSource(ref, parentCtx, ex) {
    if (ref.sub) {
      const res = runQuery(ref.sub, parentCtx, ex, null);
      const cols = res.columns.slice();
      const seen = {}; cols.forEach((c, i) => { const k = c.toLowerCase(); if (seen[k]) throw new SqlError(`Duplicate column name '${c}' in derived table ${ref.alias}`); seen[k] = 1; });
      return { rows: res.rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))), cols, table: null, derived: true };
    }
    const t = tableName(ref.name);
    return { rows: Store.all(t), cols: colsOf(t), table: t };
  }

  function runQuery(q, parentCtx, ex, plan) {
    if (q.union) {
      const a = runQuery(q.left, parentCtx, ex, plan), b = runQuery(q.right, parentCtx, ex, null);
      if (a.columns.length !== b.columns.length) throw new SqlError('The used SELECT statements have a different number of columns');
      let rows = a.rows.concat(b.rows);
      if (!q.all) { const seen = new Set(); rows = rows.filter((r) => { const k = JSON.stringify(r.map((v) => (typeof v === 'string' ? v.toLowerCase() : v))); if (seen.has(k)) return false; seen.add(k); return true; }); }
      if (plan) plan.push({ op: q.all ? 'Union all' : 'Union (distinct)', detail: `${a.rows.length} + ${b.rows.length} rows`, rows: rows.length, ic: 'layers' });
      if (q.orderBy && q.orderBy.length) {
        const idx = q.orderBy.map((o) => { const e = o.expr; if (e.k === 'lit' && typeof e.v === 'number') return e.v - 1; if (e.k === 'col') { const i = a.columns.findIndex((c) => c.toLowerCase() === e.name.toLowerCase()); if (i >= 0) return i; } throw new SqlError('ORDER BY on a UNION must name an output column'); });
        rows.sort((x, y) => { for (let k = 0; k < idx.length; k++) { const c = sortCmp(x[idx[k]], y[idx[k]]); if (c) return q.orderBy[k].desc ? -c : c; } return 0; });
      }
      if (q.limit != null) rows = rows.slice(q.offset || 0, (q.offset || 0) + q.limit);
      return { columns: a.columns, rows, meta: { correlated: (a.meta && a.meta.correlated) || (b.meta && b.meta.correlated) } };
    }

    const meta = { aliases: new Set(), keys: {}, colIndex: new Map(), display: {}, order: [], correlated: false };
    const sources = [];
    const refs = q.from ? [q.from, ...q.joins.map((j) => j.src)] : [];
    refs.forEach((ref) => {
      const src = loadSource(ref, parentCtx, ex);
      const a = ref.alias.toLowerCase();
      if (meta.aliases.has(a)) throw new SqlError(`Not unique table/alias: '${ref.alias}'`);
      meta.aliases.add(a); meta.display[a] = ref.alias; meta.order.push({ a, cols: src.cols, table: src.table });
      meta.keys[a] = new Map(src.cols.map((c) => [c.toLowerCase(), c]));
      src.cols.forEach((c) => { const k = c.toLowerCase(); if (!meta.colIndex.has(k)) meta.colIndex.set(k, []); meta.colIndex.get(k).push(a); });
      sources.push({ a, ...src, ref });
    });
    const mk = (j, extra) => Object.assign({ j, meta, parent: parentCtx, ex }, extra);
    const T0 = performance.now();

    /* ---- base scan (with primary-key / foreign-key lookups pushed down) ---- */
    let cur;
    if (!sources.length) cur = [{}];
    else {
      const s0 = sources[0]; let rows = s0.rows; let how = s0.derived ? 'Derived table scan' : 'Full table scan', ic = 'table', detail = s0.derived ? `subquery ${meta.display[s0.a]}` : `\`${s0.table}\`${s0.ref.alias !== s0.table ? ' AS ' + s0.ref.alias : ''}`;
      if (s0.table && q.where) {
        const pk = SCHEMA[s0.table].pk;
        for (const c of conj(q.where)) {
          if (c.k !== 'bin' || c.op !== '=') continue;
          const [col, lit] = c.l.k === 'col' && c.r.k === 'lit' ? [c.l, c.r] : c.r.k === 'col' && c.l.k === 'lit' ? [c.r, c.l] : [];
          if (!col || (col.table && col.table.toLowerCase() !== s0.a)) continue;
          if (!col.table && (meta.colIndex.get(col.name.toLowerCase()) || []).length !== 1) continue;
          if (col.name.toLowerCase() === pk.toLowerCase()) { const r = Store.get(s0.table, lit.v); rows = r ? [r] : []; how = 'Primary key lookup'; ic = 'key'; detail = `\`${s0.table}\`.${pk} = ${lit.v}  (PRIMARY, const)`; break; }
          const f = SCHEMA[s0.table].fields.find((x) => x.key.toLowerCase() === col.name.toLowerCase());
          if (f && f.type === 'fk') { rows = Store.where(s0.table, f.key, lit.v); how = 'Index lookup'; ic = 'key'; detail = `\`${s0.table}\`.${f.key} = ${lit.v}  (foreign-key index)`; }
        }
      }
      ex.scanned += rows.length;
      cur = rows.map((r) => ({ [s0.a]: r }));
      if (plan) plan.push({ op: how, detail, rows: cur.length, scanned: rows.length, ic });
    }

    /* ---- joins: hash join on equality, nested loop otherwise ---- */
    for (let k = 1; k < sources.length; k++) {
      const jn = q.joins[k - 1], src = sources[k], a = src.a;
      let on = jn.on;
      if (jn.using) on = jn.using.reduce((acc, col) => { const prevA = meta.order.slice(0, k).find((o) => meta.keys[o.a].has(col.toLowerCase())); if (!prevA) throw new SqlError(`Unknown column '${col}' in 'from clause'`); const e = { k: 'bin', op: '=', l: { k: 'col', table: meta.display[prevA.a], name: col }, r: { k: 'col', table: meta.display[a], name: col } }; return acc ? { k: 'bin', op: 'AND', l: acc, r: e } : e; }, null);
      const next = []; ex.scanned += src.rows.length;
      const ctxOn = (row) => mk(row, { clause: 'on clause' });
      let hashKey = null;
      if (on && jn.kind !== 'RIGHT') {
        for (const c of conj(on)) {
          if (c.k !== 'bin' || c.op !== '=' || c.l.k !== 'col' || c.r.k !== 'col') continue;
          const side = (col) => (col.table ? col.table.toLowerCase() : (meta.colIndex.get(col.name.toLowerCase()) || []).length === 1 ? meta.colIndex.get(col.name.toLowerCase())[0] : null);
          const ls = side(c.l), rs = side(c.r);
          if (rs === a && ls && ls !== a) { hashKey = { inner: c.r, outer: c.l }; break; }
          if (ls === a && rs && rs !== a) { hashKey = { inner: c.l, outer: c.r }; break; }
        }
      }
      const label = `${jn.kind === 'INNER' ? 'Inner' : jn.kind === 'LEFT' ? 'Left outer' : jn.kind === 'RIGHT' ? 'Right outer' : 'Cross'} join`;
      if (hashKey) {
        const map = new Map();
        const innerKey = meta.keys[a].get(hashKey.inner.name.toLowerCase());
        if (innerKey === undefined) throw new SqlError(`Unknown column '${hashKey.inner.table || ''}${hashKey.inner.table ? '.' : ''}${hashKey.inner.name}' in 'on clause'`);
        src.rows.forEach((r) => { const key = norm(r[innerKey]); if (key === null) return; if (!map.has(key)) map.set(key, []); map.get(key).push(r); });
        const rest = conj(on).length > 1;
        for (const lr of cur) {
          const key = norm(evaluate(hashKey.outer, ctxOn(lr)));
          let matched = false;
          for (const m of (key === null ? [] : map.get(key) || [])) { const row = Object.assign({}, lr, { [a]: m }); if (rest && !truthy(evaluate(on, ctxOn(row)))) continue; next.push(row); matched = true; }
          if (!matched && jn.kind === 'LEFT') next.push(Object.assign({}, lr, { [a]: null }));
        }
        if (plan) plan.push({ op: `${label} · hash`, detail: `${meta.display[a]} ON ${exprText(on, ex.src)}`, rows: next.length, ic: 'link', note: `built a hash table of ${fmtN(src.rows.length)} \`${src.table || meta.display[a]}\` rows on ${hashKey.inner.name}` });
      } else if (jn.kind === 'RIGHT') {
        for (const r of src.rows) {
          let matched = false;
          for (const lr of cur) { const row = Object.assign({}, lr, { [a]: r }); if (truthy(evaluate(on, ctxOn(row)))) { next.push(row); matched = true; } }
          if (!matched) { const row = { [a]: r }; meta.order.slice(0, k).forEach((o) => (row[o.a] = null)); next.push(row); }
        }
        if (plan) plan.push({ op: `${label} · nested loop`, detail: `${meta.display[a]} ON ${exprText(on, ex.src)}`, rows: next.length, ic: 'link', note: `compared ${fmtN(cur.length * src.rows.length)} row pairs` });
      } else {
        if (cur.length * src.rows.length > 6e6) throw new SqlError(`This join would compare ${fmtN(cur.length * src.rows.length)} row pairs. Add an ON condition with "=" so it can use a hash join.`);
        for (const lr of cur) {
          let matched = false;
          for (const r of src.rows) { const row = Object.assign({}, lr, { [a]: r }); if (!on || truthy(evaluate(on, ctxOn(row)))) { next.push(row); matched = true; } }
          if (!matched && jn.kind === 'LEFT') next.push(Object.assign({}, lr, { [a]: null }));
        }
        if (plan) plan.push({ op: `${label} · nested loop`, detail: `${meta.display[a]}${on ? ' ON ' + exprText(on, ex.src) : ' (cartesian product)'}`, rows: next.length, ic: 'link', note: `compared ${fmtN(cur.length * src.rows.length)} row pairs` });
      }
      cur = next;
    }

    /* ---- WHERE ---- */
    if (q.where) {
      if (hasAgg(q.where)) throw new SqlError('Invalid use of group function in WHERE — use HAVING instead');
      const before = cur.length;
      cur = cur.filter((r) => truthy(evaluate(q.where, mk(r, { clause: 'where clause' }))));
      if (plan) plan.push({ op: 'Filter', detail: exprText(q.where, ex.src), rows: cur.length, scanned: before, ic: 'filter' });
    }

    /* ---- GROUP BY / aggregates ---- */
    const agg = q.groupBy.length > 0 || q.cols.some((c) => !c.star && hasAgg(c.expr)) || (q.having && hasAgg(q.having)) || q.orderBy.some((o) => hasAgg(o.expr));
    let ctxs;
    if (agg) {
      const groups = new Map();
      if (q.groupBy.length) {
        for (const r of cur) {
          const c = mk(r, { clause: 'group statement' });
          const key = JSON.stringify(q.groupBy.map((g) => { if (g.k === 'lit' && typeof g.v === 'number') { const col = q.cols[g.v - 1]; if (!col || col.star) throw new SqlError(`Unknown column '${g.v}' in 'group statement'`); return norm(evaluate(col.expr, c)); } if (g.k === 'col' && !g.table) { const ac = q.cols.find((x) => !x.star && x.alias && x.alias.toLowerCase() === g.name.toLowerCase()); if (ac && !meta.colIndex.has(g.name.toLowerCase())) return norm(evaluate(ac.expr, c)); } return norm(evaluate(g, c)); }));
          if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r);
        }
      } else groups.set('all', cur);
      ctxs = [...groups.values()].map((rows) => mk(rows[0] || nullRow(meta), { group: rows }));
      if (plan) plan.push({ op: q.groupBy.length ? 'Group & aggregate' : 'Aggregate', detail: q.groupBy.length ? 'GROUP BY ' + q.groupBy.map((g) => exprText(g, ex.src)).join(', ') : 'whole result → 1 row', rows: ctxs.length, scanned: cur.length, ic: 'layers' });
    } else ctxs = cur.map((r) => mk(r));

    /* ---- projection ---- */
    const outCols = [];
    q.cols.forEach((c) => {
      if (c.star) {
        const list = c.table ? meta.order.filter((o) => o.a === c.table.toLowerCase()) : meta.order;
        if (c.table && !list.length) throw new SqlError(`Unknown table '${c.table}'`);
        if (!list.length) throw new SqlError('No tables used — SELECT * needs a FROM clause');
        list.forEach((o) => o.cols.forEach((col) => outCols.push({ name: col, get: (ctx) => { const r = ctx.j[o.a]; return r ? (r[col] === undefined ? null : r[col]) : null; }, src: { table: o.table, col } })));
      } else {
        const name = c.alias || (c.expr.k === 'col' ? c.expr.name : c.text);
        const srcInfo = c.expr.k === 'col' ? (() => { const a = c.expr.table ? c.expr.table.toLowerCase() : (meta.colIndex.get(c.expr.name.toLowerCase()) || [])[0]; const o = meta.order.find((x) => x.a === a); return o ? { table: o.table, col: meta.keys[a].get(c.expr.name.toLowerCase()) } : null; })() : null;
        outCols.push({ name, expr: c.expr, get: (ctx) => evaluate(c.expr, ctx), src: srcInfo });
      }
    });
    let out = ctxs.map((ctx) => {
      ctx.clause = 'field list';
      const vals = outCols.map((oc) => { const v = oc.get(ctx); return v && v.__iv ? null : v; });
      ctx.aliasVals = new Map(); outCols.forEach((oc, i) => { const k = oc.name.toLowerCase(); if (!ctx.aliasVals.has(k)) ctx.aliasVals.set(k, vals[i]); });
      return { vals, ctx };
    });

    if (q.having) {
      const before = out.length;
      out = out.filter((o) => { o.ctx.clause = 'having clause'; return truthy(evaluate(q.having, o.ctx)); });
      if (plan) plan.push({ op: 'Having', detail: exprText(q.having, ex.src), rows: out.length, scanned: before, ic: 'filter' });
    }
    if (q.distinct) {
      const before = out.length; const seen = new Set();
      out = out.filter((o) => { const k = JSON.stringify(o.vals.map((v) => (typeof v === 'string' ? v.toLowerCase() : v))); if (seen.has(k)) return false; seen.add(k); return true; });
      if (plan) plan.push({ op: 'Distinct', detail: 'remove duplicate rows', rows: out.length, scanned: before, ic: 'copy' });
    }
    if (q.orderBy.length) {
      const keys = out.map((o) => q.orderBy.map((ob) => {
        const e = ob.expr; o.ctx.clause = 'order clause';
        if (e.k === 'lit' && typeof e.v === 'number') { if (e.v < 1 || e.v > outCols.length) throw new SqlError(`Unknown column '${e.v}' in 'order clause'`); return o.vals[e.v - 1]; }
        if (e.k === 'col' && !e.table && o.ctx.aliasVals.has(e.name.toLowerCase())) return o.ctx.aliasVals.get(e.name.toLowerCase());
        return evaluate(e, o.ctx);
      }));
      const idx = out.map((_, i) => i);
      idx.sort((x, y) => { for (let k = 0; k < q.orderBy.length; k++) { const c = sortCmp(keys[x][k], keys[y][k]); if (c) return q.orderBy[k].desc ? -c : c; } return x - y; });
      out = idx.map((i) => out[i]);
      if (plan) plan.push({ op: 'Sort', detail: 'ORDER BY ' + q.orderBy.map((o) => exprText(o.expr, ex.src) + (o.desc ? ' DESC' : '')).join(', '), rows: out.length, ic: 'sort' });
    }
    if (q.limit != null || q.offset) {
      const before = out.length;
      out = out.slice(q.offset || 0, q.limit == null ? undefined : (q.offset || 0) + q.limit);
      if (plan) plan.push({ op: 'Limit', detail: `LIMIT ${q.limit}${q.offset ? ' OFFSET ' + q.offset : ''}`, rows: out.length, scanned: before, ic: 'cut' });
    }
    if (plan) plan.push({ op: 'Return rows', detail: outCols.length + ' column' + (outCols.length === 1 ? '' : 's') + ': ' + outCols.slice(0, 6).map((c) => c.name).join(', ') + (outCols.length > 6 ? '…' : ''), rows: out.length, ic: 'check', ms: performance.now() - T0 });
    return { columns: outCols.map((c) => c.name), rows: out.map((o) => o.vals), sources: outCols.map((c) => c.src), meta };
  }
  const norm = (v) => (isNull(v) ? null : typeof v === 'string' && isNaN(+v) ? v.toLowerCase() : num(v));
  const nullRow = (meta) => Object.fromEntries([...meta.aliases].map((a) => [a, null]));
  const fmtN = (n) => Number(n).toLocaleString('en-US');

  /* --------------------------- Data modification --------------------------- */
  function coerce(f, v) {
    if (isNull(v)) return null;
    if (v && v.__iv) throw new SqlError(`Invalid value for column '${f.key}'`);
    switch (f.type) {
      case 'pk': case 'fk': case 'int': { const n = num(v); if (typeof v === 'string' && v.trim() !== '' && isNaN(+v)) throw new SqlError(`Incorrect integer value: '${v}' for column '${f.key}'`); return Math.trunc(n); }
      case 'money': { if (typeof v === 'string' && isNaN(+v)) throw new SqlError(`Incorrect decimal value: '${v}' for column '${f.key}'`); return Math.round(num(v) * 100) / 100; }
      case 'date': { const d = toDate(v); if (!d) throw new SqlError(`Incorrect date value: '${v}' for column '${f.key}' (use 'YYYY-MM-DD')`); return fmtDate(d); }
      case 'datetime': { const d = toDate(v); if (!d) throw new SqlError(`Incorrect datetime value: '${v}' for column '${f.key}' (use 'YYYY-MM-DD HH:MM')`); return `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
      case 'time': { const m = /^(\d{1,2}):(\d{2})/.exec(String(v)); if (!m) throw new SqlError(`Incorrect time value: '${v}' for column '${f.key}'`); return `${pad(+m[1])}:${m[2]}`; }
      default: { const s = str(v); const max = f.type === 'select' ? 50 : f.type === 'phone' ? 30 : f.type === 'email' ? 120 : f.type === 'textarea' ? 65535 : 255; if (s.length > max) throw new SqlError(`Data too long for column '${f.key}' (max ${max} characters)`); return s; }
    }
  }
  function checkFk(t, f, v) {
    if (isNull(v) || f.type !== 'fk') return;
    if (!Store.get(f.ref, v)) throw new SqlError(`Cannot add or update a child row: a foreign key constraint fails (\`${DB_NAME}\`.\`${t}\`, FOREIGN KEY (\`${f.key}\`) REFERENCES \`${f.ref}\` (\`${SCHEMA[f.ref].pk}\`)) — ${f.ref} #${v} does not exist`);
  }
  function fieldOf(t, name) {
    const f = SCHEMA[t].fields.find((x) => x.key.toLowerCase() === String(name).toLowerCase());
    if (!f) throw new SqlError(`Unknown column '${name}' in 'field list' — \`${t}\` has: ${colsOf(t).join(', ')}`);
    return f;
  }

  async function execInsert(st, ex) {
    const t = tableName(st.table), s = SCHEMA[t];
    const cols = (st.cols || colsOf(t)).map((c) => fieldOf(t, c));
    let tuples;
    if (st.select) { const r = runQuery(st.select, null, ex, null); tuples = r.rows; }
    else tuples = st.rows.map((r) => r.map((e) => evaluate(e, { j: {}, meta: { aliases: new Set(), keys: {}, colIndex: new Map(), display: {} }, ex, clause: 'field list' })));
    const prepared = []; let nextId = Store.nextId(t); const usedIds = new Set();
    tuples.forEach((vals, i) => {
      if (vals.length !== cols.length) throw new SqlError(`Column count doesn't match value count at row ${i + 1}`);
      const row = {};
      cols.forEach((f, k) => (row[f.key] = coerce(f, vals[k])));
      if (isNull(row[s.pk])) row[s.pk] = nextId++;
      else { if (Store.get(t, row[s.pk]) || usedIds.has(row[s.pk])) throw new SqlError(`Duplicate entry '${row[s.pk]}' for key '${t}.PRIMARY'`); nextId = Math.max(nextId, row[s.pk] + 1); }
      usedIds.add(row[s.pk]);
      s.fields.forEach((f) => {
        if (!(f.key in row)) row[f.key] = f.default === 'now' ? (f.type === 'date' ? fmtDate(new Date()) : fmtDT(new Date()).slice(0, 16)) : f.default !== undefined ? f.default : null;
        if (f.required && isNull(row[f.key])) throw new SqlError(`Field '${f.key}' doesn't have a default value (it is NOT NULL)`);
        checkFk(t, f, row[f.key]);
      });
      prepared.push(row);
    });
    await Store.transaction(async () => { for (const r of prepared) await Store.insert(t, r); }, ex.statement);
    Sql._lastInsertId = prepared.length ? prepared[prepared.length - 1][s.pk] : 0;
    return { affected: prepared.length, insertId: Sql._lastInsertId, table: t };
  }

  function targetRows(st, ex) {
    const t = tableName(st.ref.name), alias = (st.ref.alias || t).toLowerCase();
    const meta = { aliases: new Set([alias]), keys: { [alias]: new Map(colsOf(t).map((c) => [c.toLowerCase(), c])) }, colIndex: new Map(colsOf(t).map((c) => [c.toLowerCase(), [alias]])), display: { [alias]: st.ref.alias || t }, order: [{ a: alias, cols: colsOf(t), table: t }] };
    const mk = (r) => ({ j: { [alias]: r }, meta, ex, clause: 'where clause' });
    let rows = Store.all(t).slice(); ex.scanned += rows.length;
    if (st.where) rows = rows.filter((r) => truthy(evaluate(st.where, mk(r))));
    if (st.orderBy.length) rows.sort((x, y) => { for (const o of st.orderBy) { const c = sortCmp(evaluate(o.expr, mk(x)), evaluate(o.expr, mk(y))); if (c) return o.desc ? -c : c; } return 0; });
    if (st.limit != null) rows = rows.slice(0, st.limit);
    return { t, rows, mk };
  }

  async function execUpdate(st, ex) {
    const { t, rows, mk } = targetRows(st, ex); const s = SCHEMA[t];
    const sets = st.sets.map((x) => ({ f: fieldOf(t, x.col), expr: x.expr }));
    if (sets.some((x) => x.f.type === 'pk')) throw new SqlError(`Changing the primary key \`${s.pk}\` is blocked: other tables reference it`);
    const patches = []; let changed = 0;
    for (const r of rows) {
      const patch = {}; let diff = false;
      sets.forEach(({ f, expr }) => { const v = coerce(f, evaluate(expr, Object.assign(mk(r), { clause: 'field list' }))); if (f.required && isNull(v)) throw new SqlError(`Column '${f.key}' cannot be null`); checkFk(t, f, v); patch[f.key] = v; if (String(r[f.key] ?? '') !== String(v ?? '')) diff = true; });
      patches.push([r[s.pk], patch]); if (diff) changed++;
    }
    await Store.transaction(async () => { for (const [id, p] of patches) await Store.update(t, id, p); }, ex.statement);
    return { affected: changed, matched: rows.length, table: t };
  }

  async function execDelete(st, ex) {
    const { t, rows } = targetRows(st, ex); const s = SCHEMA[t];
    const ids = new Set(rows.map((r) => +r[s.pk]));
    for (const id of ids) {
      const refs = Store.references(t, id).filter((x) => !(x.table === t && x.rows.every((r) => ids.has(+r[s.pk]))));
      if (refs.length) {
        const r0 = refs[0];
        const err = new SqlError(`Cannot delete or update a parent row: a foreign key constraint fails (\`${DB_NAME}\`.\`${r0.table}\`, FOREIGN KEY (\`${r0.field}\`) REFERENCES \`${t}\` (\`${s.pk}\`)) — ${t} #${id} is still used by ${r0.rows.length} ${r0.table} row${r0.rows.length === 1 ? '' : 's'}`);
        err.hint = `Delete the child rows first, e.g. DELETE FROM ${r0.table} WHERE ${r0.field} = ${id};`;
        throw err;
      }
    }
    await Store.transaction(async () => { for (const id of ids) await Store.remove(t, id); }, ex.statement);
    return { affected: ids.size, table: t };
  }

  /* ------------------------------ Metadata ------------------------------ */
  function describe(t) {
    t = tableName(t); const s = SCHEMA[t];
    return { columns: ['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], rows: s.fields.map((f) => [f.key, SQL_TYPE[f.type], f.type === 'pk' || f.required ? 'NO' : 'YES', f.type === 'pk' ? 'PRI' : f.type === 'fk' ? 'MUL' : '', f.default === 'now' ? 'CURRENT_TIMESTAMP' : f.default ?? null, f.type === 'pk' ? 'auto_increment' : ''] ) };
  }
  function ddl(t) {
    t = tableName(t); const s = SCHEMA[t];
    const lines = s.fields.map((f) => `  \`${f.key}\` ${SQL_TYPE[f.type].toUpperCase()}${f.type === 'pk' || f.required ? ' NOT NULL' : ''}${f.type === 'pk' ? ' AUTO_INCREMENT' : ''}${f.default === 'now' ? ' DEFAULT CURRENT_TIMESTAMP' : f.default !== undefined ? ` DEFAULT '${f.default}'` : ''}`);
    lines.push(`  PRIMARY KEY (\`${s.pk}\`)`);
    s.fields.filter((f) => f.type === 'fk').forEach((f) => lines.push(`  KEY \`idx_${t}_${f.key}\` (\`${f.key}\`)`));
    s.fields.filter((f) => f.type === 'fk').forEach((f) => lines.push(`  CONSTRAINT \`fk_${t}_${f.key}\` FOREIGN KEY (\`${f.key}\`) REFERENCES \`${f.ref}\` (\`${SCHEMA[f.ref].pk}\`)`));
    s.fields.filter((f) => f.type === 'select' && f.options).forEach((f) => lines.push(`  CONSTRAINT \`chk_${t}_${f.key}\` CHECK (\`${f.key}\` IN (${f.options.map((o) => `'${o.replace(/'/g, "''")}'`).join(', ')}))`));
    return `CREATE TABLE \`${t}\` (\n${lines.join(',\n')}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
  }

  /* ------------------------------- Public API ------------------------------- */
  async function execute(src, opts = {}) {
    const t0 = performance.now();
    const stmts = parse(src);
    if (!stmts.length) throw new SqlError('Query was empty');
    const results = [];
    for (const st of stmts) {
      const ex = { src, scanned: 0, calls: 0, subCache: new Map(), subRuns: 0, subHits: 0, correlated: new Set(), statement: st.text };
      const s0 = performance.now(); let r;
      try {
        switch (st.type) {
          case 'select': { const plan = opts.plan ? [] : null; const q = runQuery(st.q, null, ex, plan); r = { kind: 'rows', columns: q.columns, rows: q.rows, sources: q.sources, plan }; break; }
          case 'explain': { const plan = []; const q = runQuery(st.q, null, ex, plan); r = { kind: 'plan', plan, columns: q.columns, rows: q.rows, sources: q.sources }; break; }
          case 'insert': r = Object.assign({ kind: 'write', verb: 'INSERT' }, await execInsert(st, ex)); break;
          case 'update': r = Object.assign({ kind: 'write', verb: 'UPDATE' }, await execUpdate(st, ex)); break;
          case 'delete': r = Object.assign({ kind: 'write', verb: 'DELETE' }, await execDelete(st, ex)); break;
          case 'showTables': { let names = SCHEMA_ORDER.slice().sort((a, b) => a.localeCompare(b)); if (st.like) { const re = likeRe(st.like); names = names.filter((n) => re.test(n)); } r = { kind: 'rows', columns: [`Tables_in_${DB_NAME}`], rows: names.map((n) => [n]) }; break; }
          case 'showDatabases': r = { kind: 'rows', columns: ['Database'], rows: [['information_schema'], [DB_NAME]] }; break;
          case 'tableStatus': r = { kind: 'rows', columns: ['Name', 'Engine', 'Rows', 'Avg_row_length', 'Data_length', 'Auto_increment'], rows: SCHEMA_ORDER.map((t) => { const n = Store.count(t); const b = JSON.stringify(Store.all(t)).length; return [t, 'InnoDB', n, n ? Math.round(b / n) : 0, b, Store.nextId(t)]; }) }; break;
          case 'describe': r = Object.assign({ kind: 'rows' }, describe(st.table)); break;
          case 'showCreate': { const t = tableName(st.table); r = { kind: 'rows', columns: ['Table', 'Create Table'], rows: [[t, ddl(t)]], ddl: ddl(t) }; break; }
          case 'showIndex': { const t = tableName(st.table); const s = SCHEMA[t]; r = { kind: 'rows', columns: ['Table', 'Non_unique', 'Key_name', 'Column_name', 'Cardinality', 'Index_type'], rows: [[t, 0, 'PRIMARY', s.pk, Store.count(t), 'BTREE'], ...s.fields.filter((f) => f.type === 'fk').map((f) => [t, 1, `idx_${t}_${f.key}`, f.key, new Set(Store.all(t).map((x) => x[f.key])).size, 'BTREE'])] }; break; }
          case 'noop': r = { kind: 'msg', msg: st.msg }; break;
        }
      } catch (e) { e.statement = st.text; e.index = results.length; e.partial = results; if (e.pos === undefined || e.pos === null) e.pos = st.s; throw e; }
      r.ms = performance.now() - s0; r.text = st.text; r.type = st.type; r.scanned = ex.scanned; r.subRuns = ex.subRuns; r.subHits = ex.subHits; r.correlated = ex.correlated.size;
      if (r.kind === 'write') Sql._rowCount = r.affected;
      results.push(r);
    }
    return { results, ms: performance.now() - t0 };
  }

  /* --------------------------- Highlight & format --------------------------- */
  const FN_NAMES = new Set([...Object.keys(FN), ...AGG, 'CAST', 'CONVERT', 'TIMESTAMPDIFF', 'TIMESTAMPADD', 'EXTRACT']);
  const KW_SET = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'ASC', 'DESC', 'AND', 'OR', 'XOR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'REGEXP', 'RLIKE', 'BETWEEN', 'AS', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER', 'CROSS', 'ON', 'USING', 'DISTINCT', 'INSERT', 'INTO', 'VALUES', 'VALUE', 'UPDATE', 'SET', 'DELETE', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'EXISTS', 'TRUE', 'FALSE', 'UNION', 'ALL', 'SHOW', 'TABLES', 'DESCRIBE', 'EXPLAIN', 'COLUMNS', 'INTERVAL', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'INDEX', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'CONSTRAINT', 'DIV', 'MOD', 'SEPARATOR', 'NOT', 'DEFAULT', 'AUTO_INCREMENT', 'ENGINE', 'CHECK', 'INT', 'VARCHAR', 'DECIMAL', 'SIGNED', 'DATABASES', 'USE', 'BEGIN', 'COMMIT', 'ROLLBACK', 'START', 'TRANSACTION', 'CHARSET']);
  const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RE_HL = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^'\\]|\\[\s\S]|'')*'?|"(?:[^"\\]|\\[\s\S]|"")*"?)|(`[^`\n]*`?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_$]*)|(\s+)|([\s\S])/g;
  function highlight(src) {
    const tables = new Set(SCHEMA_ORDER.map((t) => t.toLowerCase()));
    let out = ''; RE_HL.lastIndex = 0; let m;
    while ((m = RE_HL.exec(src))) {
      const [all, com, s, bt, n, id, ws] = m;
      if (com) out += `<span class="sx-c">${escH(com)}</span>`;
      else if (s) out += `<span class="sx-s">${escH(s)}</span>`;
      else if (bt) out += `<span class="sx-i ${tables.has(bt.replace(/`/g, '').toLowerCase()) ? 'sx-t' : ''}">${escH(bt)}</span>`;
      else if (n) out += `<span class="sx-n">${n}</span>`;
      else if (id) {
        const u = id.toUpperCase(); const after = src.slice(RE_HL.lastIndex).match(/^\s*\(/);
        if (FN_NAMES.has(u) && after) out += `<span class="sx-f">${escH(id)}</span>`;
        else if (KW_SET.has(u)) out += `<span class="sx-k">${escH(id)}</span>`;
        else if (tables.has(id.toLowerCase())) out += `<span class="sx-t">${escH(id)}</span>`;
        else out += escH(id);
      } else if (ws) out += ws;
      else out += `<span class="sx-p">${escH(all)}</span>`;
    }
    return out;
  }
  const BREAK = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'UNION', 'UNION ALL', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN', 'JOIN', 'SET', 'VALUES', 'INSERT INTO', 'UPDATE', 'DELETE FROM'];
  function format(src) {
    let toks; try { toks = tokenize(src); } catch { return src; }
    const words = toks.filter((t) => t.t !== 'eof').map((t) => ({ t, txt: t.t === 'id' && !t.q && KW_SET.has(t.u) && !(FN_NAMES.has(t.u) && false) ? t.u : src.slice(t.s, t.e) }));
    let out = '', depth = 0, line = '', parenStack = [];
    const flush = (indent) => { if (line.trim()) out += (out ? '\n' : '') + line.replace(/\s+$/, ''); line = '  '.repeat(indent); };
    for (let i = 0; i < words.length; i++) {
      const w = words[i], T = w.t;
      const two = i + 1 < words.length ? w.txt + ' ' + words[i + 1].txt : '';
      const three = i + 2 < words.length ? two + ' ' + words[i + 2].txt : '';
      const sub = parenStack.length ? parenStack[parenStack.length - 1] : 0;
      let kw = null;
      if (T.t === 'id' && !T.q) { if (BREAK.includes(three.toUpperCase())) kw = 3; else if (BREAK.includes(two.toUpperCase())) kw = 2; else if (BREAK.includes(w.txt.toUpperCase()) && !(w.txt.toUpperCase() === 'SET' && false)) kw = 1; }
      if (kw && !(w.txt.toUpperCase() === 'SELECT' && i > 0 && words[i - 1].txt === '(' && false)) {
        if (w.txt.toUpperCase() === 'SELECT' && i > 0 && words[i - 1].txt === '(') { parenStack[parenStack.length - 1] = depth + 1; depth++; }
        flush(depth);
        line += words.slice(i, i + kw).map((x) => x.txt.toUpperCase()).join(' ') + ' '; i += kw - 1; continue;
      }
      if ((w.txt.toUpperCase() === 'AND' || w.txt.toUpperCase() === 'OR') && !inBetween(words, i)) { flush(depth + 1); line += w.txt + ' '; continue; }
      if (w.txt === '(') { parenStack.push(0); line = line.replace(/ $/, (i > 0 && words[i - 1].t.t === 'id' && FN_NAMES.has(words[i - 1].t.u)) ? '' : ' ') + '('; continue; }
      if (w.txt === ')') { const d = parenStack.pop(); if (d) { depth = d - 1; flush(depth); } line = line.replace(/ $/, '') + ') '; continue; }
      if (w.txt === ',') { line = line.replace(/ $/, '') + ', '; continue; }
      if (w.txt === '.') { line = line.replace(/ $/, '') + '.'; continue; }
      if (w.txt === ';') { line = line.replace(/ $/, '') + ';'; flush(0); out += '\n'; depth = 0; continue; }
      if (line.endsWith('.')) { line += w.txt + ' '; continue; }
      line += (T.t === 'id' && FN_NAMES.has(T.u) && words[i + 1] && words[i + 1].txt === '(' ? T.u : w.txt) + ' ';
    }
    flush(0);
    return out.replace(/\n{3,}/g, '\n\n').trim();
  }
  function inBetween(words, i) { for (let k = i - 1; k >= Math.max(0, i - 4); k--) { const u = words[k].txt.toUpperCase(); if (u === 'BETWEEN') return true; if (u === 'AND' || u === 'OR') return false; } return false; }

  /* Quote a JS value as a SQL literal */
  const lit = (v) => (v == null || v === '' ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

  const Sql = { execute, parse, tokenize, highlight, format, ddl, describe, lit, SqlError, SQL_TYPE, DB_NAME, KEYWORDS, FUNCTIONS: [...FN_NAMES].sort(), _lastInsertId: 0, _rowCount: 0, tableName };
  window.Sql = Sql;
})();
