//! Mini-JSON 100 % std (zéro crate) — parser + sérialiseur du crate core de factory-dashboard.
//!
//! Contrat (fiche [[wiki/technos/mini-json-rust-std]]) :
//! - `parse(&str) -> Result<Value, ParseError>` conforme RFC 8259 (grammaire §5-§7)
//! - `Value::to_json()` sérialiseur compact, échappement strict
//! - `Number` en lexème brut : `as_u64()` exact au-delà de 2^53 (ne JAMAIS passer par f64)
//! - surrogate pair -> char combiné ; surrogate orphelin -> U+FFFD ; contrôle < 0x20 refusé
//! - `MAX_DEPTH = 128` (même défaut que serde_json) ; clés dupliquées gardées, `get` rend la 1re
//! - JSONC (commentaires //) rejeté proprement — ignorer les `Err` silencieusement au scan

use std::fmt;

pub const MAX_DEPTH: usize = 128;

#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    Null,
    Bool(bool),
    Num(Number),
    Str(String),
    Arr(Vec<Value>),
    Obj(Vec<(String, Value)>),
}

/// Nombre conservé en lexème brut : exact au-delà de 2^53.
#[derive(Debug, Clone, PartialEq)]
pub struct Number {
    raw: String,
}

impl Number {
    pub fn as_u64(&self) -> Option<u64> {
        let r = self.raw.as_str();
        if r.starts_with('-') {
            return None;
        }
        r.parse::<u64>().ok()
    }
    pub fn as_i64(&self) -> Option<i64> {
        self.raw.parse::<i64>().ok()
    }
    pub fn as_f64(&self) -> f64 {
        self.raw.parse::<f64>().unwrap_or(f64::NAN)
    }
    pub fn raw(&self) -> &str {
        &self.raw
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct ParseError {
    pub pos: usize,
    pub msg: String,
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "JSON invalide à l'octet {} : {}", self.pos, self.msg)
    }
}
impl std::error::Error for ParseError {}

impl Value {
    /// Lookup linéaire d'une clé d'objet (ordre d'insertion conservé, 1re occurrence rendue).
    pub fn get(&self, key: &str) -> Option<&Value> {
        match self {
            Value::Obj(members) => members.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Value::Str(s) => Some(s),
            _ => None,
        }
    }
    pub fn as_bool(&self) -> Option<bool> {
        match self {
            Value::Bool(b) => Some(*b),
            _ => None,
        }
    }
    pub fn as_u64(&self) -> Option<u64> {
        match self {
            Value::Num(n) => n.as_u64(),
            _ => None,
        }
    }
    pub fn as_i64(&self) -> Option<i64> {
        match self {
            Value::Num(n) => n.as_i64(),
            _ => None,
        }
    }
    pub fn as_f64(&self) -> Option<f64> {
        match self {
            Value::Num(n) => Some(n.as_f64()),
            _ => None,
        }
    }
    pub fn as_array(&self) -> Option<&[Value]> {
        match self {
            Value::Arr(a) => Some(a),
            _ => None,
        }
    }
    pub fn is_null(&self) -> bool {
        matches!(self, Value::Null)
    }

    /// Sérialiseur compact. Échappement strict : `\" \\ \n \r \t \b \f` + tout < 0x20 en `\u00XX`.
    /// 0x7F et le non-ASCII sortent en UTF-8 brut (JSON valide, plus compact).
    pub fn to_json(&self) -> String {
        let mut out = String::new();
        write_value(self, &mut out);
        out
    }

    pub fn to_json_pretty(&self) -> String {
        let mut out = String::new();
        write_value_pretty(self, &mut out, 0);
        out
    }
}

pub fn write_json_string(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{08}' => out.push_str("\\b"),
            '\u{0C}' => out.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

fn write_value(v: &Value, out: &mut String) {
    match v {
        Value::Null => out.push_str("null"),
        Value::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Value::Num(n) => out.push_str(n.raw()),
        Value::Str(s) => write_json_string(s, out),
        Value::Arr(a) => {
            out.push('[');
            for (i, item) in a.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_value(item, out);
            }
            out.push(']');
        }
        Value::Obj(m) => {
            out.push('{');
            for (i, (k, val)) in m.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_json_string(k, out);
                out.push(':');
                write_value(val, out);
            }
            out.push('}');
        }
    }
}

