import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { ThemeColors, tokens } from '../theme';
import { useTheme } from '../themeContext';

type Props = {
  text: string;
  style?: StyleProp<TextStyle>;
};

const subscriptMap: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '⁺', '-': '⁻', 'r': 'ᵣ', 'n': 'ₙ', 'k': 'ₖ',
  'i': 'ᵢ', 'j': 'ⱼ', 'm': 'ₘ', 'x': 'ₓ', 'y': 'ᵧ',
};

const superscriptMap: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', 'n': 'ⁿ', 'x': 'ˣ', 'r': 'ʳ',
  'k': 'ᵏ', 'm': 'ᵐ', 'y': 'ʸ', 'i': 'ⁱ',
};

export function toSuperscript(str: string): string {
  return str.split('').map((char) => superscriptMap[char] || char).join('');
}

export function toSubscript(str: string): string {
  return str.split('').map((char) => subscriptMap[char] || char).join('');
}

export function normalizeMathFormula(input: string): string {
  if (!input) return '';
  let out = input.trim();

  // Convert (a)/(b) to \frac{a}{b}
  out = out.replace(/\(([^()]+)\)\/\(([^()]+)\)/g, (_, p1, p2) => `\\frac{${p1.trim()}}{${p2.trim()}}`);

  // Fix combinations inside math: 100C50 -> {}^{100}C_{50}, 15C0 -> {}^{15}C_{0}
  out = out.replace(/\b(\d+)C(\d+)\b/g, (_, n, r) => `{}^{${n}}C_{${r}}`);
  out = out.replace(/\{?\^?\{?(\d+)\}?C_?\{?(\d+)\}?/g, (_, n, r) => `{}^{${n}}C_{${r}}`);

  // Fix malformed square root: √(3) or √3 or \sqrt(3) -> \sqrt{3}
  out = out.replace(/\\?sqrt\(([^\)]+)\)/g, (_, val) => `\\sqrt{${val}}`);
  out = out.replace(/√\(([^\)]+)\)/g, (_, val) => `\\sqrt{${val}}`);
  out = out.replace(/√([0-9a-zA-Z]+)/g, (_, val) => `\\sqrt{${val}}`);

  // Fix ... inside math -> \dots
  out = out.replace(/\.{3,}/g, '\\dots ');

  // Fix balanced \left and \right
  const leftCount = (out.match(/\\left\b/g) || []).length;
  const rightCount = (out.match(/\\right\b/g) || []).length;
  if (leftCount !== rightCount) {
    out = out.replace(/\\left\s*/g, '').replace(/\\right\s*/g, '');
  }

  return out;
}

