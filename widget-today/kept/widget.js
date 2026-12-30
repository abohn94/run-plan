// Personal Run: today's check-in, then the run or the lift. Each button opens the app at that screen.
const APP = "https://abohn94.github.io/run-plan/#/go/";
const M = Modifier, P = ColorProvider;
const K = { ground: P("#2046B4", "#132D77"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#CED6EF", "#BDC5D9"), muted: P("#C7D1EC", "#A5AFCB"), box: P("#173796", "#0B1F5B"), line: P("#758CD0", "#6D7DAB"), accent: P("#F6DA6F", "#F6DA6F"), onAccent: P("#132D77", "#132D77"), track: P("#4665C1", "#495D96") };
const { Normal, Medium, SemiBold, Bold } = FontWeight;
const line = (width = 2, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap }) });
const GLYPHS = {
  walk: "M12.4 3.6A1.2 1.2 0 1 1 10 3.6A1.2 1.2 0 1 1 12.4 3.6ZM5.6 10.4L7 7.6L10.2 6.8L12.2 9.6L14.6 10.4M10.2 6.8L9 11.4L11.8 13.6L12.4 17.4M9 11.4L8.2 14.4L6 17.2",
  weight: "M4.6 5.6L7 5.6L7 14.4L4.6 14.4ZM13 5.6L15.4 5.6L15.4 14.4L13 14.4ZM7 10L13 10M2.4 8L2.4 12M17.6 8L17.6 12",
  leaf: "M16.6 3.4C17.2 11.4 13.6 15.6 9 15.6C6.2 15.6 4.4 13.8 4.4 11C4.4 6.4 8.6 2.8 16.6 3.4ZM3 17L11.4 8.6",
};
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });
// DATES
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const pill = (text, onClick, m = M, high = 40, icon) => Button(m.height(high), { onClick, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: K.accent, contentColor: K.onAccent }), contentPadding: PaddingValues({ horizontal: 12 }) }, icon ? [icon, Spacer(M.width(6))] : null, say(text, 15, SemiBold));
const quiet = (text, onClick, m = M, high = 40) => OutlinedButton(m.height(high), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say(text, 15, Medium));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const tick = (done, says) => Box((done ? M.size(22).background(K.accent, CircleShape) : M.size(22).border(2, K.soft, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: K.onAccent, bold: true }) : null);
// The two-step track: check in, then train. The stop that is next is lit.
const lane = (K, share, head, says) => Box(M.fillMaxWidth().height(36).semantics({ contentDescription: says }), { contentAlignment: Alignment.CenterStart }, Box(M.fillMaxWidth().height(12).background(K.track, CircleShape)), Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, Box(M.weight(Math.max(0.001, share || 0)).height(12).background(K.accent, RoundedCornerShape({ topStart: 6, bottomStart: 6 }))), Box(M.size(36).background(K.accent, CircleShape), { contentAlignment: Alignment.Center }, head), Spacer(M.weight(Math.max(0.001, 1 - (share || 0))))));
const track = (done, named) => Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(4) },
  lane(K, done ? 1 : 0, done ? glyph("walk", 20, K.onAccent) : say("1", 17, Bold, K.onAccent), done ? "Checked in, now train" : "Check in, then train"),
  named ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.SpaceBetween }, say("Step 1", 13, Normal, K.soft), say("Step 2", 13, Normal, K.soft)) : null);
// A session key (small, wide): its sign over its name. Run and Lift lit, the rest day quiet.
const key = (g, word, url, lit, m, high = 52, says) => Box(m.height(high).clip(RoundedCornerShape(12)).background(lit ? K.accent : K.box).clickable(openUrl(url)), { contentAlignment: Alignment.Center },
  Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(2) }, glyph(g, 20, lit ? K.onAccent : K.ink, false, word ? M : M.semantics({ contentDescription: says })), word ? say(word, 13, SemiBold, lit ? K.onAccent : K.ink) : null));
// A session row (tall and large): a tile, its name and what it opens.
const row = (s, k, W) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(openUrl(APP + s[3])), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(12) },
  W >= 160 ? Box(M.size(36).background(K.box, RoundedCornerShape(12)), { contentAlignment: Alignment.Center }, glyph(s[0], 20, K.ink)) : null,
  Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(s[1], 15, SemiBold, K.ink), say(s[2], 15, Normal, K.soft, M, { maxLines: 2 })),
  W >= 200 ? Icon("caretRight", M.size(20), { tint: K.soft }) : null);
const SESSIONS = [["walk", "Run", "Today's run", "run"], ["weight", "Lift", "Start or resume", "lift"], ["leaf", "Rest day", "Shin & prehab", "prehab"]];