fn write_value_pretty(v: &Value, out: &mut String, indent: usize) {
    match v {
        Value::Arr(a) if !a.is_empty() => {
            out.push('[');
            for (i, item) in a.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                out.push('\n');
                out.push_str(&"  ".repeat(indent + 1));
                write_value_pretty(item, out, indent + 1);
            }
            out.push('\n');
            out.push_str(&"  ".repeat(indent));
            out.push(']');
        }
        Value::Obj(m) if !m.is_empty() => {
            out.push('{');
            for (i, (k, val)) in m.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                out.push('\n');
                out.push_str(&"  ".repeat(indent + 1));
                write_json_string(k, out);
                out.push_str(": ");
                write_value_pretty(val, out, indent + 1);
            }
            out.push('\n');
            out.push_str(&"  ".repeat(indent));
            out.push('}');
        }
        other => write_value(other, out),
    }
}

// ---------------- parser ----------------

pub struct Parser<'a> {
    s: &'a [u8],
    pos: usize,
}

fn err(pos: usize, msg: &str) -> ParseError {
    ParseError {
        pos,
        msg: msg.to_string(),
    }
}

pub fn parse(input: &str) -> Result<Value, ParseError> {
    let mut p = Parser {
        s: input.as_bytes(),
        pos: 0,
    };
    p.skip_ws();
    let v = p.parse_value(0)?;
    p.skip_ws();
    if p.pos != p.s.len() {
        return Err(err(p.pos, "contenu après la valeur"));
    }
    Ok(v)
}

/// Parse avec audit du corpus (\uXXXX, surrogates, exposants, profondeur, plus grande chaîne/entier).
pub fn parse_stats(input: &str, stats: &mut Stats) -> Result<Value, ParseError> {
    let mut p = Parser {
        s: input.as_bytes(),
        pos: 0,
    };
    p.skip_ws();
    let v = p.parse_value_stats(0, stats)?;
    p.skip_ws();
    if p.pos != p.s.len() {
        return Err(err(p.pos, "contenu après la valeur"));
    }
    Ok(v)
}

#[derive(Debug, Default, Clone)]
pub struct Stats {
    pub vrais_unicode_escape: usize,
    pub paires_surrogate: usize,
    pub surrogates_orphelins: usize,
    pub nombres_exposant: usize,
    pub max_depth: usize,
    pub plus_grande_chaine: usize,
    pub plus_grand_entier: String,
}

impl<'a> Parser<'a> {
    fn peek(&self) -> Option<u8> {
        self.s.get(self.pos).copied()
    }

    fn skip_ws(&mut self) {
        while let Some(c) = self.peek() {
            if c == b' ' || c == b'\t' || c == b'\n' || c == b'\r' {
                self.pos += 1;
            } else {
                break;
            }
        }
    }

    fn parse_value(&mut self, depth: usize) -> Result<Value, ParseError> {
        let mut st = Stats::default();
        let v = self.parse_value_stats(depth, &mut st)?;
        Ok(v)
    }

