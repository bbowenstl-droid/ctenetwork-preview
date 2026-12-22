/* Matchup page: gets the real game from Sleeper, puts the settled board up, then runs the open once per game per phone. */
(async () => {
  'use strict';
  const M = window.CTE_OpenModel, C = window.CTE_Crests, S = window.CTE_Sleeper, LE = window.CTE_LeagueEngine, UI = window.CTE_UI, LD = window.CTE_LEAGUE_DATA;
  const $ = id => document.getElementById(id), esc = UI.esc, q = new URLSearchParams(location.search), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = p => location.pathname + '?' + new URLSearchParams(p);
  const name = id => UI.owner(id).name;
  // The shared shell writes "#main" links; this preview folder borrows the site through <base>, so send them here.
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a) { e.preventDefault(); $('main').focus(); } });
  let ctx = null, stage = null, current = null, timer = 0;

  async function load() {
    const season = LD.league.seasons[q.get('season')] ? Number(q.get('season')) : LD.league.currentSeason, id = LD.league.seasons[season].sleeperLeagueId, O = { fresh: true };
    const [snap, winners, losers] = await Promise.all([S.getLeagueSnapshot(id, O), S.getWinnersBracket(id, O), S.getLosersBracket(id, O).catch(() => [])]);
    const start = Number(snap.league.settings?.playoff_week_start || 15), done = LE.completedWeek(snap.league), now = M.currentWeek(snap.league, done), asked = Number(q.get('week')), week = Number.isInteger(asked) && asked >= 1 && asked <= start + 2 ? asked : now;
    const need = [...new Set([week, now, ...[start, start + 1, start + 2].filter(w => w <= Math.max(week, now))])], rowsByWeek = Object.fromEntries(await Promise.all(need.map(async w => [w, await S.getMatchups(id, w, O)])));
    const lookup = UI.mapForSeason(season, snap.users, snap.rosters);
    return { season, id, snap, start, done, now, week, rowsByWeek, lookup, losers, winners: M.resolveBracket(winners, rowsByWeek, start, done), seeds: seeds(snap.rosters, lookup) };
  }
  /** Four division winners by record then points, then the two best of the rest: the league's own rule. */
  function seeds(rosters, lookup) {
    try { return Object.fromEntries(window.CTE2Playoffs.field(rosters.map(r => ({ id: String(r.roster_id), division: r.settings.division, w: r.settings.wins, l: r.settings.losses, t: r.settings.ties || 0, pf: r.settings.fpts + (r.settings.fpts_decimal || 0) / 100 }))).map((r, i) => [r.id, i + 1])); } catch (_) { return {}; }
  }
  const owner = (c, r, w) => LE.ownerForHistoricalWeek(c.lookup[String(r)]?.ownerId, c.season, w);
  function games(c, week) {
    return M.weekGames({ week, start: c.start, rows: c.rowsByWeek[week], winners: c.winners, losers: c.losers }).map(g => {
      let o = [0, 1]; const s = g.rosters.map(r => c.seeds[r] || 99); if (s[1] < s[0]) o = [1, 0];
      return { ...g, rosters: o.map(i => g.rosters[i]), rows: o.map(i => g.rows[i]), owners: o.map(i => owner(c, g.rosters[i], week)), week };
    }).filter(g => g.owners.every(Boolean));
  }
  function when(c, week) {
    const base = window.CTE_CALENDAR?.seasons?.[c.season]?.week1Sunday; if (!base) return '';
    const sun = new Date(base + 'T12:00:00Z'); sun.setUTCDate(sun.getUTCDate() + 7 * (week - 1)); const f = n => { const d = new Date(sun); d.setUTCDate(d.getUTCDate() + n); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
    return `${f(-3)} to ${f(1)}`;
  }
  function view(c, g, met, sample) {
    const rows = g.rows, scores = rows.map(M.points), state = sample ? 'live' : M.status(g.week, c.done, rows.filter(Boolean)), post = g.week >= c.start, ids = g.owners;
    const sides = g.rosters.map((r, i) => {
      const st = c.snap.rosters.find(x => x.roster_id === r).settings, rec = `${st.wins}–${st.losses}${st.ties ? '–' + st.ties : ''}`, seed = post && c.seeds[r] ? `No. ${c.seeds[r]} seed` : '';
      const team = c.season === LD.league.currentSeason ? (c.lookup[r].sleeperTeamName || '').trim() : '';
      return { id: ids[i], name: name(ids[i]), team, seed, record: rec, score: state === 'upcoming' ? null : scores[i] ?? 0, tones: C.tones(window.CTE_Teams.franchiseOf(ids[i])), plate: seed ? `${seed}, ${rec}` : `${rec}`, road: post ? M.road(r, g.week, c.start, c.winners, c.rowsByWeek, x => name(owner(c, x, g.week - 1))) : null };
    });
    const s = M.series(met || [], ...ids); s.met = s.met.filter(x => x.season < c.season || (x.season === c.season && (x.week < g.week || (state === 'final' && x.week === g.week))));
    s.w = s.met.filter(x => x.a > x.b).length; s.l = s.met.filter(x => x.a < x.b).length;
    const last = s.met[0] && { ...s.met[0], season: s.met[0].season === c.season ? null : s.met[0].season };
    return { key: `${c.season}-${g.week}-${ids.join('-')}`, season: c.season, week: g.week, label: g.label, knockout: g.knockout, sides, state, sample: !!sample, series: s, met: !!met,
      angle: M.kin(...ids) || (met && s.met.length ? M.seriesLine(s, name(ids[0]), name(ids[1])) : null), when: when(c, g.week), share: M.territory(sides[0].score, sides[1].score, state),
      receipt: M.receipt({ state, a: sides[0].score, b: sides[1].score, nameA: name(ids[0]), nameB: name(ids[1]), last }) };
  }
  function below(c, g, v) {
    const [a, b] = v.sides, ta = a.tones[0], tb = b.tones[0];
    $('moSeries').innerHTML = !v.met ? '<h2>Past meetings</h2><p class="mo-note">Loading every meeting.</p>' : `<h2>${esc(v.series.met.length ? M.seriesLine(v.series, a.name, b.name) : 'First meeting')}</h2><ol class="mo-meet">${v.series.met.map(m => `<li><div class="row"><b class="${m.a > m.b ? 'w' : ''}">${esc(a.name)} ${M.fmt(m.a)}</b><span>Week ${m.week}, ${m.season}</span><b class="${m.b > m.a ? 'w' : ''}">${M.fmt(m.b)} ${esc(b.name)}</b></div><div class="mo-cut" style="--a:${ta};--b:${tb};--cut:${(M.territory(m.a, m.b, 'final') * 100).toFixed(1)}%" aria-hidden="true"><i></i></div></li>`).join('')}</ol>`;
    const link = (x, cut) => { const [m, n] = x.sides; return `<a class="mo-game" style="--a:${m.tones[0]};--b:${n.tones[0]};--cut:${(cut * 100).toFixed(1)}%" href="${esc(page({ season: c.season, week: x.week, owners: x.sides.map(s => s.id).join('-') }))}" aria-label="${esc(`${m.name} vs. ${n.name}, week ${x.week} ${x.label}`)}">${C.svg(m.id)}${C.svg(n.id)}<span><b>${esc(m.name)}${m.score == null ? '' : ' ' + M.fmt(m.score)}</b><b>${n.score == null ? '' : M.fmt(n.score) + ' '}${esc(n.name)}</b></span></a>`; };
    const weeks = [...new Set([c.now, c.now - 1, g.week])].filter(w => w >= c.start && c.rowsByWeek[w]);
    $('moGames').innerHTML = weeks.map(w => { const list = games(c, w).filter(x => !(w === g.week && x.owners.join() === g.owners.join() && !v.sample) && x.label !== 'Consolation').map(x => view(c, x, null)); return list.length ? `<section><h2>Week ${w} playoff games</h2><div class="mo-games">${list.map(x => link(x, x.share)).join('')}</div></section>` : ''; }).join('');
  }
  async function starters(c, g, v) {
    const rows = g.rows, host = $('moLines'); if (!rows.every(r => r?.starters?.length)) { host.innerHTML = ''; return; }
    let names = {}; try { names = await (await fetch('data/cte-player-labels.json')).json(); } catch (_) {}
    const ids = rows.flatMap(r => r.starters), draw = () => { const cell = (r, i) => { const p = r.starters[i]; if (!p || p === '0') return 'Empty slot'; return `${esc(names[p] || 'Player ' + p)}${v.state === 'upcoming' ? '' : `<b>${M.fmt(r.starters_points?.[i] ?? r.players_points?.[p] ?? 0)}</b>`}`; };
      host.innerHTML = `<h2>${v.state === 'upcoming' ? 'Lineups right now' : 'Starters'}</h2><table class="mo-lines"><thead><tr>${v.sides.map(s => `<th scope="col" style="--team:${s.tones[0]}">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${rows[0].starters.map((_, i) => `<tr><td>${cell(rows[0], i)}</td><td>${cell(rows[1], i)}</td></tr>`).join('')}</tbody></table>`; };
    draw(); if (ids.some(p => p !== '0' && !names[p])) try { const all = await S.getNFLPlayers(); for (const p of ids) if (!names[p] && all[p]) names[p] = all[p].full_name || [all[p].first_name, all[p].last_name].join(' '); draw(); } catch (_) {}
  }
  const seen = { get: k => { try { return localStorage.getItem('cte_open_' + k); } catch (_) { return null; } }, set: k => { try { localStorage.setItem('cte_open_' + k, '1'); } catch (_) {} } };
  const speak = v => { $('moTitle').textContent = `${v.sides[0].name} vs. ${v.sides[1].name}, week ${v.week} ${v.label.toLowerCase()}`; document.title = `${v.sides[0].name} vs. ${v.sides[1].name} · Channel 67 Sports`; $('moStatus').textContent = v.state === 'upcoming' ? 'Not started.' : `${v.state === 'final' ? 'Final' : 'Live'}: ${v.sides.map(s => `${s.name} ${M.fmt(s.score)}`).join(', ')}.`; };

  try {
    ctx = await load();
    const list = games(ctx, ctx.week), want = (q.get('owners') || '').split('-').sort().join(), mine = (() => { try { return localStorage.getItem('cte_my_team'); } catch (_) { return null; } })();
    current = list.find(g => [...g.owners].sort().join() === want) || (!want && list.find(g => g.owners.includes(mine))) || (!want && list[0]);
    if (!current) throw new Error(list.length || want ? 'That matchup is not on the schedule for this week.' : 'This week’s matchups have not been posted yet.');
    const demo = window.CTE_OPEN_SAMPLE && q.get('sample') === 'live' ? window.CTE_OPEN_SAMPLE : null; if (demo) current = demo.apply(current);
    let met = null; const first = view(ctx, current, null, demo); speak(first); $('moWait').hidden = true;
    const host = $('stage'); await Promise.race([document.fonts.load('italic 800 40px Barlow67').catch(() => {}), new Promise(r => setTimeout(r, 900))]);
    const put = v => { stage?.destroy(); stage = window.__stage = new window.CTE_MatchupStage(host, v, { reduced, onEnd: () => seen.set(v.key) }); };
    put(first); stage.finish = stage.finish.bind(stage); stage.el.classList.add('is-set'); stage.draw(1e9); below(ctx, current, first); starters(ctx, current, first);
    // Past meetings feed the receipt. Give them a moment, never more: the open runs without them if Sleeper is slow.
    const history = Promise.all([window.CTE_StatsEngine.loadAllSeasons()]).then(([all]) => { met = all.flatMap(a => a.games); }).catch(() => {});
    await Promise.race([history, new Promise(r => setTimeout(r, 1800))]);
    let v = view(ctx, current, met, demo); put(v); below(ctx, current, v);
    history.then(() => { if (!v.met && met) { v = view(ctx, current, met, demo); below(ctx, current, v); } });
    if (!reduced && (q.get('open') === '1' || !seen.get(v.key)) && q.get('open') !== '0') stage.play(); else { stage.el.classList.add('is-set'); stage.draw(1e9); }
    document.documentElement.dataset.open = 'ready';
    const apply = () => { v = view(ctx, current, met, demo); speak(v); stage.update(v); starters(ctx, current, v); };
    if (demo) timer = setInterval(() => { if (stage.t == null && !document.hidden) { current = demo.tick(current); apply(); } }, 3600);
    else if (v.state !== 'final') {
      const poll = async () => { if (document.hidden || stage.t != null) return; try { const [league, rows] = await Promise.all([S.getLeague(ctx.id, { fresh: true }), S.getMatchups(ctx.id, current.week, { fresh: true })]); ctx.snap.league = league; ctx.done = LE.completedWeek(league); ctx.rowsByWeek[current.week] = rows; current = { ...current, rows: current.rosters.map(r => rows.find(x => x.roster_id === r)) }; if (stage.t == null) apply(); } catch (_) { /* keep the last good score up */ } };
      timer = setInterval(poll, 60000); document.addEventListener('visibilitychange', poll);
    }
  } catch (e) { $('moWait').hidden = false; $('moWait').textContent = /Sleeper|fetch|network/i.test(e.message) ? 'Sleeper isn’t answering. Pull down to try again.' : e.message; $('moTitle').textContent = 'Matchup'; }
})();