widget = {
  initialState: { ci: null },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    toggle(ctx, a) { ctx.state.ci = a?.value ?? ctx.state.ci !== dayOf(ctx.now, ctx.timeZone) ? dayOf(ctx.now, ctx.timeZone) : null; },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), today = dayOf(ctx.now, ctx.timeZone), done = ctx.state.ci === today, fs = Math.min(ctx.fontScale, 1.3);
    const date = sayDay(today, ctx.locale, W < 150 ? { month: "short", day: "numeric" } : undefined);
    const flat = H < 160, roomy = H >= 190;
    // The check-in mark: an empty ring to tick when done, filled after. It stays at the top end in each state.
    const worded = W >= 200 && !flat;
    const mark = Row(M.size(worded ? 124 : 40, 40).clip(CircleShape).toggleable(done, action("toggle"), { role: Role.Checkbox }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6, Alignment.End) },
      worded ? say(done ? "Checked in" : "Mark done", 13, Normal, K.soft) : null, Box(M.size(40), { contentAlignment: Alignment.Center }, tick(done, done ? "Checked in" : "Check-in not done")));
    const ciBtn = (high = 40) => pill(W >= 200 ? "Open check-in" : "Open", openUrl(APP + "checkin"), M.fillMaxWidth(), high, Icon("arrowOutSquare", M.size(20), { bold: true }));
    const keys = (m, high, n = 3) => { const kw = (W - 2 * E - 8 * (n - 1)) / n; return Row(m.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
      key("walk", "Run", APP + "run", true, M.weight(1), high), key("weight", "Lift", APP + "lift", true, M.weight(1), high),
      n > 2 ? key("leaf", kw >= 96 * fs ? "Rest day" : kw >= 56 * fs ? "Rest" : null, APP + "prehab", false, M.weight(1), high, "Rest day prehab") : null); };
    const heroWord = (room, most = 34) => { const v = done ? "Train" : "Check-in"; return say(v, heroSize(v, room, most), Bold, K.ink); };
    const page = M.fillMaxSize().padding(E);
    const wrap = body => Surface({ color: K.ground, contentColor: K.ink }, body);

    if (flat && f !== "tall") {   // a phone on its side: 1 row
      return wrap(Row(M.fillMaxSize().padding({ horizontal: 16, vertical: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
        done && W < 400 ? null : Column(M.weight(1), say(sayDay(today, ctx.locale, { month: "short", day: "numeric" }), 13, Normal, K.soft), say(done ? "Train" : "Check-in", 20, Bold, K.ink)),
        done ? keys(M.weight(2.4), 48, 3) : pill("Open", openUrl(APP + "checkin")), mark));
    }
    const head = Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, say(date, 15, Normal, K.soft, M.weight(1)), mark);
    const room = W - 2 * E;
    if (f === "small") {
      const small = Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, say(done ? "Train" : "Check in", 15, Normal, K.soft, M.weight(1), { maxLines: 2 }), mark);
      const big = H - 2 * E >= 160 * fs;
      return wrap(Column(H < 180 ? M.fillMaxSize().padding({ horizontal: E, vertical: 16 }) : page, big ? head : small, big ? heroWord(room, 28) : null, Spacer(M.weight(1)), track(done, false), Spacer(M.height(8)),
        done ? keys(M, H - 2 * E >= 140 && !big ? 52 : 44, room / 3 >= 40 * fs ? 3 : 2) : pill("Open", openUrl(APP + "checkin"), M.fillMaxWidth(), 40, Icon("arrowOutSquare", M.size(20), { bold: true }))));
    }
    if (f === "wide") {   // the track beside the hero, the keys at the foot
      const named = H >= 190;
      return wrap(Column(H < 180 ? M.fillMaxSize().padding({ horizontal: E, vertical: 14 }) : page, head,
        Row(M.fillMaxWidth().weight(1), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(16) },
          Column(M.weight(1), heroWord(room / 2 - 8), named ? say(done ? "Pick a session" : "Then train", 15, Normal, K.soft) : null), Box(M.weight(1), track(done, named))),
        Spacer(M.height(8)), done ? keys(M, H >= 180 ? 52 : 44) : ciBtn()));
    }
    // tall and large: the track with its named stops, then the sessions as rows, or the check-in.
    const k = Math.min(3, Math.max(1, Math.floor((H - 2 * E - 170) / (58 * Math.min(ctx.fontScale, 1.2)))));
    const preview = H >= 400 ? Column(M.fillMaxWidth().weight(1).background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), { verticalArrangement: H >= 520 ? Arrangement.SpaceEvenly : Arrangement.spacedBy(10, Alignment.CenterVertically) },
      say(W >= 170 ? "After check-in" : "Next", 13, Normal, K.soft), SESSIONS.map(s => Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) }, Box(M.size(8).background(K.soft, CircleShape)),
        W >= 250 ? [say(s[1], 15, SemiBold, K.ink, M.weight(1)), H >= 520 ? say(s[2], 15, Normal, K.soft) : null]
          : Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(W >= 170 ? s[1] : s[1].split(" ")[0], 15, SemiBold, K.ink), H >= 520 && W >= 170 ? say(s[2], 15, Normal, K.soft) : null)))) : Spacer(M.weight(1));
    return wrap(Column(page, head, heroWord(room), say(done ? "Pick a session" : "Then train", 15, Normal, K.soft), Spacer(M.height(12)), track(done, true), Spacer(M.height(12)),
      done ? LazyColumn(M.weight(1), items(SESSIONS, { key: s => s[3] }, s => row(s, k, W)))
        : [preview, Spacer(M.height(12)), ciBtn(44)]));
  },
};
