// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

use exmex::{Express, FlatEx};
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashMap};

type Vars = HashMap<String, f64>;

#[derive(Default)]
struct Page {
    blocks: Vec<Value>,
    controls: Vec<Value>,
    values: Vars,
    equations: Vec<(usize, String, String)>,
    plots: Vec<(usize, String)>,
}

fn expr(s: &str) -> Option<FlatEx<f64>> {
    if s.len() > 1024 || s.matches('(').count() > 48 {
        return None;
    }
    exmex::parse::<f64>(s).ok()
}

fn args(e: &FlatEx<f64>, vars: &Vars) -> Option<Vec<f64>> {
    e.var_names().iter().map(|n| vars.get(n).copied()).collect()
}

fn number(s: &str) -> Option<f64> {
    s.trim().parse::<f64>().ok().filter(|n| n.is_finite())
}
fn pair(s: &str) -> Option<(f64, f64)> {
    let (l, r) = s.trim_matches(['[', ']']).split_once(',')?;
    Some((number(l)?, number(r)?))
}

fn plot(body: &str, vars: &Vars) -> Option<Value> {
    let fields: BTreeMap<_, _> = body
        .lines()
        .filter_map(|s| s.split_once(':'))
        .map(|(k, v)| (k.trim(), v.trim()))
        .collect();
    let f = *fields.get("function")?;
    let (lo, hi) = fields.get("domain").map_or(Some((-5., 5.)), |v| pair(v))?;
    if hi <= lo || !(hi - lo).is_finite() {
        return None;
    }
    let e = expr(f)?;
    let mut bound = vars.clone();
    bound.insert("x".into(), 0.);
    let mut input = args(&e, &bound)?;
    let x = e.var_names().iter().position(|n| n == "x");
    let ys: Vec<Option<f64>> = (0..=400)
        .map(|i| {
            if let Some(j) = x {
                input[j] = lo + (hi - lo) * i as f64 / 400.;
            }
            e.eval(&input).ok().filter(|v| v.is_finite())
        })
        .collect();
    let mut values = ys.iter().flatten().copied();
    let first = values.next()?;
    let (mut min, mut max) = values.fold((first, first), |(a, b), v| (a.min(v), b.max(v)));
    if let Some((a, b)) = fields
        .get("range")
        .and_then(|s| pair(s))
        .filter(|(a, b)| b > a)
    {
        min = a;
        max = b;
    }
    if min == max {
        min -= 1.;
        max += 1.;
    }
    if !(max - min).is_finite() || max <= min {
        return None;
    }
    Some(
        json!({"kind":"plot","text":fields.get("title").copied().unwrap_or(f),
        "lo":lo,"hi":hi,"min":min,"max":max,"ys":ys}),
    )
}

impl Page {
    fn push(&mut self, kind: &str, text: &str) {
        self.blocks.push(json!({"kind":kind,"text":text}));
    }
    fn control(&mut self, line: &str, overrides: &Value) -> Option<()> {
        let (name, spec) = line.split_once(':')?;
        let name = name.trim();
        let (range, step) = spec.split_once("step")?;
        let (min, max) = range.split_once("..")?;
        let (min, max, step) = (number(min)?, number(max)?, number(step)?);
        if name.is_empty()
            || min >= max
            || step <= 0.
            || !((max - min) / step).is_finite()
            || self.values.contains_key(name)
        {
            return None;
        }
        let v = overrides.get(name).and_then(Value::as_f64).unwrap_or(min);
        let value = (min + ((v.clamp(min, max) - min) / step).round() * step).clamp(min, max);
        self.values.insert(name.into(), value);
        self.controls
            .push(json!({"name":name,"min":min,"max":max,"step":step,"value":value}));
        Some(())
    }
    fn fence(&mut self, kind: &str, body: &str, overrides: &Value) {
        match kind {
            "slider" => {
                for line in body.lines().filter(|s| !s.trim().is_empty()) {
                    if self.control(line, overrides).is_none() {
                        self.push("code", line);
                    }
                }
            }
            "computed" => {
                for line in body.lines() {
                    if let Some((name, formula)) = line.split_once('=') {
                        self.equations.push((
                            self.blocks.len(),
                            name.trim().into(),
                            formula.trim().into(),
                        ));
                    }
                    self.push("equation", line);
                }
            }
            "plot" => {
                self.plots.push((self.blocks.len(), body.into()));
                self.push("code", body);
            }
            _ => self.push("code", body),
        }
    }
    fn finish(mut self) -> Value {
        // Resolve forward references once their inputs exist. Unresolved cycles stay symbolic.
        let mut waiting: HashMap<String, Vec<usize>> = HashMap::new();
        let mut ready = vec![];
        let mut pending = vec![];
        for (i, (_, _, s)) in self.equations.iter().enumerate() {
            let e = expr(s);
            let mut count = 0usize;
            if let Some(ref parsed) = e {
                for var in parsed
                    .var_names()
                    .iter()
                    .filter(|v| !self.values.contains_key(*v))
                {
                    waiting.entry(var.clone()).or_default().push(i);
                    count += 1;
                }
                if count == 0 {
                    ready.push(i);
                }
            }
            pending.push((count, e));
        }
        while let Some(i) = ready.pop() {
            let (pos, name, _) = &self.equations[i];
            if self.values.contains_key(name) {
                continue;
            }
            let Some(e) = pending[i].1.take() else {
                continue;
            };
            let Some(value) = args(&e, &self.values)
                .and_then(|v| e.eval(&v).ok())
                .filter(|n| n.is_finite())
            else {
                continue;
            };
            self.values.insert(name.clone(), value);
            self.blocks[*pos]["text"] = json!(
                format!("{name} = {value:.6}")
                    .trim_end_matches('0')
                    .trim_end_matches('.')
            );
            for next in waiting.remove(name).unwrap_or_default() {
                pending[next].0 -= 1;
                if pending[next].0 == 0 {
                    ready.push(next);
                }
            }
        }
        for (pos, body) in self.plots {
            if let Some(chart) = plot(&body, &self.values) {
                self.blocks[pos] = chart;
            }
        }
        json!({"blocks":self.blocks,"controls":self.controls})
    }
}