export function formatMathUnicode(input: string): string {
  if (!input) return '';

  let out = input;

  // 1. Clean fractions: \frac{a}{b} -> (a)/(b)
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)');

  // 2. Inverse trig functions: \sin^{-1}, \cos^{-1}, \tan^{-1}, \sec^{-1}, \csc^{-1}, \cot^{-1}
  out = out.replace(/\\sin\^\{?-1\}?/gi, 'sin⁻¹');
  out = out.replace(/\\cos\^\{?-1\}?/gi, 'cos⁻¹');
  out = out.replace(/\\tan\^\{?-1\}?/gi, 'tan⁻¹');
  out = out.replace(/\\cot\^\{?-1\}?/gi, 'cot⁻¹');
  out = out.replace(/\\sec\^\{?-1\}?/gi, 'sec⁻¹');
  out = out.replace(/\\csc\^\{?-1\}?/gi, 'csc⁻¹');

  // Standard trig & log & exp
  out = out.replace(/\\(sin|cos|tan|cot|sec|csc|ln|log|exp)\b/gi, '$1');

  // Delimiters \left and \right
  out = out.replace(/\\left\s*([(\[{|])/g, '$1');
  out = out.replace(/\\right\s*([)\]}|])/g, '$1');
  out = out.replace(/\\left\s*\\\{/g, '{');
  out = out.replace(/\\right\s*\\\}/g, '}');
  out = out.replace(/\\left\./g, '');
  out = out.replace(/\\right\./g, '');

  // Sets & limits
  out = out.replace(/\\infin(ity)?\b/gi, '∞');
  out = out.replace(/\\infty\b/gi, '∞');
  out = out.replace(/\\cup\b/g, '∪');
  out = out.replace(/\\cap\b/g, '∩');
  out = out.replace(/\\emptyset\b/g, '∅');

  // Combinations: 15C0 -> ¹⁵C₀, 100C50 -> ¹⁰⁰C₅₀, 1002C500 -> ¹⁰⁰²C₅₀₀
  out = out.replace(/\{?\^?\{?(\d+)\}?C_?\{?(\d+)\}?/g, (_, n, r) => `${toSuperscript(n)}C${toSubscript(r)}`);
  out = out.replace(/\b(\d+)C(\d+)\b/g, (_, n, r) => `${toSuperscript(n)}C${toSubscript(r)}`);
  out = out.replace(/\bCr\b/g, 'Cᵣ');
  out = out.replace(/\bP([0-9nkm]+)\b/g, (_, sub) => `P${toSubscript(sub)}`);
  out = out.replace(/\bT([0-9nkmr]+)\b/g, (_, sub) => `T${toSubscript(sub)}`);

  // Mathematical symbols & Greek letters
  out = out
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\Delta\b/g, 'Δ')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\Theta\b/g, 'Θ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\Lambda\b/g, 'Λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\nu\b/g, 'ν')
    .replace(/\\xi\b/g, 'ξ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\Pi\b/g, 'Π')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\Sigma\b/g, 'Σ')
    .replace(/\\tau\b/g, 'τ')
    .replace(/\\phi\b/g, 'ϕ')
    .replace(/\\Phi\b/g, 'Φ')
    .replace(/\\chi\b/g, 'χ')
    .replace(/\\psi\b/g, 'ψ')
    .replace(/\\Psi\b/g, 'Ψ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\prod\b/g, '∏')
    .replace(/\\in\b/g, '∈')
    .replace(/\\le(q)?\b/g, '≤')
    .replace(/\\ge(q)?\b/g, '≥')
    .replace(/\\ne(q)?\b/g, '≠')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\times\b/g, '×')
    .replace(/\\(c|l)?dots\b/g, '…')
    .replace(/\.{3,}/g, '…')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\sqrt\(([^\)]+)\)/g, '√($1)')
    .replace(/\\sqrt\b/g, '√')
    .replace(/\\mathbb\{N\}/g, 'ℕ')
    .replace(/\\mathbb\{R\}/g, 'ℝ')
    .replace(/\\mathbb\{Z\}/g, 'ℤ')
    .replace(/\\pm\b/g, '±')
    .replace(/\\to\b/g, '→')
    .replace(/\\Rightarrow\b/g, '⇒');

  // Superscripts & powers: x^2 -> x², x^{499} -> x⁴⁹⁹, 2^101 -> 2¹⁰¹
  out = out.replace(/\^\{([0-9+\-a-zA-Z]+)\}/g, (_, p) => toSuperscript(p));
  out = out.replace(/\^([0-9+\-a-zA-Z]+)/g, (_, p) => toSuperscript(p));

  // Subscripts: a_1 -> a₁, x_{r-1} -> x₍ᵣ₋₁₎
  out = out.replace(/_\{([0-9+\-a-zA-Z]+)\}/g, (_, s) => toSubscript(s));
  out = out.replace(/_([0-9+\-a-zA-Z]+)/g, (_, s) => toSubscript(s));

  // Common chemical formulas: Mn2O7 -> Mn₂O₇, H2SO4 -> H₂SO₄, CrO2Cl2 -> CrO₂Cl₂
  out = out.replace(/\b([A-Z][a-z]?)([0-9]+)\b/g, (_, elem, digits) => `${elem}${toSubscript(digits)}`);

  return out;
}

