/* PREVIEW FOLDER ONLY. Made-up live scoring so the score motion can be judged before Thursday.
 * Never copy this file to the live site: without it, ?sample=live does nothing. */
window.CTE_OPEN_SAMPLE = {
  plays: [[0, 7.4], [6.2, 0], [0, 12.9], [0, 6.1], [14.3, 0], [9.8, 0], [18.6, 0], [0, 3.5], [11.2, 0], [0, 21.7]], n: 0,
  row(g, i, points) { return { ...(g.rows[i] || { roster_id: g.rosters[i] }), points, custom_points: null, starters_points: null, players_points: null, starters: [] }; },
  /* Finishes the bracket with invented scores so the bracket and champion reveal can be watched. winner = first or second finalist. */
  bracket(c, winner) {
    const M = window.CTE_OpenModel, fake = { 16: { 2: 151.08, 5: 163.44, 9: 171.9, 3: 144.62 }, 17: { 5: 138.26, 9: 149.7, 2: 120, 3: 118 } }; if (winner === 'carter') fake[17][5] = 166.02;
    const rows = { ...c.rowsByWeek }; for (const w of [16, 17]) rows[w] = c.snap.rosters.map(r => ({ roster_id: r.roster_id, points: fake[w][r.roster_id] ?? 100, starters: [] }));
    return { ...c, rowsByWeek: rows, done: 17, winners: M.resolveBracket(c.winners, rows, c.start, 17) };
  },
  apply(g) { return { ...g, rows: [this.row(g, 0, 71.42), this.row(g, 1, 68.18)] }; },
  tick(g) { const p = this.plays[this.n++ % this.plays.length]; return { ...g, rows: g.rows.map((r, i) => this.row(g, i, Math.round((r.points + p[i]) * 100) / 100)) }; }
};
