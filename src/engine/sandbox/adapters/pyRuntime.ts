export function createPyRuntime(
  logFn: (...args: unknown[]) => void,
  flushLogFn: (...args: unknown[]) => void = logFn
) {
  const isTruthy = (v: unknown): boolean => {
    if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
    if (typeof v === 'number' && Number.isNaN(v)) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof Set || v instanceof Map) return v.size > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return true;
  };

  const eq = (a: unknown, b: unknown): boolean => {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!eq(a[i], b[i])) return false;
      }
      return true;
    }
    return false;
  };

  const mod = (a: number, b: number): number => {
    const r = a % b;
    return r === 0 ? 0 : (r < 0) !== (b < 0) ? r + b : r;
  };

  const floordiv = (a: number, b: number): number => Math.floor(a / b);

  const mul = (a: unknown, b: unknown): unknown => {
    if (typeof a === 'number' && typeof b === 'number') return a * b;
    if (typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, Math.trunc(b)));
    if (typeof a === 'number' && typeof b === 'string') return b.repeat(Math.max(0, Math.trunc(a)));
    if (Array.isArray(a) && typeof b === 'number') {
      const count = Math.max(0, Math.trunc(b));
      const out: unknown[] = [];
      for (let k = 0; k < count; k++) {
        for (const item of a) out.push(structuredClone(item));
      }
      return out;
    }
    if (typeof a === 'number' && Array.isArray(b)) {
      const count = Math.max(0, Math.trunc(a));
      const out: unknown[] = [];
      for (let k = 0; k < count; k++) {
        for (const item of b) out.push(structuredClone(item));
      }
      return out;
    }
    return Number(a) * Number(b);
  };

  const contains = (item: unknown, col: unknown): boolean => {
    if (Array.isArray(col)) return col.some((x) => eq(x, item));
    if (typeof col === 'string') return col.includes(String(item));
    if (col instanceof Set || col instanceof Map) return col.has(item);
    if (col && typeof col === 'object') {
      return Object.prototype.hasOwnProperty.call(col, String(item));
    }
    return false;
  };

  const idx = (col: unknown, i: unknown): unknown => {
    if (Array.isArray(col) || typeof col === 'string') {
      const n = Number(i);
      const k = n < 0 ? col.length + n : n;
      return col[k];
    }
    if (col instanceof Map) return col.get(i);
    if (col && typeof col === 'object') {
      return (col as Record<string, unknown>)[String(i)];
    }
    return undefined;
  };

  const setIdx = (col: unknown, i: unknown, val: unknown): unknown => {
    if (Array.isArray(col)) {
      const n = Number(i);
      const k = n < 0 ? col.length + n : n;
      col[k] = val;
      return val;
    }
    if (col instanceof Map) {
      col.set(i, val);
      return val;
    }
    if (col && typeof col === 'object') {
      (col as Record<string, unknown>)[String(i)] = val;
    }
    return val;
  };

  const slice = (
    col: unknown,
    start: number | null | undefined,
    stop: number | null | undefined,
    stepArg: number | null | undefined
  ): unknown => {
    const isStr = typeof col === 'string';
    const seq = isStr
      ? (col as string).split('')
      : Array.isArray(col)
        ? col
        : Array.from(col as Iterable<unknown>);
    const n = seq.length;
    const step = stepArg == null ? 1 : stepArg;
    if (step === 0) throw new Error('slice step cannot be zero');

    const clampIdx = (v: number, defVal: number, negMin: number) => {
      let x = v < 0 ? v + n : v;
      if (x < negMin) x = negMin;
      if (x > n) x = n;
      return Number.isNaN(x) ? defVal : x;
    };

    const s =
      start == null
        ? step > 0
          ? 0
          : n - 1
        : step > 0
          ? clampIdx(start, 0, 0)
          : Math.min(n - 1, start < 0 ? start + n : start);
    const e =
      stop == null
        ? step > 0
          ? n
          : -1
        : step > 0
          ? clampIdx(stop, n, 0)
          : Math.max(-1, stop < 0 ? stop + n : stop);

    const out: unknown[] = [];
    if (step > 0) {
      for (let i = s; i < e; i += step) out.push(seq[i]);
    } else {
      for (let i = s; i > e; i += step) out.push(seq[i]);
    }
    return isStr ? out.join('') : out;
  };

  const len = (x: unknown): number => {
    if (typeof x === 'string' || Array.isArray(x)) return x.length;
    if (x instanceof Set || x instanceof Map) return x.size;
    if (x && typeof x === 'object') return Object.keys(x).length;
    return 0;
  };

  const iterOf = (x: unknown): unknown[] => {
    if (Array.isArray(x)) return x;
    if (typeof x === 'string') return x.split('');
    if (x instanceof Set) return Array.from(x);
    if (x instanceof Map) return Array.from(x.keys());
    if (x && typeof x === 'object' && Symbol.iterator in (x as object)) {
      return Array.from(x as Iterable<unknown>);
    }
    if (x && typeof x === 'object') return Object.keys(x);
    return [];
  };

  const compareVals = (
    a: unknown,
    b: unknown,
    reverse = false,
    keyFn?: (v: unknown) => unknown
  ): number => {
    const ka = keyFn ? keyFn(a) : a;
    const kb = keyFn ? keyFn(b) : b;
    let c = 0;
    if (typeof ka === 'number' && typeof kb === 'number') {
      c = ka - kb;
    } else if (Array.isArray(ka) && Array.isArray(kb)) {
      const m = Math.min(ka.length, kb.length);
      for (let i = 0; i < m; i++) {
        c = compareVals(ka[i], kb[i]);
        if (c !== 0) break;
      }
      if (c === 0) c = ka.length - kb.length;
    } else {
      const sa = String(ka);
      const sb = String(kb);
      c = sa < sb ? -1 : sa > sb ? 1 : 0;
    }
    return reverse ? -c : c;
  };

  const sortList = (
    arr: unknown[],
    reverse = false,
    keyFn?: (v: unknown) => unknown
  ): unknown[] => {
    arr.sort((a, b) => compareVals(a, b, reverse, keyFn));
    return arr;
  };

  const sorted = (iter: unknown, ...rest: unknown[]): unknown[] => {
    let reverse = false;
    let keyFn: ((v: unknown) => unknown) | undefined;
    for (const r of rest) {
      if (r && typeof r === 'object' && '__pyKw' in (r as object)) {
        const kw = r as { reverse?: boolean; key?: (v: unknown) => unknown };
        if (kw.reverse !== undefined) reverse = Boolean(kw.reverse);
        if (kw.key !== undefined) keyFn = kw.key;
      } else if (typeof r === 'boolean') {
        reverse = r;
      } else if (typeof r === 'function') {
        keyFn = r as (v: unknown) => unknown;
      }
    }
    return sortList([...iterOf(iter)], reverse, keyFn);
  };

  const range = (startOrStop: number, stop?: number, step = 1): number[] => {
    const start = stop === undefined ? 0 : startOrStop;
    const end = stop === undefined ? startOrStop : stop;
    const out: number[] = [];
    if (step > 0) {
      for (let i = start; i < end; i += step) out.push(i);
    } else if (step < 0) {
      for (let i = start; i > end; i += step) out.push(i);
    }
    return out;
  };

  const enumerate = (iter: unknown, start = 0): Array<[number, unknown]> =>
    iterOf(iter).map((v, i) => [start + i, v]);

  const zip = (...iters: unknown[]): unknown[][] => {
    const arrs = iters.map(iterOf);
    const minLen = arrs.length === 0 ? 0 : Math.min(...arrs.map((a) => a.length));
    const out: unknown[][] = [];
    for (let i = 0; i < minLen; i++) {
      out.push(arrs.map((a) => a[i]));
    }
    return out;
  };

  const sum = (iter: unknown, start = 0): number =>
    iterOf(iter).reduce<number>((acc, v) => acc + Number(v), start);

  const min = (...args: unknown[]): unknown => {
    const items =
      args.length === 1 &&
      (Array.isArray(args[0]) || args[0] instanceof Set || typeof args[0] === 'string')
        ? iterOf(args[0])
        : args;
    if (items.length === 0) throw new Error('min() arg is an empty sequence');
    return items.reduce((best, cur) => (compareVals(cur, best) < 0 ? cur : best));
  };

  const max = (...args: unknown[]): unknown => {
    const items =
      args.length === 1 &&
      (Array.isArray(args[0]) || args[0] instanceof Set || typeof args[0] === 'string')
        ? iterOf(args[0])
        : args;
    if (items.length === 0) throw new Error('max() arg is an empty sequence');
    return items.reduce((best, cur) => (compareVals(cur, best) > 0 ? cur : best));
  };

  const dictGet = (d: unknown, k: unknown, defVal: unknown = null): unknown => {
    if (d instanceof Map) return d.has(k) ? d.get(k) : defVal;
    if (d && typeof d === 'object') {
      const key = String(k);
      return Object.prototype.hasOwnProperty.call(d, key)
        ? (d as Record<string, unknown>)[key]
        : defVal;
    }
    return defVal;
  };

  const dictItems = (d: unknown): Array<[unknown, unknown]> =>
    d instanceof Map ? Array.from(d.entries()) : Object.entries(d as Record<string, unknown>);

  const dictKeys = (d: unknown): unknown[] =>
    d instanceof Map ? Array.from(d.keys()) : Object.keys(d as Record<string, unknown>);

  const dictValues = (d: unknown): unknown[] =>
    d instanceof Map ? Array.from(d.values()) : Object.values(d as Record<string, unknown>);

  const methodCall = (target: unknown, name: string, args: unknown[]): unknown => {
    if (target instanceof Set) {
      if (name === 'add') return target.add(args[0]);
      if (name === 'remove' || name === 'discard') {
        target.delete(args[0]);
        return undefined;
      }
      if (name === 'clear') {
        target.clear();
        return undefined;
      }
    }
    if (Array.isArray(target)) {
      if (name === 'append') return target.push(args[0]);
      if (name === 'extend') {
        target.push(...iterOf(args[0]));
        return undefined;
      }
      if (name === 'pop') {
        if (args.length === 0) return target.pop();
        const i = Number(args[0]) < 0 ? target.length + Number(args[0]) : Number(args[0]);
        return target.splice(i, 1)[0];
      }
      if (name === 'insert') {
        target.splice(Number(args[0]), 0, args[1]);
        return undefined;
      }
      if (name === 'remove') {
        const i = target.findIndex((x) => eq(x, args[0]));
        if (i !== -1) target.splice(i, 1);
        return undefined;
      }
      if (name === 'sort') {
        const opts = (args[0] ?? {}) as { reverse?: boolean; key?: (v: unknown) => unknown };
        return sortList(target, Boolean(opts.reverse), opts.key);
      }
      if (name === 'clear') {
        target.length = 0;
        return undefined;
      }
      if (name === 'copy') return [...target];
      if (name === 'index') return target.findIndex((x) => eq(x, args[0]));
      if (name === 'count') return target.filter((x) => eq(x, args[0])).length;
    }
    if (typeof target === 'string') {
      if (name === 'lower') return target.toLowerCase();
      if (name === 'upper') return target.toUpperCase();
      if (name === 'strip') return target.trim();
      if (name === 'lstrip') return target.trimStart();
      if (name === 'rstrip') return target.trimEnd();
      if (name === 'startswith') return target.startsWith(String(args[0]));
      if (name === 'endswith') return target.endsWith(String(args[0]));
      if (name === 'split') {
        return args.length === 0 ? target.trim().split(/\s+/) : target.split(String(args[0]));
      }
      if (name === 'join') return iterOf(args[0]).join(target);
      if (name === 'isdigit') return /^\d+$/.test(target);
      if (name === 'isalpha') return /^[a-zA-Z]+$/.test(target);
      if (name === 'isalnum') return /^[a-zA-Z0-9]+$/.test(target);
      if (name === 'find') return target.indexOf(String(args[0]), Number(args[1] ?? 0));
      if (name === 'replace') return target.split(String(args[0])).join(String(args[1]));
      if (name === 'count') {
        const sub = String(args[0]);
        return sub ? target.split(sub).length - 1 : target.length + 1;
      }
    }
    if (target && typeof target === 'object') {
      const obj = target as Record<string, unknown>;
      if (typeof obj[name] === 'function') {
        return (obj[name] as (...a: unknown[]) => unknown).apply(target, args);
      }
      if (name === 'get') return dictGet(target, args[0], args[1] ?? null);
      if (name === 'items') return dictItems(target);
      if (name === 'keys') return dictKeys(target);
      if (name === 'values') return dictValues(target);
      if (name === 'pop') {
        const k = String(args[0]);
        if (k in obj) {
          const val = obj[k];
          delete obj[k];
          return val;
        }
        return args[1] ?? null;
      }
      if (name === 'update' && args[0] && typeof args[0] === 'object') {
        Object.assign(obj, args[0]);
        return undefined;
      }
    }
    throw new TypeError(`Object has no method '${name}'`);
  };

  class PyDeque extends Array<unknown> {
    constructor(init?: unknown) {
      super();
      if (init !== undefined) {
        for (const item of iterOf(init)) this.push(item);
      }
    }
    append(x: unknown) {
      return this.push(x);
    }
    appendleft(x: unknown) {
      return this.unshift(x);
    }
    popleft() {
      return this.shift();
    }
    peek() {
      return this[0];
    }
  }

  class PyOrderedDict extends Map<unknown, unknown> {
    move_to_end(key: unknown, last = true) {
      if (!this.has(key)) return;
      const val = this.get(key);
      if (last) {
        this.delete(key);
        this.set(key, val);
      } else {
        const entries = Array.from(this.entries()).filter(([k]) => !eq(k, key));
        this.clear();
        this.set(key, val);
        for (const [k, v] of entries) this.set(k, v);
      }
    }
    popitem(kwOrLast?: unknown) {
      const last =
        kwOrLast && typeof kwOrLast === 'object' && '__pyKw' in (kwOrLast as object)
          ? Boolean((kwOrLast as { last?: boolean }).last ?? true)
          : kwOrLast === undefined
            ? true
            : Boolean(kwOrLast);
      const entries = Array.from(this.entries());
      if (entries.length === 0) throw new Error('dictionary is empty');
      const target = last ? entries[entries.length - 1] : entries[0];
      this.delete(target[0]);
      return target;
    }
  }

  const heapqMod = {
    heapify: (heap: unknown[]) => {
      heap.sort((a, b) => compareVals(a, b));
      return heap;
    },
    heappush: (heap: unknown[], item: unknown) => {
      heap.push(item);
      let idxCur = heap.length - 1;
      while (idxCur > 0) {
        const parent = (idxCur - 1) >> 1;
        if (compareVals(heap[idxCur], heap[parent]) < 0) {
          const tmp = heap[idxCur];
          heap[idxCur] = heap[parent];
          heap[parent] = tmp;
          idxCur = parent;
        } else break;
      }
    },
    heappop: (heap: unknown[]) => {
      if (heap.length === 0) throw new Error('index out of range');
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let idxCur = 0;
        const n = heap.length;
        while (true) {
          let best = idxCur;
          const l = 2 * idxCur + 1;
          const r = 2 * idxCur + 2;
          if (l < n && compareVals(heap[l], heap[best]) < 0) best = l;
          if (r < n && compareVals(heap[r], heap[best]) < 0) best = r;
          if (best === idxCur) break;
          const tmp = heap[idxCur];
          heap[idxCur] = heap[best];
          heap[best] = tmp;
          idxCur = best;
        }
      }
      return top;
    },
  };

  let printBuffer = '';
  const print = (...args: unknown[]) => {
    let sep = ' ';
    let end = '\n';
    const vals: unknown[] = [];
    for (const a of args) {
      if (a && typeof a === 'object' && '__pyKw' in (a as object)) {
        const kw = a as { sep?: string; end?: string };
        if (kw.sep !== undefined) sep = kw.sep;
        if (kw.end !== undefined) end = kw.end;
      } else {
        vals.push(a);
      }
    }
    const text = vals.map((v) => (typeof v === 'string' ? v : JSON.stringify(v) ?? String(v))).join(sep);
    if (end === '\n') {
      logFn(printBuffer + text);
      printBuffer = '';
    } else {
      printBuffer += text + end;
    }
  };
  const flushPrint = () => {
    if (printBuffer) {
      flushLogFn(printBuffer);
      printBuffer = '';
    }
  };

  const gcd = (a: number, b: number): number => {
    a = Math.abs(Math.trunc(a));
    b = Math.abs(Math.trunc(b));
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a;
  };

  const mathMod = {
    inf: Infinity,
    nan: NaN,
    pi: Math.PI,
    e: Math.E,
    floor: Math.floor,
    ceil: Math.ceil,
    sqrt: Math.sqrt,
    pow: Math.pow,
    abs: Math.abs,
    fabs: Math.abs,
    log: Math.log,
    log2: Math.log2,
    log10: Math.log10,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    trunc: Math.trunc,
    isinf: (x: number) => !Number.isFinite(x) && !Number.isNaN(x),
    isnan: Number.isNaN,
    gcd,
    lcm: (a: number, b: number) => (a === 0 || b === 0 ? 0 : Math.abs((a * b) / gcd(a, b))),
    factorial: (n: number) => {
      let r = 1;
      for (let i = 2; i <= n; i++) r *= i;
      return r;
    },
    comb: (n: number, k: number) => {
      if (k < 0 || k > n) return 0;
      k = Math.min(k, n - k);
      let r = 1;
      for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
      return Math.round(r);
    },
  };

  const pyInt = (x: unknown) =>
    typeof x === 'boolean' ? (x ? 1 : 0) : Math.trunc(Number(x));
  const pyFloat = (x: unknown) => {
    if (typeof x === 'string') {
      const s = x.trim().toLowerCase();
      if (s === 'inf' || s === '+inf' || s === 'infinity') return Infinity;
      if (s === '-inf' || s === '-infinity') return -Infinity;
    }
    return Number(x);
  };
  const pySetCtor = (x?: unknown) => new Set(x === undefined ? [] : iterOf(x));
  const pyListCtor = (x?: unknown) => (x === undefined ? [] : iterOf(x));

  const createDefaultDict = (factory?: unknown) =>
    new Proxy<Record<string, unknown>>(
      {},
      {
        get(t, p) {
          if (p === 'toJSON' || typeof p === 'symbol') return undefined;
          const k = String(p);
          if (!(k in t)) {
            if (factory === pyInt) t[k] = 0;
            else if (factory === pySetCtor) t[k] = new Set();
            else if (typeof factory === 'function') t[k] = (factory as () => unknown)();
            else t[k] = [];
          }
          return t[k];
        },
      }
    );

  const createOrderedDict = () => new PyOrderedDict();

  return {
    isTruthy,
    eq,
    neq: (a: unknown, b: unknown) => !eq(a, b),
    mod,
    floordiv,
    mul,
    in: contains,
    notIn: (item: unknown, col: unknown) => !contains(item, col),
    idx,
    setIdx,
    slice,
    len,
    iterOf,
    sortList,
    sorted,
    range,
    enumerate,
    zip,
    sum,
    min,
    max,
    methodCall,
    deque: (init?: unknown) => new PyDeque(init),
    OrderedDict: createOrderedDict,
    defaultdict: createDefaultDict,
    Counter: (init?: unknown) => {
      const m: Record<string, number> = {};
      if (init !== undefined) {
        for (const x of iterOf(init)) {
          const k = String(x);
          m[k] = (m[k] ?? 0) + 1;
        }
      }
      return m;
    },
    print,
    flushPrint,
    math: mathMod,
    heapq: heapqMod,
    builtins: {
      len,
      range,
      enumerate,
      zip,
      sum,
      min,
      max,
      sorted,
      reversed: (x: unknown) => [...iterOf(x)].reverse(),
      any: (x: unknown) => iterOf(x).some(isTruthy),
      all: (x: unknown) => iterOf(x).every(isTruthy),
      abs: Math.abs,
      pow: Math.pow,
      round: (x: number, d = 0) => (d === 0 ? Math.round(x) : Number(x.toFixed(d))),
      int: pyInt,
      float: pyFloat,
      str: (x: unknown) =>
        x === null || x === undefined
          ? 'None'
          : x === true
            ? 'True'
            : x === false
              ? 'False'
              : Array.isArray(x)
                ? JSON.stringify(x)
                : String(x),
      bool: isTruthy,
      list: pyListCtor,
      set: pySetCtor,
      dict: (x?: unknown) =>
        x && typeof x === 'object' ? { ...(x as Record<string, unknown>) } : {},
      tuple: (x?: unknown) => (x === undefined ? [] : iterOf(x)),
      ord: (c: string) => String(c).charCodeAt(0),
      chr: (n: number) => String.fromCharCode(Number(n)),
      print,
      deque: (init?: unknown) => new PyDeque(init),
      OrderedDict: createOrderedDict,
      defaultdict: createDefaultDict,
      heapify: heapqMod.heapify,
      heappush: heapqMod.heappush,
      heappop: heapqMod.heappop,
      Counter: (init?: unknown) => {
        const m: Record<string, number> = {};
        if (init !== undefined) {
          for (const x of iterOf(init)) {
            const k = String(x);
            m[k] = (m[k] ?? 0) + 1;
          }
        }
        return m;
      },
    },
  };
}
