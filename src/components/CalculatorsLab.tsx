import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Calculator,
  Delete,
  History,
  RotateCcw,
  Trash2,
} from 'lucide-react';

interface CalculatorsLabProps {
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

type CalcMode = 'scientific' | 'commercial';
type AngleMode = 'DEG' | 'RAD';
type CommercialToolTab = 'interest' | 'profit' | 'emi' | 'discount_gst' | 'depreciation';

interface TapeEntry {
  id: string;
  label?: string;
  expression: string;
  result: string;
}

/* ------------------------------------------------------------------
   Safe Recursive-Descent Scientific Expression Evaluator (no eval)
------------------------------------------------------------------ */
type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || n > 170) throw new Error('Domain error');
  if (Math.abs(n - Math.round(n)) > 1e-10) throw new Error('Integer required');
  let res = 1;
  for (let i = 2; i <= Math.round(n); i++) res *= i;
  return res;
}

function tokenizeExpression(input: string): Token[] {
  const src = input
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '');

  const raw: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < src.length && ((src[i] >= '0' && src[i] <= '9') || src[i] === '.')) {
        if (src[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Invalid number');
        numStr += src[i++];
      }
      // Scientific notation e.g. 1.5E-3
      if (i < src.length && (src[i] === 'E' || src[i] === 'e') && /[+\-0-9]/.test(src[i + 1] || '')) {
        const save = i;
        let expStr = src[i++];
        if (src[i] === '+' || src[i] === '-') expStr += src[i++];
        if (src[i] >= '0' && src[i] <= '9') {
          while (i < src.length && src[i] >= '0' && src[i] <= '9') expStr += src[i++];
          numStr += expStr;
        } else {
          i = save;
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error('Invalid number');
      raw.push({ type: 'num', value: val });
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      let id = '';
      while (i < src.length && ((src[i] >= 'a' && src[i] <= 'z') || (src[i] >= 'A' && src[i] <= 'Z'))) {
        id += src[i++].toLowerCase();
      }
      raw.push({ type: 'id', value: id });
      continue;
    }
    if (ch === '(') {
      raw.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      raw.push({ type: 'rparen' });
      i++;
      continue;
    }
    if ('+-*/^!%'.includes(ch)) {
      raw.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }

  // Insert implicit multiplication (e.g. 2pi, 2(3+4), (2)(3), 2sin(30))
  const out: Token[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const curr = raw[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'op' && (prev.value === '!' || prev.value === '%')) ||
        (prev.type === 'id' && (prev.value === 'pi' || prev.value === 'e' || prev.value === 'ans'));
      const currStartsValue =
        curr.type === 'num' || curr.type === 'lparen' || curr.type === 'id';
      if (prevEndsValue && currStartsValue) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(curr);
  }
  return out;
}

function evaluateScientific(expr: string, angleMode: AngleMode, lastAns: number): number {
  const tokens = tokenizeExpression(expr);
  if (tokens.length === 0) throw new Error('Empty expression');

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  const toRad = (x: number) => (angleMode === 'DEG' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '+' || (peek() as { value: string }).value === '-')) {
      const op = (consume() as { value: string }).value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parseUnary();
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '*' || (peek() as { value: string }).value === '/')) {
      const op = (consume() as { value: string }).value;
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    if (peek()?.type === 'op') {
      const op = (peek() as { value: string }).value;
      if (op === '+') {
        consume();
        return parseUnary();
      }
      if (op === '-') {
        consume();
        return -parseUnary();
      }
    }
    return parsePower();
  };

  const parsePower = (): number => {
    const base = parsePostfix();
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exp = parseUnary();
      const res = Math.pow(base, exp);
      if (!Number.isFinite(res)) throw new Error('Math error');
      return res;
    }
    return base;
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (peek()?.type === 'op') {
      const op = (peek() as { value: string }).value;
      if (op === '!') {
        consume();
        val = factorial(val);
      } else if (op === '%') {
        consume();
        val /= 100;
      } else {
        break;
      }
    }
    return val;
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Incomplete expression');
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (tok.type === 'lparen') {
      consume();
      const val = parseAddSub();
      if (peek()?.type !== 'rparen') throw new Error('Missing closing )');
      consume();
      return val;
    }
    if (tok.type === 'id') {
      consume();
      const name = tok.value;
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (name === 'ans') return lastAns;

      let arg: number;
      if (peek()?.type === 'lparen') {
        consume();
        arg = parseAddSub();
        if (peek()?.type !== 'rparen') throw new Error('Missing closing )');
        consume();
      } else {
        arg = parseUnary();
      }

      switch (name) {
        case 'sin': {
          const r = Math.sin(toRad(arg));
          return Math.abs(r) < 1e-12 ? 0 : r;
        }
        case 'cos': {
          const r = Math.cos(toRad(arg));
          return Math.abs(r) < 1e-12 ? 0 : r;
        }
        case 'tan': {
          if (angleMode === 'DEG' && Math.abs(((arg % 180) + 180) % 180 - 90) < 1e-9) {
            throw new Error('Undefined');
          }
          const r = Math.tan(toRad(arg));
          if (!Number.isFinite(r) || Math.abs(r) > 1e12) throw new Error('Undefined');
          return Math.abs(r) < 1e-12 ? 0 : r;
        }
        case 'asin':
          if (arg < -1 || arg > 1) throw new Error('Domain error');
          return fromRad(Math.asin(arg));
        case 'acos':
          if (arg < -1 || arg > 1) throw new Error('Domain error');
          return fromRad(Math.acos(arg));
        case 'atan':
          return fromRad(Math.atan(arg));
        case 'log':
          if (arg <= 0) throw new Error('Domain error');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Domain error');
          return Math.log(arg);
        case 'sqrt':
          if (arg < 0) throw new Error('Domain error');
          return Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'exp':
          return Math.exp(arg);
        default:
          throw new Error(`Unknown function "${name}"`);
      }
    }
    throw new Error('Syntax error');
  };

  const result = parseAddSub();
  if (pos < tokens.length) throw new Error('Unexpected trailing input');
  if (!Number.isFinite(result)) throw new Error('Math error');
  return result;
}