const PROSE_WORDS = new Set([
  'if', 'the', 'domain', 'of', 'function', 'functions', 'is', 'are', 'in', 'interval',
  'then', 'equal', 'to', 'value', 'where', 'and', 'or', 'for', 'all', 'such', 'that', 'with',
  'find', 'number', 'given', 'let', 'by', 'as', 'statement', 'choose', 'correct', 'answer',
  'from', 'options', 'below', 'light', 'above', 'both', 'true', 'false', 'but', 'not', 'which',
  'satisfying', 'defines', 'defined'
]);

function isProseWord(token: string): boolean {
  const clean = token.toLowerCase().replace(/^[,\.\:\;\!\?\"\'\(\)]+|[,\.\:\;\!\?\"\'\(\)]+$/g, '');
  return PROSE_WORDS.has(clean);
}

export function autoWrapUnenclosedMath(text: string): string {
  if (!text || !text.includes('\\')) return text;

  // Protect already-wrapped math ($...$ or $$...$$) using a token with zero math/regex chars
  const preserved: string[] = [];
  let s = text.replace(/(\$\$[\s\S]+?\$\$|\$[^\$]+?\$)/g, (m) => {
    const idx = preserved.length;
    preserved.push(m);
    return `\uE000${idx}\uE001`;
  });

  // If no unenclosed LaTeX commands remain outside existing $...$, return original text untouched
  if (!s.includes('\\')) return text;

  // Convert (a)/(b) to \frac{a}{b}
  s = s.replace(/\(([^()]+)\)\/\(([^()]+)\)/g, (_, p1, p2) => `\\frac{${p1.trim()}}{${p2.trim()}}`);

  const words = s.split(/(\s+|[,\:;]+|\uE000\d+\uE001)/);
  const result: string[] = [];
  let currentMath: string[] = [];

  const flushMath = () => {
    if (currentMath.length > 0) {
      const mathStr = currentMath.join('').trim();
      if (mathStr) {
        if (/\\\w+|[=^_{}±×·≤≥≠∈∪∩∞]|(?:[a-zA-Z]\([a-zA-Z0-9,\s+-]+\))/.test(mathStr)) {
          result.push(`$${mathStr}$ `);
        } else {
          result.push(`${mathStr} `);
        }
      }
      currentMath = [];
    }
  };

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (!word) continue;

    // Never merge or re-wrap already-preserved $...$ / $$...$$ placeholders
    if (/^\uE000\d+\uE001$/.test(word)) {
      flushMath();
      result.push(word);
      continue;
    }

    if (/^\s+$/.test(word)) {
      if (currentMath.length > 0) {
        currentMath.push(word);
      } else {
        result.push(word);
      }
      continue;
    }

    if (/^[,\:;]+$/.test(word)) {
      const currentMathStr = currentMath.join('');
      const openBrackets = (currentMathStr.match(/[\(\[\{]/g) || []).length;
      const closeBrackets = (currentMathStr.match(/[\)\]\}]/g) || []).length;

      if (openBrackets > closeBrackets) {
        currentMath.push(word);
      } else {
        flushMath();
        result.push(word);
      }
      continue;
    }

    if (isProseWord(word)) {
      flushMath();
      result.push(word);
    } else {
      currentMath.push(word);
    }
  }
  flushMath();

  let finalStr = result.join('').replace(/\s+([,\:;.!?])/g, '$1');

  // Restore preserved math blocks
  finalStr = finalStr.replace(/\uE000(\d+)\uE001/g, (_, idx) => preserved[Number(idx)] || '');

  return finalStr;
}

export function prepareQuestionText(text: string): string {
  if (!text) return '';
  let res = text;

  // 1. Convert all LaTeX delimiters \(...\) and \[...\] to $...$ and $$...$$
  res = res.replace(/\\\\\[([\s\S]+?)\\\\\]/g, (_, m) => `$$${m}$$`);
  res = res.replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `$$${m}$$`);
  res = res.replace(/\\\\\(([\s\S]+?)\\\\\)/g, (_, m) => `$${m}$`);
  res = res.replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m}$`);

  // 2. Wrap unenclosed math formulas containing LaTeX commands into $...$
  res = autoWrapUnenclosedMath(res);

  // 3. Separate Statement I, Statement II, Assertion, Reason, and prompts with line breaks
  res = res.replace(/([^\n])\s*(Statement\s*(?:-|–)?\s*(?:I|1|A|\(I\)|\(1\))\s*[:.\-])/gi, (_, p1, p2) => `${p1}\n\n${p2}`);
  res = res.replace(/([^\n])\s*(Statement\s*(?:-|–)?\s*(?:II|2|B|\(II\)|\(2\))\s*[:.\-])/gi, (_, p1, p2) => `${p1}\n\n${p2}`);
  res = res.replace(/([^\n])\s*(Assertion\s*(?:\([A-Z]\))?\s*[:.\-])/gi, (_, p1, p2) => `${p1}\n\n${p2}`);
  res = res.replace(/([^\n])\s*(Reason\s*(?:\([A-Z]\))?\s*[:.\-])/gi, (_, p1, p2) => `${p1}\n\n${p2}`);
  res = res.replace(/([^\n])\s*(In the light of the above statements[,\s]*choose)/gi, (_, p1, p2) => `${p1}\n\n${p2}`);
  res = res.replace(/([^\n])\s*(Choose the correct (?:answer|option) from the options given below\s*[:.\-]?)/gi, (_, p1, p2) => `${p1}\n\n${p2}`);

  return res;
}

export const MathText = ({ text, style }: Props) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [katexLoaded, setKatexLoaded] = useState(
    Boolean(typeof window !== 'undefined' && (window as any).katex)
  );

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if ((window as any).katex) {
        setKatexLoaded(true);
      } else {
        const interval = setInterval(() => {
          if ((window as any).katex) {
            setKatexLoaded(true);
            clearInterval(interval);
          }
        }, 120);
        return () => clearInterval(interval);
      }
    }
  }, []);

  if (!text) return null;

  const prepared = prepareQuestionText(text);

  // Split text into tokens by $$...$$ and $...$
  const segments = prepared.split(/(\$\$[\s\S]+?\$\$|\$[^\$]+?\$)/g);

  return (
    <Text style={[styles.base, style]}>
      {segments.map((segment, idx) => {
        if (!segment) return null;

        const isDisplayMath = segment.startsWith('$$') && segment.endsWith('$$') && segment.length >= 4;
        const isInlineMath = segment.startsWith('$') && segment.endsWith('$') && segment.length >= 2;

        if (isDisplayMath || isInlineMath) {
          const rawMath = isDisplayMath ? segment.slice(2, -2) : segment.slice(1, -1);
          const formula = normalizeMathFormula(rawMath);

          // Render via KaTeX if available on web
          if (Platform.OS === 'web' && katexLoaded && typeof window !== 'undefined' && (window as any).katex) {
            try {
              const html = (window as any).katex.renderToString(formula, {
                displayMode: isDisplayMath,
                throwOnError: false,
              });
              return (
                <span
                  key={idx}
                  dangerouslySetInnerHTML={{ __html: html }}
                  style={
                    isDisplayMath
                      ? {
                          display: 'block',
                          margin: '10px 0',
                          maxWidth: '100%',
                          overflowX: 'auto',
                          overflowY: 'hidden',
                        }
                      : {
                          display: 'inline',
                          margin: '0 2px',
                          verticalAlign: 'baseline',
                        }
                  }
                />
              );
            } catch {
              // Fall through to unicode fallback
            }
          }

          // Fallback unicode formatting
          return (
            <Text key={idx} style={styles.mathEquation}>
              {formatMathUnicode(formula)}
            </Text>
          );
        }

        // Plain text segment: format unicode powers/subscripts
        return <Text key={idx}>{formatMathUnicode(segment)}</Text>;
      })}
    </Text>
  );
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  base: {
    color: colors.ink,
    fontFamily: tokens.font.body,
    fontSize: tokens.type.body,
    lineHeight: 26,
    ...Platform.select({
      web: {
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      } as any,
    }),
  },
  mathEquation: {
    color: colors.sand,
    fontFamily: tokens.font.monoMedium,
    fontSize: tokens.type.body,
    letterSpacing: 0.3,
  },
});