pub fn render(source: &str, overrides: &Value) -> Value {
    let mut pages = Vec::new();
    let mut page = Page::default();
    let mut lines = source.lines();
    let mut start = 0;
    let mut slices = Vec::new();
    while let Some(line) = lines.next() {
        let s = line.trim();
        if s == "<!-- pagebreak -->" {
            let end = line.as_ptr() as usize - source.as_ptr() as usize;
            slices.push(&source[start..end]);
            start = end + line.len();
            if source[start..].starts_with('\r') {
                start += 1;
            }
            if source[start..].starts_with('\n') {
                start += 1;
            }
            pages.push(page.finish());
            page = Page::default();
        } else if let Some(delim) = ["~~~", "```"].iter().find(|d| s.starts_with(**d)) {
            let fence = &s[..s.bytes().take_while(|b| *b == delim.as_bytes()[0]).count()];
            let name = s[fence.len()..].split_whitespace().next().unwrap_or("");
            let mut body = Vec::new();
            for row in lines.by_ref() {
                if row.trim().starts_with(fence)
                    && row
                        .trim()
                        .trim_matches(delim.chars().next().unwrap())
                        .is_empty()
                {
                    break;
                }
                body.push(row);
            }
            page.fence(name, &body.join("\n"), &overrides[pages.len().to_string()]);
        } else if let Some(title) = s.strip_prefix("# ") {
            page.push("title", title);
        } else if let Some(title) = s.strip_prefix("## ") {
            page.push("heading", title);
        } else if let Some(title) = s.strip_prefix("### ") {
            page.push("heading", title);
        } else if let Some(quote) = s.strip_prefix("> ") {
            page.push("quote", quote);
        } else {
            page.push("body", line);
        }
    }
    pages.push(page.finish());
    slices.push(&source[start..]);
    json!({"pages":pages,"slices":slices,"words":source.split_whitespace().count()})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn isolation() {
        let src = "~~~computed\nN = A * exp(-k * t)\nA = 1000\nk = 0.05\n~~~\n~~~slider\nt: 0..100 step 1\n~~~\n~~~plot\nfunction: N * x\ndomain: [0,1]\n~~~";
        let doc = format!("{src}\n<!-- pagebreak -->\n{src}");
        let a = render(&doc, &json!({}));
        let b = render(&doc, &json!({"0":{"t":20}}));
        assert_eq!(a["pages"][1], b["pages"][1]);
        assert_eq!(a["slices"][1], src);
        let single = render(a["slices"][0].as_str().unwrap(), &json!({"0":{"t":20}}));
        assert_eq!(single["pages"][0], b["pages"][0]);
        assert_eq!(b["pages"][0]["blocks"][0]["text"], "N = 367.879441");
        assert_ne!(
            a["pages"][0]["blocks"][3]["ys"],
            b["pages"][0]["blocks"][3]["ys"]
        );
    }
    #[test]
    fn symbolic_and_literal() {
        let doc = render(
            "~~~computed\na = b + 1\nb = a + 1\nN = t * 4\n~~~\n~~~~text\n<!-- pagebreak -->\n~~~~",
            &Value::Null,
        );
        assert_eq!(doc["pages"].as_array().unwrap().len(), 1);
        assert_eq!(doc["pages"][0]["blocks"][0]["text"], "a = b + 1");
        assert_eq!(doc["pages"][0]["blocks"][2]["text"], "N = t * 4");
    }
}
