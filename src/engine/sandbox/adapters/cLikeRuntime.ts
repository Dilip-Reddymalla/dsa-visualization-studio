export function createCLikeRuntime(logFn: (...args: unknown[]) => void) {
  const div = (a: number, b: number): number => {
    if (b === 0) throw new Error('Division by zero');
    return Math.trunc(a / b);
  };

  const code = (v: unknown): number => {
    if (typeof v === 'number') return v;
    const s = String(v);
    return s.length > 0 ? s.charCodeAt(0) : 0;
  };

  const defaultMap = <T = number>(defVal: T = 0 as unknown as T) =>
    new Proxy<Record<string, unknown>>(
      {},
      {
        get(t, p) {
          if (p === 'toJSON' || typeof p === 'symbol') return undefined;
          const k = String(p);
          return Object.prototype.hasOwnProperty.call(t, k) ? t[k] : defVal;
        },
      }
    );

  const compareItem = (a: unknown, b: unknown): number => {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    if (Array.isArray(a) && Array.isArray(b)) {
      const m = Math.min(a.length, b.length);
      for (let i = 0; i < m; i++) {
        const c = compareItem(a[i], b[i]);
        if (c !== 0) return c;
      }
      return a.length - b.length;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const ao = a as Record<string, unknown>;
      const bo = b as Record<string, unknown>;
      if ('first' in ao && 'first' in bo) {
        const c1 = compareItem(ao.first, bo.first);
        if (c1 !== 0) return c1;
        return compareItem(ao.second, bo.second);
      }
    }
    const sa = String(a);
    const sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  };

  class CppStack<T = unknown> {
    private items: T[] = [];
    get length() {
      return this.items.length;
    }
    size() {
      return this.items.length;
    }
    empty() {
      return this.items.length === 0;
    }
    isEmpty() {
      return this.items.length === 0;
    }
    push(x: T) {
      this.items.push(structuredClone(x));
      return x;
    }
    add(x: T) {
      return this.push(x);
    }
    pop() {
      return this.items.pop();
    }
    top() {
      return this.items[this.items.length - 1];
    }
    peek() {
      return this.top();
    }
    toJSON() {
      return this.items;
    }
  }

  class CppQueue<T = unknown> {
    private items: T[] = [];
    get length() {
      return this.items.length;
    }
    size() {
      return this.items.length;
    }
    empty() {
      return this.items.length === 0;
    }
    isEmpty() {
      return this.items.length === 0;
    }
    push(x: T) {
      this.items.push(structuredClone(x));
      return true;
    }
    add(x: T) {
      return this.push(x);
    }
    offer(x: T) {
      return this.push(x);
    }
    push_back(x: T) {
      return this.push(x);
    }
    addLast(x: T) {
      return this.push(x);
    }
    push_front(x: T) {
      this.items.unshift(structuredClone(x));
    }
    addFirst(x: T) {
      this.push_front(x);
    }
    pop() {
      return this.items.shift();
    }
    poll() {
      return this.items.shift();
    }
    pollFirst() {
      return this.items.shift();
    }
    pop_front() {
      return this.items.shift();
    }
    pollLast() {
      return this.items.pop();
    }
    pop_back() {
      return this.items.pop();
    }
    front() {
      return this.items[0];
    }
    peek() {
      return this.items[0];
    }
    peekFirst() {
      return this.items[0];
    }
    back() {
      return this.items[this.items.length - 1];
    }
    peekLast() {
      return this.items[this.items.length - 1];
    }
    toJSON() {
      return this.items;
    }
  }

  class CppPriorityQueue<T = unknown> {
    private heap: T[] = [];
    private cmp: (a: T, b: T) => number;

    constructor(isMin = false, customCmp?: (a: T, b: T) => number) {
      if (customCmp) {
        this.cmp = customCmp;
      } else {
        this.cmp = isMin
          ? (a, b) => compareItem(a, b)
          : (a, b) => compareItem(b, a);
      }
    }

    get length() {
      return this.heap.length;
    }
    size() {
      return this.heap.length;
    }
    empty() {
      return this.heap.length === 0;
    }
    isEmpty() {
      return this.heap.length === 0;
    }
    push(x: T) {
      this.heap.push(structuredClone(x));
      let i = this.heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.cmp(this.heap[i], this.heap[p]) < 0) {
          const tmp = this.heap[i];
          this.heap[i] = this.heap[p];
          this.heap[p] = tmp;
          i = p;
        } else break;
      }
      return true;
    }
    offer(x: T) {
      return this.push(x);
    }
    add(x: T) {
      return this.push(x);
    }
    top(): T | undefined {
      return this.heap[0];
    }
    peek(): T | undefined {
      return this.heap[0];
    }
    pop(): T | undefined {
      if (this.heap.length === 0) return undefined;
      const top = this.heap[0];
      const last = this.heap.pop()!;
      if (this.heap.length > 0) {
        this.heap[0] = last;
        let i = 0;
        const n = this.heap.length;
        while (true) {
          let best = i;
          const l = 2 * i + 1;
          const r = 2 * i + 2;
          if (l < n && this.cmp(this.heap[l], this.heap[best]) < 0) best = l;
          if (r < n && this.cmp(this.heap[r], this.heap[best]) < 0) best = r;
          if (best === i) break;
          const tmp = this.heap[i];
          this.heap[i] = this.heap[best];
          this.heap[best] = tmp;
          i = best;
        }
      }
      return top;
    }
    poll(): T | undefined {
      return this.pop();
    }
    toJSON() {
      return this.heap;
    }
  }

  class CppSet<T = unknown> extends Set<T> {
    get length() {
      return this.size;
    }
    insert(x: T) {
      return this.add(x);
    }
    erase(x: T) {
      return this.delete(x);
    }
    count(x: T) {
      return this.has(x) ? 1 : 0;
    }
    toJSON() {
      return Array.from(this);
    }
  }

  class JavaStringBuilder {
    private buf: string;
    constructor(init: unknown = '') {
      this.buf = init === undefined ? '' : String(init);
    }
    get length() {
      return this.buf.length;
    }
    append(v: unknown) {
      this.buf += String(v);
      return this;
    }
    charAt(i: number) {
      return this.buf[i];
    }
    setCharAt(i: number, ch: string) {
      this.buf = this.buf.slice(0, i) + ch + this.buf.slice(i + 1);
    }
    reverse() {
      this.buf = this.buf.split('').reverse().join('');
      return this;
    }
    toString() {
      return this.buf;
    }
  }

  const getOrDef = (m: unknown, k: unknown, defVal: unknown) => {
    if (m instanceof Map) return m.has(k) ? m.get(k) : defVal;
    if (m && typeof m === 'object') {
      const key = String(k);
      return Object.prototype.hasOwnProperty.call(m, key)
        ? (m as Record<string, unknown>)[key]
        : defVal;
    }
    return defVal;
  };

  const remove = (col: unknown, idxOrVal: unknown) => {
    if (Array.isArray(col) && typeof idxOrVal === 'number') {
      return col.splice(idxOrVal, 1)[0];
    }
    if (col instanceof Set) {
      return col.delete(idxOrVal);
    }
    if (col && typeof col === 'object') {
      const k = String(idxOrVal);
      const prev = (col as Record<string, unknown>)[k];
      delete (col as Record<string, unknown>)[k];
      return prev;
    }
    return undefined;
  };

  const sort = <T>(arr: T[], cmpOrDesc?: boolean | ((a: T, b: T) => number)): T[] => {
    if (typeof cmpOrDesc === 'function') {
      return arr.sort(cmpOrDesc);
    }
    return arr.sort((a, b) => (cmpOrDesc ? compareItem(b, a) : compareItem(a, b)));
  };

  const eq = (a: unknown, b: unknown): boolean => a === b;

  const formatTemplate = (fmt: string, ...args: unknown[]): string => {
    let idx = 0;
    return String(fmt).replace(/%(?:\.(\d+))?([dfsuxc%])/g, (m, prec, spec) => {
      if (spec === '%') return '%';
      const val = args[idx++];
      if (val === undefined) return m;
      if (spec === 'f' && prec !== undefined) return Number(val).toFixed(Number(prec));
      if (spec === 'd') return String(Math.trunc(Number(val)));
      return String(val);
    });
  };

  const printf = (fmt: string, ...args: unknown[]) => {
    logFn(formatTemplate(fmt, ...args).replace(/\\n$/g, ''));
  };

  const cloneVal = <T>(v: T): T =>
    v !== null && typeof v === 'object' ? structuredClone(v) : v;

  const substr = (s: unknown, pos: number, len?: number): string => {
    const str = String(s);
    const start = pos < 0 ? Math.max(0, str.length + pos) : pos;
    return len === undefined ? str.slice(start) : str.slice(start, start + Math.max(0, len));
  };

  const accumulate = (arr: unknown[], init = 0): number =>
    arr.reduce<number>((acc, v) => acc + Number(v), Number(init));

  const countVal = (arr: unknown[], target: unknown): number =>
    arr.reduce<number>((acc, v) => (v === target ? acc + 1 : acc), 0);

  const minVal = (arr: unknown[]): unknown => {
    if (arr.length === 0) return undefined;
    return arr.reduce((best, cur) => (compareItem(cur, best) < 0 ? cur : best), arr[0]);
  };

  const maxVal = (arr: unknown[]): unknown => {
    if (arr.length === 0) return undefined;
    return arr.reduce((best, cur) => (compareItem(cur, best) > 0 ? cur : best), arr[0]);
  };

  const lowerBound = (arr: unknown[], target: unknown): number => {
    let lo = 0;
    let hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (compareItem(arr[mid], target) < 0) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const upperBound = (arr: unknown[], target: unknown): number => {
    let lo = 0;
    let hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (compareItem(arr[mid], target) <= 0) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const computeIfAbsent = (
    m: unknown,
    k: unknown,
    factory: (key: unknown) => unknown
  ): unknown => {
    if (m instanceof Map) {
      if (!m.has(k)) m.set(k, factory(k));
      return m.get(k);
    }
    if (m && typeof m === 'object') {
      const rec = m as Record<string, unknown>;
      const key = String(k);
      if (!Object.prototype.hasOwnProperty.call(rec, key)) rec[key] = factory(k);
      return rec[key];
    }
    return factory(k);
  };

  const mergeMap = (
    m: unknown,
    k: unknown,
    val: unknown,
    remapper: (oldV: unknown, newV: unknown) => unknown
  ): unknown => {
    if (m instanceof Map) {
      const next = m.has(k) ? remapper(m.get(k), val) : val;
      if (next === null || next === undefined) m.delete(k);
      else m.set(k, next);
      return next;
    }
    if (m && typeof m === 'object') {
      const rec = m as Record<string, unknown>;
      const key = String(k);
      const next = Object.prototype.hasOwnProperty.call(rec, key)
        ? remapper(rec[key], val)
        : val;
      if (next === null || next === undefined) delete rec[key];
      else rec[key] = next;
      return next;
    }
    return val;
  };

  return {
    div,
    code,
    defaultMap,
    stack: () => new CppStack(),
    queue: () => new CppQueue(),
    pq: (isMin = false, cmp?: (a: unknown, b: unknown) => number) =>
      new CppPriorityQueue(isMin, cmp),
    set: () => new CppSet(),
    sb: (init?: unknown) => new JavaStringBuilder(init),
    getOrDef,
    remove,
    sort,
    eq,
    printf,
    format: (fmt: string, ...args: unknown[]) => formatTemplate(fmt, ...args),
    cloneVal,
    substr,
    accumulate,
    countVal,
    minVal,
    maxVal,
    lowerBound,
    upperBound,
    computeIfAbsent,
    mergeMap,
    isAlnum: (c: string) => /^[a-zA-Z0-9]$/.test(String(c)),
    isAlpha: (c: string) => /^[a-zA-Z]$/.test(String(c)),
    isDigit: (c: string) => /^[0-9]$/.test(String(c)),
  };
}