    fn parse_value_stats(&mut self, depth: usize, stats: &mut Stats) -> Result<Value, ParseError> {
        if depth > MAX_DEPTH {
            return Err(err(self.pos, "profondeur max dépassée"));
        }
        stats.max_depth = stats.max_depth.max(depth);
        match self.peek() {
            None => Err(err(self.pos, "valeur attendue")),
            Some(b'n') => self.parse_lit("null", Value::Null),
            Some(b't') => self.parse_lit("true", Value::Bool(true)),
            Some(b'f') => self.parse_lit("false", Value::Bool(false)),
            Some(b'"') => Ok(Value::Str(self.parse_string(stats)?)),
            Some(b'[') => {
                self.pos += 1;
                let mut items = Vec::new();
                self.skip_ws();
                if self.peek() == Some(b']') {
                    self.pos += 1;
                    return Ok(Value::Arr(items));
                }
                loop {
                    self.skip_ws();
                    let v = self.parse_value_stats(depth + 1, stats)?;
                    items.push(v);
                    self.skip_ws();
                    match self.peek() {
                        Some(b',') => {
                            self.pos += 1;
                        }
                        Some(b']') => {
                            self.pos += 1;
                            return Ok(Value::Arr(items));
                        }
                        _ => return Err(err(self.pos, "',' ou ']' attendu")),
                    }
                }
            }
            Some(b'{') => {
                self.pos += 1;
                let mut members: Vec<(String, Value)> = Vec::new();
                self.skip_ws();
                if self.peek() == Some(b'}') {
                    self.pos += 1;
                    return Ok(Value::Obj(members));
                }
                loop {
                    self.skip_ws();
                    if self.peek() != Some(b'"') {
                        return Err(err(self.pos, "clé (chaîne) attendue"));
                    }
                    let key = self.parse_string(stats)?;
                    self.skip_ws();
                    if self.peek() != Some(b':') {
                        return Err(err(self.pos, "':' attendu"));
                    }
                    self.pos += 1;
                    self.skip_ws();
                    let v = self.parse_value_stats(depth + 1, stats)?;
                    members.push((key, v)); // clés dupliquées gardées
                    self.skip_ws();
                    match self.peek() {
                        Some(b',') => {
                            self.pos += 1;
                        }
                        Some(b'}') => {
                            self.pos += 1;
                            return Ok(Value::Obj(members));
                        }
                        _ => return Err(err(self.pos, "',' ou '}' attendu")),
                    }
                }
            }
            Some(c) if c == b'-' || c.is_ascii_digit() => self.parse_number(stats),
            Some(_) => Err(err(self.pos, "valeur attendue")),
        }
    }

    fn parse_lit(&mut self, lit: &str, v: Value) -> Result<Value, ParseError> {
        if self.s[self.pos..].starts_with(lit.as_bytes()) {
            self.pos += lit.len();
            Ok(v)
        } else {
            Err(err(self.pos, "littéral invalide"))
        }
    }

    fn parse_string(&mut self, stats: &mut Stats) -> Result<String, ParseError> {
        // self.peek() == '"'
        self.pos += 1;
        let mut start = self.pos;
        let mut out: Option<String> = None; // alloué seulement s'il y a un échappement (fast path)
        loop {
            let c = match self.peek() {
                None => return Err(err(self.pos, "chaîne non terminée")),
                Some(c) => c,
            };
            match c {
                b'"' => {
                    let raw = &self.s[start..self.pos];
                    self.pos += 1;
                    let s = match &mut out {
                        Some(buf) => {
                            buf.push_str(String::from_utf8_lossy(raw).as_ref());
                            std::mem::take(buf)
                        }
                        None => String::from_utf8_lossy(raw).into_owned(),
                    };
                    stats.plus_grande_chaine = stats.plus_grande_chaine.max(s.len());
                    return Ok(s);
                }
                b'\\' => {
                    let raw = &self.s[start..self.pos];
                    match &mut out {
                        Some(buf) => buf.push_str(&String::from_utf8_lossy(raw)),
                        None => out = Some(String::from_utf8_lossy(raw).into_owned()),
                    }
                    self.pos += 1;
                    let e = match self.peek() {
                        None => return Err(err(self.pos, "échappement non terminé")),
                        Some(e) => e,
                    };
                    self.pos += 1;
                    let buf = out.as_mut().unwrap(); // garanti Some par le match ci-dessus
                    match e {
                        b'"' => buf.push('"'),
                        b'\\' => buf.push('\\'),
                        b'/' => buf.push('/'),
                        b'b' => buf.push('\u{08}'),
                        b'f' => buf.push('\u{0C}'),
                        b'n' => buf.push('\n'),
                        b'r' => buf.push('\r'),
                        b't' => buf.push('\t'),
                        b'u' => {
                            stats.vrais_unicode_escape += 1;
                            let cp = self.parse_hex4()?;
                            if (0xD800..0xDC00).contains(&cp) {
                                // high surrogate : exiger \uDC00-\uDFFF juste après
                                if self.peek() == Some(b'\\') && self.s.get(self.pos + 1) == Some(&b'u') {
                                    let save = self.pos;
                                    self.pos += 2;
                                    let lo = self.parse_hex4()?;
                                    if (0xDC00..0xE000).contains(&lo) {
                                        stats.paires_surrogate += 1;
                                        let c = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
                                        buf.push(char::from_u32(c).unwrap_or('\u{FFFD}'));
                                    } else {
                                        stats.surrogates_orphelins += 1;
                                        buf.push('\u{FFFD}');
                                        self.pos = save;
                                        self.pos += 2; // relire le \uXXXX tel quel après
                                        let lo2 = self.parse_hex4()?;
                                        buf.push(char::from_u32(lo2).unwrap_or('\u{FFFD}'));
                                    }
                                } else {
                                    stats.surrogates_orphelins += 1;
                                    buf.push('\u{FFFD}');
                                }
                            } else if (0xDC00..0xE000).contains(&cp) {
                                stats.surrogates_orphelins += 1;
                                buf.push('\u{FFFD}');
                            } else {
                                buf.push(char::from_u32(cp).unwrap_or('\u{FFFD}'));
                            }
                        }
                        _ => return Err(err(self.pos - 1, "échappement invalide")),
                    }
                    start = self.pos; // le prochain segment brut repart d'ici
                }
                c if c < 0x20 => return Err(err(self.pos, "caractère de contrôle non échappé")),
                _ => self.pos += 1,
            }
        }
    }