function formatNumber(val: number, maxDecimals = 10): string {
  if (!Number.isFinite(val)) return 'Error';
  if (Object.is(val, -0) || Math.abs(val) < 1e-14) return '0';
  if (Math.abs(val) >= 1e12 || (Math.abs(val) > 0 && Math.abs(val) < 1e-7)) {
    return val.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const rounded = Number(val.toFixed(maxDecimals));
  return rounded.toString();
}

function formatMoney(val: number): string {
  if (!Number.isFinite(val)) return '0.00';
  return val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ------------------------------------------------------------------
   Component
------------------------------------------------------------------ */
export function CalculatorsLab({ onNotify }: CalculatorsLabProps) {
  const [calcMode, setCalcMode] = useState<CalcMode>('scientific');
  const containerRef = useRef<HTMLDivElement>(null);

  // ---------- Scientific Calculator State ----------
  const [sciExpr, setSciExpr] = useState('');
  const [sciResult, setSciResult] = useState('0');
  const [sciError, setSciError] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [sciLastAns, setSciLastAns] = useState(0);
  const [sciMemory, setSciMemory] = useState(0);
  const [sciShift, setSciShift] = useState(false);
  const [sciHistory, setSciHistory] = useState<TapeEntry[]>([]);
  const [justEvaluated, setJustEvaluated] = useState(false);

  // ---------- Commercial Calculator State ----------
  const [comDisplay, setComDisplay] = useState('0');
  const [comPending, setComPending] = useState<number | null>(null);
  const [comOp, setComOp] = useState<'+' | '-' | '*' | '/' | null>(null);
  const [comFresh, setComFresh] = useState(true);
  const [comMemory, setComMemory] = useState(0);
  const [comGrandTotal, setComGrandTotal] = useState(0);
  const [gstRate, setGstRate] = useState<number>(18);
  const [comTape, setComTape] = useState<TapeEntry[]>([]);
  const [comToolTab, setComToolTab] = useState<CommercialToolTab>('interest');

  // Commercial Tool inputs
  const [principal, setPrincipal] = useState('10000');
  const [rate, setRate] = useState('8');
  const [timeYears, setTimeYears] = useState('3');
  const [compFreq, setCompFreq] = useState<'1' | '2' | '4' | '12'>('1');

  const [costPrice, setCostPrice] = useState('800');
  const [sellingPrice, setSellingPrice] = useState('1000');

  const [emiPrincipal, setEmiPrincipal] = useState('500000');
  const [emiRate, setEmiRate] = useState('9');
  const [emiMonths, setEmiMonths] = useState('60');

  const [mrp, setMrp] = useState('2500');
  const [discountPct, setDiscountPct] = useState('10');
  const [toolGstPct, setToolGstPct] = useState('18');

  const [assetCost, setAssetCost] = useState('100000');
  const [salvageValue, setSalvageValue] = useState('10000');
  const [usefulLife, setUsefulLife] = useState('5');

  const appendSci = (token: string, isOperator = false) => {
    setSciError(null);
    setSciExpr((prev) => {
      if (justEvaluated && !isOperator && prev === '') {
        return token;
      }
      if (justEvaluated && isOperator) {
        const base =
          sciResult.startsWith('-') && token.startsWith('^') ? `(${sciResult})` : sciResult;
        return `${base}${token}`;
      }
      return `${prev}${token}`;
    });
    setJustEvaluated(false);
  };

  const evaluateSci = () => {
    const target = sciExpr.trim();
    if (!target) return;
    try {
      const value = evaluateScientific(target, angleMode, sciLastAns);
      const formatted = formatNumber(value);
      setSciResult(formatted);
      setSciLastAns(value);
      setSciError(null);
      setSciHistory((prev) => [
        { id: `sh-${Date.now()}`, label: angleMode, expression: target, result: formatted },
        ...prev.slice(0, 19),
      ]);
      setSciExpr('');
      setJustEvaluated(true);
    } catch (err) {
      setSciError(err instanceof Error ? err.message : 'Syntax error');
    }
  };

  const handleSciBackspace = () => {
    setSciError(null);
    setSciExpr((prev) => prev.slice(0, -1));
  };

  const handleSciClear = () => {
    setSciExpr('');
    setSciResult('0');
    setSciError(null);
    setJustEvaluated(false);
  };

  const handleSciMemory = (action: 'MC' | 'MR' | 'M+' | 'M-') => {
    const parsedResult = Number(sciResult);
    const current = Number.isFinite(parsedResult) ? parsedResult : sciLastAns;
    let val = current;
    if (sciExpr.trim()) {
      try {
        val = evaluateScientific(sciExpr, angleMode, sciLastAns);
      } catch {
        setSciError('Cannot store invalid expression');
        return;
      }
    }
    if (action === 'MC') setSciMemory(0);
    if (action === 'MR') appendSci(formatNumber(sciMemory));
    if (action === 'M+') setSciMemory((m) => m + val);
    if (action === 'M-') setSciMemory((m) => m - val);
  };

  // Commercial keypad handlers
  const comValue = Number(comDisplay);

  const pushTape = (expression: string, result: number, label?: string) => {
    setComTape((prev) => [
      { id: `ct-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, label, expression, result: formatNumber(result, 4) },
      ...prev.slice(0, 29),
    ]);
  };

  const handleComDigit = (d: string) => {
    const reset = comFresh || comDisplay === '0' || comDisplay === 'Error';
    if (reset) {
      setComFresh(false);
      setComDisplay(d === '00' ? '0' : d);
      return;
    }
    setComDisplay((prev) => {
      if (prev.replace(/[^0-9]/g, '').length >= 14) return prev;
      return `${prev}${d}`;
    });
  };

  const handleComDot = () => {
    if (comFresh || comDisplay === 'Error') {
      setComDisplay('0.');
      setComFresh(false);
      return;
    }
    if (!comDisplay.includes('.')) setComDisplay(`${comDisplay}.`);
  };

  const computeBinary = (a: number, b: number, op: '+' | '-' | '*' | '/'): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        if (b === 0) throw new Error('Division by zero');
        return a / b;
    }
  };

  const handleComOperator = (nextOp: '+' | '-' | '*' | '/') => {
    if (comDisplay === 'Error') return;
    if (comPending !== null && comOp && !comFresh) {
      try {
        const res = computeBinary(comPending, comValue, comOp);
        setComPending(res);
        setComDisplay(formatNumber(res, 4));
        const sym = comOp === '*' ? '×' : comOp === '/' ? '÷' : comOp;
        pushTape(`${formatNumber(comPending, 4)} ${sym} ${formatNumber(comValue, 4)}`, res);
      } catch {
        setComDisplay('Error');
        setComPending(null);
        setComOp(null);
        setComFresh(true);
        return;
      }
    } else {
      setComPending(comValue);
    }
    setComOp(nextOp);
    setComFresh(true);
  };

  const handleComEquals = () => {
    if (comPending === null || !comOp) {
      if (Number.isFinite(comValue)) {
        setComGrandTotal((gt) => gt + comValue);
      }
      setComFresh(true);
      return;
    }
    try {
      const res = computeBinary(comPending, comValue, comOp);
      const sym = comOp === '*' ? '×' : comOp === '/' ? '÷' : comOp;
      pushTape(`${formatNumber(comPending, 4)} ${sym} ${formatNumber(comValue, 4)}`, res, '=');
      setComDisplay(formatNumber(res, 4));
      setComGrandTotal((gt) => gt + res);
      setComPending(null);
      setComOp(null);
      setComFresh(true);
    } catch {
      setComDisplay('Error');
      setComPending(null);
      setComOp(null);
      setComFresh(true);
    }
  };

  const handleComPercent = () => {
    if (comDisplay === 'Error') return;
    if (comPending !== null && comOp) {
      const pctVal =
        comOp === '+' || comOp === '-'
          ? (comPending * comValue) / 100
          : comValue / 100;
      setComDisplay(formatNumber(pctVal, 4));
      setComFresh(false);
    } else {
      const res = comValue / 100;
      pushTape(`${formatNumber(comValue, 4)}%`, res, '%');
      setComDisplay(formatNumber(res, 6));
      setComFresh(true);
    }
  };

  const handleComMarkup = () => {
    // Business MU: Cost ÷ (1 - margin%) when operator is * or +, or markup from pending
    if (comDisplay === 'Error') return;
    if (comPending !== null && comOp === '*') {
      // Price selling at margin % = Cost / (1 - r/100)
      if (comValue >= 100) {
        setComDisplay('Error');
        setComFresh(true);
        return;
      }
      const res = comPending / (1 - comValue / 100);
      pushTape(`${formatNumber(comPending, 2)} MU ${comValue}%`, res, 'MU');
      setComDisplay(formatNumber(res, 2));
      setComPending(null);
      setComOp(null);
      setComFresh(true);
    } else if (comPending !== null && comOp === '-') {
      // Mark-up % on cost = (SP - CP) / CP * 100
      if (comValue === 0) {
        setComDisplay('Error');
        setComFresh(true);
        return;
      }
      const res = ((comPending - comValue) / comValue) * 100;
      pushTape(`(${formatNumber(comPending, 2)} − ${formatNumber(comValue, 2)}) ÷ ${formatNumber(comValue, 2)}`, res, 'MU%');
      setComDisplay(formatNumber(res, 2));
      setComPending(null);
      setComOp(null);
      setComFresh(true);
    } else {
      const res = comValue / (1 - 0.2);
      pushTape(`${formatNumber(comValue, 2)} MU 20%`, res, 'MU');
      setComDisplay(formatNumber(res, 2));
      setComFresh(true);
    }
  };

  const handleComGst = (add: boolean) => {
    if (!Number.isFinite(comValue) || comDisplay === 'Error') return;
    if (add) {
      const tax = (comValue * gstRate) / 100;
      const total = comValue + tax;
      pushTape(
        `${formatMoney(comValue)} + ${gstRate}% GST (Tax ${formatMoney(tax)})`,
        total,
        `+GST`
      );
      setComDisplay(formatNumber(total, 2));
      setComGrandTotal((gt) => gt + total);
    } else {
      const base = comValue / (1 + gstRate / 100);
      const tax = comValue - base;
      pushTape(
        `${formatMoney(comValue)} − ${gstRate}% GST (Tax ${formatMoney(tax)})`,
        base,
        `−GST`
      );
      setComDisplay(formatNumber(base, 2));
    }
    setComPending(null);
    setComOp(null);
    setComFresh(true);
  };

  const handleComMemory = (action: 'MC' | 'MR' | 'M+' | 'M-') => {
    if (action === 'MC') setComMemory(0);
    if (action === 'MR') {
      setComDisplay(formatNumber(comMemory, 4));
      setComFresh(true);
    }
    if (action === 'M+' && Number.isFinite(comValue)) setComMemory((m) => m + comValue);
    if (action === 'M-' && Number.isFinite(comValue)) setComMemory((m) => m - comValue);
  };

  // Keyboard support for both calculators
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (calcMode === 'scientific') {
        if (/^[0-9.]$/.test(e.key)) {
          e.preventDefault();
          appendSci(e.key);
        } else if ('+-*/^()%!'.includes(e.key)) {
          e.preventDefault();
          const sym = e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key;
          appendSci(sym, '+-*/^'.includes(e.key));
        } else if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          evaluateSci();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          handleSciBackspace();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          handleSciClear();
        }
      } else {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          handleComDigit(e.key);
        } else if (e.key === '.') {
          e.preventDefault();
          handleComDot();
        } else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
          e.preventDefault();
          handleComOperator(e.key);
        } else if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          handleComEquals();
        } else if (e.key === '%') {
          e.preventDefault();
          handleComPercent();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          setComDisplay((p) =>
            comFresh || p.length <= 1 || (p.startsWith('-') && p.length === 2)
              ? '0'
              : p.slice(0, -1)
          );
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setComDisplay('0');
          setComPending(null);
          setComOp(null);
          setComFresh(true);
        }
      }
    };
    node.addEventListener('keydown', onKeyDown);
    return () => node.removeEventListener('keydown', onKeyDown);
  });

  // Commercial Formula Calculations
  const interestStats = useMemo(() => {
    const P = Math.max(0, Number(principal) || 0);
    const R = Math.max(0, Number(rate) || 0);
    const T = Math.max(0, Number(timeYears) || 0);
    const n = Math.max(1, Number(compFreq) || 1);
    const si = (P * R * T) / 100;
    const ciAmount = P * Math.pow(1 + R / (100 * n), n * T);
    const ci = ciAmount - P;
    return { si, siAmount: P + si, ci, ciAmount };
  }, [principal, rate, timeYears, compFreq]);

  const profitStats = useMemo(() => {
    const cp = Math.max(0, Number(costPrice) || 0);
    const sp = Math.max(0, Number(sellingPrice) || 0);
    const diff = sp - cp;
    const pctOnCost = cp > 0 ? (diff / cp) * 100 : 0;
    const pctOnSales = sp > 0 ? (diff / sp) * 100 : 0;
    return { diff, isProfit: diff >= 0, pctOnCost, pctOnSales };
  }, [costPrice, sellingPrice]);

  const emiStats = useMemo(() => {
    const P = Math.max(0, Number(emiPrincipal) || 0);
    const r = (Math.max(0, Number(emiRate) || 0)) / 1200;
    const n = Math.max(1, Math.round(Number(emiMonths) || 1));
    if (P <= 0) return { emi: 0, totalPayable: 0, totalInterest: 0 };
    const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayable = emi * n;
    return { emi, totalPayable, totalInterest: totalPayable - P };
  }, [emiPrincipal, emiRate, emiMonths]);

  const discountGstStats = useMemo(() => {
    const price = Math.max(0, Number(mrp) || 0);
    const disc = Math.max(0, Math.min(100, Number(discountPct) || 0));
    const g = Math.max(0, Math.min(100, Number(toolGstPct) || 0));
    const discAmt = (price * disc) / 100;
    const taxable = price - discAmt;
    const gstAmt = (taxable * g) / 100;
    return { discAmt, taxable, cgst: gstAmt / 2, sgst: gstAmt / 2, gstAmt, finalTotal: taxable + gstAmt };
  }, [mrp, discountPct, toolGstPct]);

  const depStats = useMemo(() => {
    const cost = Math.max(0, Number(assetCost) || 0);
    const salvage = Math.max(0, Number(salvageValue) || 0);
    const life = Math.max(1, Math.round(Number(usefulLife) || 1));
    const slmAnnual = Math.max(0, (cost - salvage) / life);
    const wdvRate =
      cost > 0 && salvage > 0 && salvage < cost
        ? (1 - Math.pow(salvage / cost, 1 / life)) * 100
        : salvage >= cost
          ? 0
          : 100 / life;
    const schedule = Array.from({ length: Math.min(life, 6) }, (_, idx) => {
      const year = idx + 1;
      const slmBook = Math.max(salvage, cost - slmAnnual * year);
      const wdvBook = cost * Math.pow(1 - wdvRate / 100, year);
      return { year, slmBook, wdvBook };
    });
    return { slmAnnual, wdvRate, schedule };
  }, [assetCost, salvageValue, usefulLife]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="stagger-rise space-y-5 outline-none"
    >
      {/* Header + 2-Calculator Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
        <div>
          <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] uppercase tracking-wide">
            Lumen Study Lab · Built-In Calculators
          </p>
          <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-2xl">
            {calcMode === 'scientific' ? 'Scientific Calculator' : 'Commercial Calculator'}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            {calcMode === 'scientific'
              ? 'Full scientific keypad with DEG/RAD trig, logs, powers, factorials, memory & calculation history.'
              : 'Desktop business calculator with GST, Mark-Up (MU), Grand Total (GT), paper tape & Commerce formula tools.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Calculator type"
          className="flex items-center gap-1 rounded-xl border border-rule bg-paper p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={calcMode === 'scientific'}
            onClick={() => setCalcMode('scientific')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              calcMode === 'scientific'
                ? 'bg-[#641c32] text-[#f5ebd7] shadow-xs'
                : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scientific</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={calcMode === 'commercial'}
            onClick={() => setCalcMode('commercial')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              calcMode === 'commercial'
                ? 'bg-[#641c32] text-[#f5ebd7] shadow-xs'
                : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Commercial</span>
          </button>
        </div>
      </div>

      {/* ================== SCIENTIFIC CALCULATOR ================== */}
      {calcMode === 'scientific' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-rule bg-sheet p-4 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-5 lg:col-span-8">
            {/* LCD Display */}
            <div className="rounded-xl border border-[#202b43]/15 bg-[#1b2438] px-4 py-4 text-right text-[#f5ebd7]">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#d4af61]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                    className="rounded border border-[#d4af61]/45 bg-[#26324d] px-2 py-0.5 font-bold hover:bg-[#324062] cursor-pointer"
                  >
                    {angleMode}
                  </button>
                  {sciShift && <span className="rounded bg-[#641c32] px-1.5 py-0.5 text-[#f5ebd7]">2nd</span>}
                  {sciMemory !== 0 && (
                    <span className="rounded bg-[#26324d] px-1.5 py-0.5 text-[#f5ebd7]">
                      M = {formatNumber(sciMemory, 4)}
                    </span>
                  )}
                </div>
                <span>Ans = {formatNumber(sciLastAns, 6)}</span>
              </div>

              <div className="mt-2 min-h-[24px] break-all font-mono text-sm text-[#e6dfd1]/80">
                {sciExpr || '\u00A0'}
              </div>
              <div className="mt-1 break-all font-mono text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
                {sciError ? (
                  <span className="text-lg font-semibold text-red-300">{sciError}</span>
                ) : (
                  sciResult
                )}
              </div>
            </div>

            {/* Scientific Keypad */}
            <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2">
              {/* Row 1: Shift, Angle, Memory */}
              <CalcKey label="2nd" active={sciShift} tone="accent" onClick={() => setSciShift((s) => !s)} />
              <CalcKey label={angleMode} tone="muted" onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))} />
              <CalcKey label="MC" tone="muted" onClick={() => handleSciMemory('MC')} />
              <CalcKey label="MR" tone="muted" onClick={() => handleSciMemory('MR')} />
              <CalcKey label="M+" tone="muted" onClick={() => handleSciMemory('M+')} />

              {/* Row 2: Trig & logs */}
              <CalcKey label={sciShift ? 'sin⁻¹' : 'sin'} tone="fn" onClick={() => appendSci(sciShift ? 'asin(' : 'sin(')} />
              <CalcKey label={sciShift ? 'cos⁻¹' : 'cos'} tone="fn" onClick={() => appendSci(sciShift ? 'acos(' : 'cos(')} />
              <CalcKey label={sciShift ? 'tan⁻¹' : 'tan'} tone="fn" onClick={() => appendSci(sciShift ? 'atan(' : 'tan(')} />
              <CalcKey label={sciShift ? '10ˣ' : 'log'} tone="fn" onClick={() => appendSci(sciShift ? '10^(' : 'log(')} />
              <CalcKey label={sciShift ? 'eˣ' : 'ln'} tone="fn" onClick={() => appendSci(sciShift ? 'exp(' : 'ln(')} />

              {/* Row 3: Powers, roots, parens */}
              <CalcKey label={sciShift ? 'x³' : 'x²'} tone="fn" onClick={() => appendSci(sciShift ? '^3' : '^2', true)} />
              <CalcKey label="xʸ" tone="fn" onClick={() => appendSci('^', true)} />
              <CalcKey label="√" tone="fn" onClick={() => appendSci('sqrt(')} />
              <CalcKey label="(" tone="fn" onClick={() => appendSci('(')} />
              <CalcKey label=")" tone="fn" onClick={() => appendSci(')')} />

              {/* Row 4: Constants & clear */}
              <CalcKey label="n!" tone="fn" onClick={() => appendSci('!', true)} />
              <CalcKey label="1/x" tone="fn" onClick={() => appendSci('1÷(')} />
              <CalcKey label="π" tone="fn" onClick={() => appendSci('π')} />
              <CalcKey label="AC" tone="danger" onClick={handleSciClear} />
              <CalcKey
                label="DEL"
                tone="danger"
                onClick={handleSciBackspace}
                icon={<Delete className="h-4 w-4" />}
              />

              {/* Row 5 */}
              <CalcKey label="e" tone="fn" onClick={() => appendSci('e')} />
              <CalcKey label="7" onClick={() => appendSci('7')} />
              <CalcKey label="8" onClick={() => appendSci('8')} />
              <CalcKey label="9" onClick={() => appendSci('9')} />
              <CalcKey label="÷" tone="op" onClick={() => appendSci('÷', true)} />

              {/* Row 6 */}
              <CalcKey label="%" tone="fn" onClick={() => appendSci('%', true)} />
              <CalcKey label="4" onClick={() => appendSci('4')} />
              <CalcKey label="5" onClick={() => appendSci('5')} />
              <CalcKey label="6" onClick={() => appendSci('6')} />
              <CalcKey label="×" tone="op" onClick={() => appendSci('×', true)} />

              {/* Row 7 */}
              <CalcKey label="M−" tone="muted" onClick={() => handleSciMemory('M-')} />
              <CalcKey label="1" onClick={() => appendSci('1')} />
              <CalcKey label="2" onClick={() => appendSci('2')} />
              <CalcKey label="3" onClick={() => appendSci('3')} />
              <CalcKey label="−" tone="op" onClick={() => appendSci('−', true)} />

              {/* Row 8 */}
              <CalcKey label="Ans" tone="fn" onClick={() => appendSci('Ans')} />
              <CalcKey label="0" onClick={() => appendSci('0')} />
              <CalcKey label="." onClick={() => appendSci('.')} />
              <CalcKey label="=" tone="equals" onClick={evaluateSci} />
              <CalcKey label="+" tone="op" onClick={() => appendSci('+', true)} />
            </div>
            <p className="mt-3 text-[11px] text-ink-muted">
              Tip: Click anywhere on this panel and type on your keyboard. Use <strong className="text-[#202b43] dark:text-[#f3f0e8]">2nd</strong> for inverse trig, cubes, 10ˣ, and eˣ.
            </p>
          </div>

          {/* History Tape */}
          <aside className="flex flex-col rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] lg:col-span-4">
            <div className="flex items-center justify-between border-b border-rule/80 pb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#202b43] dark:text-[#f3f0e8]">
                <History className="h-4 w-4 text-[#641c32] dark:text-[#f4a4b8]" />
                <span>Calculation History</span>
              </div>
              {sciHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSciHistory([])}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
            {sciHistory.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                Evaluated equations appear here. Tap any entry to reuse its result.
              </p>
            ) : (
              <div className="mt-3 flex-1 space-y-2 overflow-y-auto max-h-[380px] pr-1">
                {sciHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      appendSci(item.result);
                      onNotify?.('ok', `Inserted ${item.result}`);
                    }}
                    className="w-full rounded-xl border border-rule bg-paper/55 px-3 py-2 text-right transition-colors hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10px] font-semibold text-ink-muted">
                      <span>{item.label}</span>
                      <span className="truncate max-w-[160px] font-mono">{item.expression}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-base font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">
                      = {item.result}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ================== COMMERCIAL CALCULATOR ================== */}
      {calcMode === 'commercial' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Desktop Business Keypad */}
          <div className="rounded-2xl border border-rule bg-sheet p-4 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-5 xl:col-span-5">
            <div className="rounded-xl border border-[#202b43]/15 bg-[#1b2438] px-4 py-4 text-right text-[#f5ebd7]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#d4af61]">
                <span>
                  {comPending !== null && comOp
                    ? `${formatNumber(comPending, 4)} ${comOp === '*' ? '×' : comOp === '/' ? '÷' : comOp}`
                    : 'COMMERCIAL'}
                </span>
                <div className="flex items-center gap-2">
                  <span>GT: {formatMoney(comGrandTotal)}</span>
                  {comMemory !== 0 && <span>M: {formatMoney(comMemory)}</span>}
                </div>
              </div>
              <div className="mt-2 break-all font-mono text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
                {comDisplay === 'Error' ? (
                  <span className="text-red-300">Error</span>
                ) : (
                  comDisplay
                )}
              </div>
            </div>

            {/* GST Rate Strip */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-rule bg-paper/70 p-1.5">
              <span className="pl-1.5 text-[11px] font-semibold text-ink-muted">GST:</span>
              <div className="flex items-center gap-1">
                {[5, 12, 18, 28].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setGstRate(r)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      gstRate === r
                        ? 'bg-[#641c32] text-[#f5ebd7]'
                        : 'bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:bg-[#f8efd6] dark:hover:bg-[#2d2415]'
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleComGst(true)}
                  className="rounded-lg bg-[#202b43] px-2.5 py-1 text-[11px] font-bold text-[#f5ebd7] hover:bg-[#161e2e] cursor-pointer"
                >
                  +GST
                </button>
                <button
                  type="button"
                  onClick={() => handleComGst(false)}
                  className="rounded-lg border border-[#202b43]/30 bg-sheet px-2.5 py-1 text-[11px] font-bold text-[#202b43] dark:text-[#f3f0e8] hover:bg-[#f8efd6] dark:hover:bg-[#2d2415] cursor-pointer"
                >
                  −GST
                </button>
              </div>
            </div>

            {/* Business Keypad Grid */}
            <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
              <CalcKey label="MC" tone="muted" onClick={() => handleComMemory('MC')} />
              <CalcKey label="MR" tone="muted" onClick={() => handleComMemory('MR')} />
              <CalcKey label="M−" tone="muted" onClick={() => handleComMemory('M-')} />
              <CalcKey label="M+" tone="muted" onClick={() => handleComMemory('M+')} />

              <CalcKey
                label="GT"
                tone="fn"
                onClick={() => {
                  pushTape('Grand Total Recall', comGrandTotal, 'GT');
                  setComDisplay(formatNumber(comGrandTotal, 2));
                  setComFresh(true);
                }}
              />
              <CalcKey label="MU" tone="fn" onClick={handleComMarkup} />
              <CalcKey
                label="√"
                tone="fn"
                onClick={() => {
                  if (comValue < 0 || comDisplay === 'Error') {
                    setComDisplay('Error');
                  } else {
                    const r = Math.sqrt(comValue);
                    pushTape(`√(${formatNumber(comValue, 4)})`, r, '√');
                    setComDisplay(formatNumber(r, 6));
                  }
                  setComFresh(true);
                }}
              />
              <CalcKey label="%" tone="fn" onClick={handleComPercent} />

              <CalcKey
                label="AC"
                tone="danger"
                onClick={() => {
                  setComDisplay('0');
                  setComPending(null);
                  setComOp(null);
                  setComGrandTotal(0);
                  setComFresh(true);
                }}
              />
              <CalcKey
                label="CE"
                tone="danger"
                onClick={() => {
                  setComDisplay('0');
                  setComFresh(true);
                }}
              />
              <CalcKey
                label="±"
                tone="fn"
                onClick={() => {
                  if (comDisplay !== '0' && comDisplay !== 'Error') {
                    setComDisplay(comDisplay.startsWith('-') ? comDisplay.slice(1) : `-${comDisplay}`);
                  }
                }}
              />
              <CalcKey label="÷" tone="op" onClick={() => handleComOperator('/')} />

              <CalcKey label="7" onClick={() => handleComDigit('7')} />
              <CalcKey label="8" onClick={() => handleComDigit('8')} />
              <CalcKey label="9" onClick={() => handleComDigit('9')} />
              <CalcKey label="×" tone="op" onClick={() => handleComOperator('*')} />

              <CalcKey label="4" onClick={() => handleComDigit('4')} />
              <CalcKey label="5" onClick={() => handleComDigit('5')} />
              <CalcKey label="6" onClick={() => handleComDigit('6')} />
              <CalcKey label="−" tone="op" onClick={() => handleComOperator('-')} />

              <CalcKey label="1" onClick={() => handleComDigit('1')} />
              <CalcKey label="2" onClick={() => handleComDigit('2')} />
              <CalcKey label="3" onClick={() => handleComDigit('3')} />
              <CalcKey label="+" tone="op" onClick={() => handleComOperator('+')} />

              <CalcKey label="0" onClick={() => handleComDigit('0')} />
              <CalcKey label="00" onClick={() => handleComDigit('00')} />
              <CalcKey label="." onClick={handleComDot} />
              <CalcKey label="=" tone="equals" onClick={handleComEquals} />
            </div>

            <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-muted">
              <strong className="text-[#202b43] dark:text-[#f3f0e8]">MU guide:</strong>{' '}
              Cost × Margin% MU = selling price · SP − CP MU = mark-up % on cost · Solo value MU = 20% margin.
            </p>

            {/* Paper Tape inside commercial column */}
            <div className="mt-4 border-t border-rule/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  <History className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
                  <span>Paper Tape</span>
                </span>
                {comTape.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setComTape([])}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Clear Tape</span>
                  </button>
                )}
              </div>
              {comTape.length === 0 ? (
                <p className="mt-1.5 text-[11px] text-ink-muted">
                  Calculations, GST splits, and GT totals log here for quick auditing.
                </p>
              ) : (
                <div className="mt-2 max-h-[150px] space-y-1.5 overflow-y-auto pr-1">
                  {comTape.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setComDisplay(entry.result);
                        setComFresh(true);
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-rule bg-paper/50 px-2.5 py-1.5 text-left text-[11px] hover:border-[#641c32]/40 dark:hover:border-[#e68ea6]/40 cursor-pointer"
                    >
                      <span className="truncate pr-2 text-ink-muted">
                        {entry.label ? <strong className="text-[#641c32] dark:text-[#f4a4b8] mr-1">[{entry.label}]</strong> : null}
                        {entry.expression}
                      </span>
                      <span className="font-mono font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums shrink-0">
                        {entry.result}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Commerce & Accountancy Formula Suite */}
          <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6 xl:col-span-7">
            <div className="border-b border-rule/80 pb-3">
              <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">Commerce, Accountancy & Finance Helpers</p>
              <h3 className="font-display mt-0.5 text-lg font-bold text-[#202b43] dark:text-[#f3f0e8]">
                Instant Formula Calculators
              </h3>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { id: 'interest' as CommercialToolTab, label: 'SI & CI Interest' },
                { id: 'profit' as CommercialToolTab, label: 'Profit & Margin' },
                { id: 'discount_gst' as CommercialToolTab, label: 'Discount & GST' },
                { id: 'emi' as CommercialToolTab, label: 'Loan / EMI' },
                { id: 'depreciation' as CommercialToolTab, label: 'Depreciation' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setComToolTab(tab.id)}
                  className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
                    comToolTab === tab.id
                      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                      : 'border-rule bg-paper/60 text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {comToolTab === 'interest' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <NumField label="Principal (P)" value={principal} onChange={setPrincipal} />
                  <NumField label="Annual Rate % (R)" value={rate} onChange={setRate} />
                  <NumField label="Time in Years (T)" value={timeYears} onChange={setTimeYears} />
                  <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                    <span>Compounding Frequency</span>
                    <select
                      value={compFreq}
                      onChange={(e) => setCompFreq(e.target.value as '1' | '2' | '4' | '12')}
                      className="mt-1 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal focus:border-[#641c32] focus:outline-none"
                    >
                      <option value="1">Annually (n = 1)</option>
                      <option value="2">Half-Yearly (n = 2)</option>
                      <option value="4">Quarterly (n = 4)</option>
                      <option value="12">Monthly (n = 12)</option>
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ResultCard title="Simple Interest (SI)" value={formatMoney(interestStats.si)} sub={`Total Amount: ${formatMoney(interestStats.siAmount)}`} />
                  <ResultCard title="Compound Interest (CI)" value={formatMoney(interestStats.ci)} sub={`Total Amount: ${formatMoney(interestStats.ciAmount)}`} accent />
                </div>
              </div>
            )}

            {comToolTab === 'profit' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <NumField label="Cost Price (CP)" value={costPrice} onChange={setCostPrice} />
                  <NumField label="Selling Price (SP)" value={sellingPrice} onChange={setSellingPrice} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ResultCard
                    title={profitStats.isProfit ? 'Net Profit' : 'Net Loss'}
                    value={formatMoney(Math.abs(profitStats.diff))}
                    accent={profitStats.isProfit}
                  />
                  <ResultCard
                    title="Mark-Up % (on Cost)"
                    value={`${profitStats.pctOnCost.toFixed(2)}%`}
                    sub="(SP − CP) ÷ CP × 100"
                  />
                  <ResultCard
                    title="Margin % (on Sales)"
                    value={`${profitStats.pctOnSales.toFixed(2)}%`}
                    sub="(SP − CP) ÷ SP × 100"
                  />
                </div>
              </div>
            )}

            {comToolTab === 'discount_gst' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumField label="List Price / MRP" value={mrp} onChange={setMrp} />
                  <NumField label="Trade Discount %" value={discountPct} onChange={setDiscountPct} />
                  <NumField label="GST Rate %" value={toolGstPct} onChange={setToolGstPct} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ResultCard title="Taxable Value (After Discount)" value={formatMoney(discountGstStats.taxable)} sub={`Discount Saved: ${formatMoney(discountGstStats.discAmt)}`} />
                  <ResultCard title="Final Invoice Total" value={formatMoney(discountGstStats.finalTotal)} sub={`CGST: ${formatMoney(discountGstStats.cgst)} · SGST: ${formatMoney(discountGstStats.sgst)}`} accent />
                </div>
              </div>
            )}

            {comToolTab === 'emi' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumField label="Loan Principal" value={emiPrincipal} onChange={setEmiPrincipal} />
                  <NumField label="Annual Interest %" value={emiRate} onChange={setEmiRate} />
                  <NumField label="Tenure (Months)" value={emiMonths} onChange={setEmiMonths} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ResultCard title="Monthly EMI" value={formatMoney(emiStats.emi)} accent />
                  <ResultCard title="Total Interest" value={formatMoney(emiStats.totalInterest)} />
                  <ResultCard title="Total Payable" value={formatMoney(emiStats.totalPayable)} />
                </div>
              </div>
            )}

            {comToolTab === 'depreciation' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumField label="Asset Cost" value={assetCost} onChange={setAssetCost} />
                  <NumField label="Salvage Value" value={salvageValue} onChange={setSalvageValue} />
                  <NumField label="Useful Life (Years)" value={usefulLife} onChange={setUsefulLife} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ResultCard title="SLM Annual Depreciation" value={formatMoney(depStats.slmAnnual)} sub="(Cost − Salvage) ÷ Useful Life" accent />
                  <ResultCard title="WDV Rate (Approx.)" value={`${depStats.wdvRate.toFixed(2)}%`} sub="Written Down Value annual % rate" />
                </div>
                <div className="overflow-x-auto rounded-xl border border-rule">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-paper text-[#202b43] dark:text-[#f3f0e8]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Year</th>
                        <th className="px-3 py-2 font-semibold text-right">SLM Book Value</th>
                        <th className="px-3 py-2 font-semibold text-right">WDV Book Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule/70 font-mono tabular-nums">
                      {depStats.schedule.map((row) => (
                        <tr key={row.year}>
                          <td className="px-3 py-2 font-sans font-semibold text-[#202b43] dark:text-[#f3f0e8]">Year {row.year}</td>
                          <td className="px-3 py-2 text-right">{formatMoney(row.slmBook)}</td>
                          <td className="px-3 py-2 text-right">{formatMoney(row.wdvBook)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CalcKey({
  label,
  onClick,
  tone = 'num',
  active = false,
  icon,
}: {
  label: string;
  onClick: () => void;
  tone?: 'num' | 'op' | 'fn' | 'muted' | 'danger' | 'equals' | 'accent';
  active?: boolean;
  icon?: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    num: 'border-rule bg-[#fffdf9] dark:bg-[#131823] text-[#202b43] dark:text-[#f3f0e8] hover:bg-[#f6efe2] font-bold',
    op: 'border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f2e2c4] font-bold text-base',
    fn: 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:bg-[#eae0cf] font-semibold text-xs',
    muted: 'border-rule/70 bg-paper/60 text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb] font-semibold text-xs',
    danger: 'border-red-200 bg-red-50 dark:bg-[#311418] text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-[#471b20] font-bold text-xs',
    equals: 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7] hover:bg-[#481224] font-bold text-base',
    accent: active
      ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7] font-bold text-xs'
      : 'border-[#d4af61]/60 bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f0e0ba] font-bold text-xs',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border transition-colors active:scale-[0.98] cursor-pointer ${styles[tone]}`}
    >
      {icon || <span>{label}</span>}
    </button>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 font-mono text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] tabular-nums focus:border-[#641c32] focus:outline-none"
      />
    </label>
  );
}

function ResultCard({
  title,
  value,
  sub,
  accent = false,
}: {
  title: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        accent
          ? 'border-[#641c32]/35 dark:border-[#d9708e]/35 bg-[#faf2e3] dark:bg-[#1e1b15]'
          : 'border-rule bg-paper/55'
      }`}
    >
      <p className="text-[11px] font-semibold text-ink-muted">{title}</p>
      <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${accent ? 'text-[#641c32] dark:text-[#f4a4b8]' : 'text-[#202b43] dark:text-[#f3f0e8]'}`}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-ink-muted">{sub}</p>}
    </div>
  );
}
