// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

const names = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ');
const greek = new Map<string,string>();
const lower = 'αβγδεζηθικλμνξοπρστυφχψω';
const upper = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';
names.forEach((name, i) => {
  greek.set(name, lower[i]!);
  greek.set(name[0]!.toUpperCase()+name.slice(1), upper[i]!);
});
const identifiers = new Map([...greek].map(([name, glyph]) => [glyph, name]));
greek.set('Iambda','λ');
for (const [name, glyph] of Object.entries({varepsilon:'ϵ',vartheta:'ϑ',varphi:'ϕ',varrho:'ϱ',varpi:'ϖ',varsigma:'ς'})) {
  greek.set(name,glyph);
  identifiers.set(glyph,name);
}

// Keep TeX, Unicode and plain spelling equivalent for numeric evaluation.
export function expressionNames(source:string):string {
  return source.replace(/\\?[a-zA-Z]+|[α-ωΑ-Ωϵϑϕϱϖ]/gu, token => {
    const name=token.replace(/^\\/,'');
    const glyph=greek.get(name);
    return identifiers.get(glyph ?? name) ?? token;
  }).replace(/_\{([a-zA-Z0-9]+)\}/g,'_$1').replace(/\^\{([^{}]+)\}/g,'^($1)');
}

export function mathNames(source:string, macros?:Record<string,string>):string {
  return source.replace(/\\(?:text|operatorname|mathrm)\{[^{}]*\}|\\?[a-zA-Z]+/g, token => {
    if (macros && Object.hasOwn(macros, token)) return token;
    return greek.get(token.replace(/^\\/,'')) ?? token;
  });
}

// Input has already been HTML-escaped. Only emit fixed markup for scripts.
export function notation(html:string):string {
  return html.replace(/\\ref\{[\w:.-]+\}|(?<![\p{L}\p{N}_\\/.])(?:\\?[a-zA-Z]+|[α-ωΑ-Ωϵϑϕϱϖ]|\d+)(?:[_^](?:\{[^{}\n<>]+\}|[+-]?(?:\\?[a-zA-Z]+|\d+|[α-ωΑ-Ω])))*/gu, token => {
    if (token.startsWith('\\ref{')) return token;
    const base=token.split(/[_^]/)[0]!;
    const glyph=greek.get(base.replace(/^\\/,''));
    if (!glyph && base===token) return token;
    return (glyph ?? base)+token.slice(base.length).replace(/([_^])(\{[^{}]+\}|[+-]?(?:\\?[a-zA-Z]+|\d+|[α-ωΑ-Ω]))/gu, (_, op, value) => {
      const tag=op==='_'?'sub':'sup';
      const body=value.startsWith('{') ? value.slice(1,-1) : value;
      return '<'+tag+'>'+mathNames(body)+'</'+tag+'>';
    });
  });
}