    fn parse_hex4(&mut self) -> Result<u32, ParseError> {
        if self.pos + 4 > self.s.len() {
            return Err(err(self.pos, "\\uXXXX incomplet"));
        }
        let hex = std::str::from_utf8(&self.s[self.pos..self.pos + 4])
            .map_err(|_| err(self.pos, "\\uXXXX non UTF-8"))?;
        let cp = u32::from_str_radix(hex, 16).map_err(|_| err(self.pos, "\\uXXXX invalide"))?;
        self.pos += 4;
        Ok(cp)
    }

    fn parse_number(&mut self, stats: &mut Stats) -> Result<Value, ParseError> {
        let start = self.pos;
        if self.peek() == Some(b'-') {
            self.pos += 1;
        }
        // int = zero / (digit1-9 *digit)
        match self.peek() {
            Some(b'0') => {
                self.pos += 1;
                if self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                    return Err(err(self.pos, "zero initial interdit"));
                }
            }
            Some(c) if c.is_ascii_digit() => {
                while self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                    self.pos += 1;
                }
            }
            _ => return Err(err(self.pos, "nombre invalide")),
        }
        // frac
        if self.peek() == Some(b'.') {
            self.pos += 1;
            if !self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                return Err(err(self.pos, "chiffre attendu après '.'"));
            }
            while self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                self.pos += 1;
            }
        }
        // exp
        if matches!(self.peek(), Some(b'e') | Some(b'E')) {
            stats.nombres_exposant += 1;
            self.pos += 1;
            if matches!(self.peek(), Some(b'+') | Some(b'-')) {
                self.pos += 1;
            }
            if !self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                return Err(err(self.pos, "chiffre attendu dans l'exposant"));
            }
            while self.peek().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                self.pos += 1;
            }
        }
        let raw = std::str::from_utf8(&self.s[start..self.pos]).unwrap().to_string();
        if raw.chars().all(|c| c.is_ascii_digit()) && raw.len() >= stats.plus_grand_entier.len() {
            stats.plus_grand_entier = raw.clone();
        }
        Ok(Value::Num(Number { raw }))
    }
}

// ---------------- helpers de construction ----------------

