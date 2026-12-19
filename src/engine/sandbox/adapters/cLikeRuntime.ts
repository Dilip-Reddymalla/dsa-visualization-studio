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
    push(x: T) {
      this.items.push(structuredClone(x));
    }
    pop() {
      return this.items.pop();
    }
    top() {
      return this.items[this.items.length - 1];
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
    push(x: T) {
      this.items.push(structuredClone(x));
    }
    pop() {
      return this.items.shift();
    }
    front() {
      return this.items[0];
    }
    back() {
      return this.items[this.items.length - 1];
    }
    toJSON() {
      return this.items;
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

  const eq = (a: unknown, b: unknown): boolean => a === b;

  const printf = (fmt: string, ...args: unknown[]) => {
    let idx = 0;
    const formatted = String(fmt).replace(/%(?:\.(\d+))?([dfsuxc%])/g, (m, prec, spec) => {
      if (spec === '%') return '%';
      const val = args[idx++];
      if (val === undefined) return m;
      if (spec === 'f' && prec !== undefined) return Number(val).toFixed(Number(prec));
      if (spec === 'd') return String(Math.trunc(Number(val)));
      return String(val);
    });
    logFn(formatted.replace(/\\n$/g, ''));
  };

  return {
    div,
    code,
    defaultMap,
    stack: () => new CppStack(),
    queue: () => new CppQueue(),
    set: () => new CppSet(),
    sb: (init?: unknown) => new JavaStringBuilder(init),
    getOrDef,
    remove,
    eq,
    printf,
  };
}