impl Value {
    pub fn obj(pairs: Vec<(&str, Value)>) -> Value {
        Value::Obj(pairs.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
    }
    pub fn str(s: impl Into<String>) -> Value {
        Value::Str(s.into())
    }
    pub fn num_u64(n: u64) -> Value {
        Value::Num(Number {
            raw: n.to_string(),
        })
    }
    pub fn num_i64(n: i64) -> Value {
        Value::Num(Number {
            raw: n.to_string(),
        })
    }
    pub fn arr(items: Vec<Value>) -> Value {
        Value::Arr(items)
    }
}

// ---------------- tests ----------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn litteraux() {
        assert_eq!(parse("null").unwrap(), Value::Null);
        assert_eq!(parse("true").unwrap(), Value::Bool(true));
        assert_eq!(parse(" false ").unwrap(), Value::Bool(false));
        assert!(parse("nul").is_err());
        assert!(parse("").is_err());
        assert!(parse("null x").is_err());
    }

    #[test]
    fn nombres_grammaire() {
        for ok in ["0", "-0", "1", "-2.5", "1e10", "1E-3", "-2.5e+8", "9007199254740993"] {
            assert!(parse(ok).is_ok(), "devrait passer: {ok}");
        }
        for ko in ["01", "1.", ".5", "+1", "1e", "--1", "0x1"] {
            assert!(parse(ko).is_err(), "devrait échouer: {ko}");
        }
        // exact au-delà de 2^53
        let v = parse("9007199254740993").unwrap();
        assert_eq!(v.as_u64(), Some(9007199254740993));
        let big = parse("123456789012345678901234567890").unwrap();
        assert_eq!(big.as_u64(), None);
        assert_eq!(
            match big {
                Value::Num(n) => n.raw().to_string(),
                _ => String::new(),
            },
            "123456789012345678901234567890"
        );
    }

    #[test]
    fn echappements() {
        let v = parse(r#""a\"b\\c\/d\be\ff\ng\rh\ti""#).unwrap();
        assert_eq!(v.as_str().unwrap(), "a\"b\\c/d\u{08}e\u{0C}f\ng\rh\ti");
        assert!(parse(r#""\x""#).is_err());
        // caractère de contrôle brut (< 0x20) dans une chaîne : refusé
        assert!(parse("\"\u{01}\"").is_err());
    }

    #[test]
    fn unicode_surrogates() {
        let v = parse(r#""\uD83D\uDE00""#).unwrap(); // 😀
        assert_eq!(v.as_str().unwrap(), "\u{1F600}");
        let v = parse(r#""\uD83D""#).unwrap(); // orphelin -> U+FFFD
        assert_eq!(v.as_str().unwrap(), "\u{FFFD}");
        let v = parse(r#""\uDE00""#).unwrap(); // low orphelin -> U+FFFD
        assert_eq!(v.as_str().unwrap(), "\u{FFFD}");
        let v = parse(r#""\u001b""#).unwrap();
        assert_eq!(v.as_str().unwrap(), "\u{1b}");
        // contrôle brut refusé
        assert!(parse("\"a\u{01}b\"").is_err());
    }

    #[test]
    fn structure_et_profondeur() {
        let v = parse(r#"{"a":[1,2,{"b":null}],"a":3}"#).unwrap();
        assert_eq!(v.get("a").unwrap().as_array().unwrap().len(), 3);
        // clé dupliquée : get rend la première
        assert_eq!(v.get("a").unwrap().as_array().unwrap().len(), 3);
        let deep = "[".repeat(200) + &"]".repeat(200);
        assert!(parse(&deep).is_err());
        let ok = "[".repeat(100) + &"]".repeat(100);
        assert!(parse(&ok).is_ok());
    }

    #[test]
    fn virgule_finale_refusee() {
        assert!(parse(r#"{"a":1,}"#).is_err());
        assert!(parse(r#"[1,2,]"#).is_err());
    }

    #[test]
    fn round_trip() {
        let src = r#"{"n":null,"b":true,"i":-12,"f":2.5e3,"s":"a\"b\n😀","a":[1,{"k":"v"}]}"#;
        let v = parse(src).unwrap();
        let out = v.to_json();
        let v2 = parse(&out).unwrap();
        assert_eq!(v, v2);
        assert_eq!(out, r#"{"n":null,"b":true,"i":-12,"f":2.5e3,"s":"a\"b\n😀","a":[1,{"k":"v"}]}"#);
    }

    #[test]
    fn serialiseur_echappe_controle() {
        let v = Value::str("a\u{00}b\u{1f}c");
        assert_eq!(v.to_json(), r#""a\u0000b\u001fc""#);
        // DEL et non-ASCII en brut
        let v = Value::str("a\u{7f}é");
        assert_eq!(v.to_json(), "\"a\u{7f}é\"");
    }

    #[test]
    fn stats_corpus() {
        let mut st = Stats::default();
        let v = parse_stats(r#"{"a":"\uD83D\uDE00 \uD83D \u001b","n":1e5}"#, &mut st).unwrap();
        assert_eq!(st.paires_surrogate, 1);
        assert_eq!(st.surrogates_orphelins, 1);
        assert_eq!(st.vrais_unicode_escape, 3);
        assert_eq!(st.nombres_exposant, 1);
        assert!(v.get("a").is_some());
    }
}
