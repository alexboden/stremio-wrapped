(function (root) {
  'use strict';

  var Icons = (typeof module !== 'undefined' && module.exports)
    ? require('./icons.js')
    : (root.StremioWrapped && root.StremioWrapped.Icons);

  function ic(name, size) {
    return Icons ? Icons.icon(name, size || 15) : '';
  }

  function createDashboardController(opts) {
    var containerEl = opts.containerEl;
    var Analytics = opts.Analytics;
    var StoryView = opts.StoryView;
    var onAction = opts.onAction || function () {};

    var currentStats = null;
    var currentFilter = 'watched';
    var currentSearch = '';
    var currentSort = 'watchMs';

    var esc = StoryView.escapeHtml;
    var renderPoster = StoryView.renderPosterHtml;
    var fmt = Analytics.formatDuration;

    function getFilteredItems() {
      if (!currentStats) return [];
      var list;
      if (currentFilter === 'watchlist') {
        list = currentStats.allItems.filter(function (i) { return i.inLibrary && !i.hasActivity; });
      } else {
        list = currentStats.activeItems.slice();
        if (currentFilter === 'movie') list = list.filter(function (i) { return i.type === 'movie'; });
        else if (currentFilter === 'series') list = list.filter(function (i) { return i.type === 'series' || i.type === 'anime'; });
        else if (currentFilter === 'completed') list = list.filter(function (i) { return i.isCompleted; });
        else if (currentFilter === 'inprogress') list = list.filter(function (i) { return !i.isCompleted && i.watchMs > 0; });
      }

      if (currentSearch.trim()) {
        var q = currentSearch.trim().toLowerCase();
        list = list.filter(function (i) {
          return i.name.toLowerCase().indexOf(q) !== -1 ||
            (i.genres && i.genres.some(function (g) { return g.toLowerCase().indexOf(q) !== -1; }));
        });
      }

      list.sort(function (a, b) {
        if (currentSort === 'recent') {
          var ta = a.activityDate ? a.activityDate.getTime() : 0;
          var tb = b.activityDate ? b.activityDate.getTime() : 0;
          return tb - ta;
        }
        if (currentSort === 'name') return a.name.localeCompare(b.name);
        if (currentSort === 'year') return (b.releaseYear || 0) - (a.releaseYear || 0);
        if (b.watchMs !== a.watchMs) return b.watchMs - a.watchMs;
        return (b.episodesWatched || 0) - (a.episodesWatched || 0);
      });

      return list;
    }

    function renderMediaGrid() {
      var gridEl = containerEl.querySelector('#dashMediaGrid');
      var countEl = containerEl.querySelector('#dashResultCount');
      if (!gridEl) return;

      var items = getFilteredItems();
      if (countEl) {
        countEl.textContent = items.length + ' ' + (items.length === 1 ? 'title' : 'titles');
      }

      if (items.length === 0) {
        gridEl.innerHTML = '<p style="grid-column:1/-1;color:var(--text-muted);padding:18px 0;">No titles match this filter.</p>';
        return;
      }

      gridEl.innerHTML = items.map(function (it) {
        var pct = Math.round((it.progressRatio || 0) * 100);
        var metaParts = [];
        if (it.watchMs > 0) metaParts.push(fmt(it.watchMs));
        if ((it.type === 'series' || it.type === 'anime') && it.episodesWatched > 0) {
          metaParts.push(it.episodesWatched + (it.episodesWatched === 1 ? ' ep' : ' eps'));
        }
        if (it.releaseYear) metaParts.push(String(it.releaseYear));
        if (it.imdbRating) metaParts.push(it.imdbRating.toFixed(1) + ' IMDb');

        var statusHtml = '';
        if (it.isCompleted) statusHtml = '<span class="media-status-tag done">Done</span>';
        else if (it.watchMs > 0) statusHtml = '<span class="media-status-tag wip">' + pct + '%</span>';

        return (
          '<article class="media-card">' +
            '<div class="media-poster-box">' +
              renderPoster(it) +
              '<span class="media-type-tag">' + esc(it.type) + '</span>' +
              statusHtml +
            '</div>' +
            '<div class="media-body">' +
              '<div class="media-title" title="' + esc(it.name) + '">' + esc(it.name) + '</div>' +
              '<div class="media-meta">' + esc(metaParts.join(' · ') || 'Saved in library') + '</div>' +
              (it.genres && it.genres.length
                ? '<div class="media-meta" style="color:var(--text-muted);font-size:0.71rem;">' + esc(it.genres.slice(0, 2).join(' · ')) + '</div>'
                : '') +
              (it.hasActivity
                ? '<div class="media-progress"><div class="media-progress-track"><div class="media-progress-fill" style="width:' + Math.max(4, pct) + '%"></div></div></div>'
                : '') +
            '</div>' +
          '</article>'
        );
      }).join('');
    }

    function render(stats) {
      currentStats = stats;

      // Spotlight #1 Card
      var top = stats.topTitle;
      var spotlightHtml = top
        ? (
          '<aside class="spotlight-card">' +
            ((top.posterHD || top.poster) ? '<div class="spotlight-bg" style="background-image:url(\'' + esc(top.posterHD || top.poster) + '\')"></div>' : '') +
            '<div class="spotlight-poster">' + renderPoster(top) + '</div>' +
            '<div class="spotlight-info">' +
              '<span class="method-badge">' + ic('award', 12) + ' #1 MOST WATCHED</span>' +
              '<h2>' + esc(top.name) + '</h2>' +
              '<div class="spotlight-meta">' +
                '<span>' + esc(fmt(top.watchMs)) + '</span>' +
                (top.episodesWatched ? '<span>· ' + top.episodesWatched + ' eps</span>' : '') +
                (top.releaseYear ? '<span>· ' + top.releaseYear + '</span>' : '') +
                (top.imdbRating ? '<span>· ' + top.imdbRating.toFixed(1) + ' IMDb</span>' : '') +
              '</div>' +
            '</div>' +
          '</aside>'
        )
        : (
          '<aside class="spotlight-card">' +
            '<div class="spotlight-info">' +
              '<span class="method-badge">NO ACTIVITY</span>' +
              '<h2>Switch timeframe</h2>' +
              '<div class="spotlight-meta"><span>Select All Time above to view all watched titles.</span></div>' +
            '</div>' +
          '</aside>'
        );

      // Monthly chart bars
      var maxMonth = Math.max.apply(null, stats.monthly.map(function (m) { return m.watchMs > 0 ? m.watchMs : m.count; }).concat([1]));
      var monthBarsHtml = stats.monthly.map(function (m) {
        var val = m.watchMs > 0 ? m.watchMs : m.count;
        var hPct = val > 0 ? Math.max(10, Math.round((val / maxMonth) * 100)) : 3;
        var isPeak = stats.peakMonth && stats.peakMonth.index === m.index;
        var topLbl = m.watchMs > 0 ? (m.hours >= 1 ? m.hours + 'h' : Math.round(m.watchMs / 60000) + 'm') : (m.count > 0 ? m.count : '');
        return (
          '<div class="dash-bar-col' + (isPeak ? ' peak' : '') + '" title="' + esc(m.name + ': ' + fmt(m.watchMs) + ' (' + m.count + ' titles)') + '">' +
            '<span class="dash-bar-val">' + esc(topLbl) + '</span>' +
            '<div class="dash-bar-stick" style="height:' + hPct + '%"></div>' +
            '<span class="dash-bar-lbl">' + esc(m.short) + '</span>' +
          '</div>'
        );
      }).join('');

      // 24-Hour activity sparkline bars
      var maxHour = Math.max.apply(null, stats.hoursOfDay.map(function (h) { return h.count; }).concat([1]));
      var hourBarsHtml = stats.hoursOfDay.map(function (h) {
        var hPct = h.count > 0 ? Math.max(12, Math.round((h.count / maxHour) * 100)) : 5;
        var isPeak = stats.chronotype.peakHour === h.hour && h.count > 0;
        var hr12 = h.hour % 12 === 0 ? 12 : (h.hour % 12);
        var ampm = h.hour >= 12 ? 'PM' : 'AM';
        return '<div class="hour-bar' + (isPeak ? ' peak' : '') + '" style="height:' + hPct + '%" title="' + hr12 + ' ' + ampm + ': ' + h.count + ' sessions"></div>';
      }).join('');

      // Day of week bars
      var maxDow = Math.max.apply(null, stats.daysOfWeek.map(function (d) { return d.watchMs > 0 ? d.watchMs : d.count; }).concat([1]));
      var dowHtml = stats.daysOfWeek.map(function (d) {
        var val = d.watchMs > 0 ? d.watchMs : d.count;
        var wPct = val > 0 ? Math.max(6, Math.round((val / maxDow) * 100)) : 0;
        var isPeak = stats.peakDay && stats.peakDay.index === d.index;
        return (
          '<div class="dow-row' + (isPeak ? ' peak' : '') + '">' +
            '<span>' + esc(d.short) + '</span>' +
            '<div class="dow-track"><div class="dow-fill" style="width:' + wPct + '%"></div></div>' +
            '<span style="text-align:right;color:var(--text-muted);">' + esc(d.watchMs > 0 ? fmt(d.watchMs) : (d.count + '×')) + '</span>' +
          '</div>'
        );
      }).join('');

      // Top 5 panel
      var top5Html = stats.topTitles.length
        ? stats.topTitles.map(function (it, idx) {
            var maxMs = Math.max(1, stats.topTitles[0].watchMs);
            var wPct = Math.max(8, Math.round((it.watchMs / maxMs) * 100));
            return (
              '<div class="rank-row">' +
                '<div class="rank-num">0' + (idx + 1) + '</div>' +
                '<div class="rank-poster">' + renderPoster(it) + '</div>' +
                '<div class="rank-info">' +
                  '<div class="rank-name">' + esc(it.name) + '</div>' +
                  '<div class="rank-meta">' + esc(it.type) + (it.episodesWatched ? ' · ' + it.episodesWatched + ' eps' : '') + (it.releaseYear ? ' · ' + it.releaseYear : '') + '</div>' +
                  '<div class="rank-bar-bg"><div class="rank-bar-fill" style="width:' + wPct + '%"></div></div>' +
                '</div>' +
                '<div class="rank-time">' + esc(fmt(it.watchMs)) + '</div>' +
              '</div>'
            );
          }).join('')
        : '<p style="color:var(--text-muted);margin:0;">No watched titles in this timeframe.</p>';

      // Genres + Addons
      var genresBlock = stats.topGenres.length
        ? '<div class="genre-pills" style="margin:0;">' +
            stats.topGenres.map(function (g, idx) {
              return '<span class="genre-pill' + (idx === 0 ? ' top' : '') + '">' + esc(g.name) + ' · ' + g.count + '</span>';
            }).join('') +
          '</div>'
        : '<p style="color:var(--text-muted);margin:0;font-size:0.86rem;">Click <strong>Enrich Genres</strong> in the toolbar to load genres &amp; IMDb ratings from Stremio’s public Cinemeta API.</p>';

      var addonsBlock = stats.addons && stats.addons.items.length
        ? '<div class="addon-chip-grid" style="margin:10px 0 0;">' +
            stats.addons.items.map(function (a) {
              return '<span class="addon-pill' + (!a.official ? ' community' : '') + '">' +
                ic(a.official ? 'layers' : 'zap', 12) + ' ' + esc(a.name) + (a.version ? ' <small style="opacity:0.6;">v' + esc(a.version) + '</small>' : '') +
              '</span>';
            }).join('') +
          '</div>'
        : '<p style="color:var(--text-muted);margin:0;font-size:0.86rem;">No addon manifest included in this export.</p>';

      var cIcon = Icons ? Icons.chronoIconName(stats.chronotype.key) : 'clock';

      var filters = [
        { key: 'watched', label: 'All Watched (' + stats.watchedCount + ')' },
        { key: 'movie', label: 'Movies (' + stats.moviesCount + ')' },
        { key: 'series', label: 'Series (' + stats.seriesCount + ')' },
        { key: 'completed', label: 'Completed (' + stats.completedCount + ')' },
        { key: 'inprogress', label: 'In Progress (' + stats.inProgressCount + ')' },
        { key: 'watchlist', label: 'Watchlist (' + stats.watchlistUnwatchedCount + ')' }
      ];

      containerEl.innerHTML =
        '<section class="bento-hero-grid">' +
          '<div class="dash-hero">' +
            '<div>' +
              '<div class="eyebrow-tag" style="margin-bottom:8px;">STREMIO WRAPPED · ' + esc(stats.periodLabel.toUpperCase()) + '</div>' +
              '<h1>' + esc(stats.persona.title) + '</h1>' +
              '<p>' + esc(stats.persona.tagline) +
                (stats.duplicatesRemoved > 0 ? ' · Cleaned ' + stats.duplicatesRemoved + ' duplicate export records.' : '') +
              '</p>' +
            '</div>' +
            '<div class="dash-hero-actions">' +
              '<button type="button" class="btn btn-primary" data-dash-action="replay-story">' + ic('play', 14) + ' Replay Story</button>' +
              '<button type="button" class="btn btn-secondary" data-dash-action="download-png">' + ic('download', 14) + ' Download PNG</button>' +
              '<button type="button" class="btn btn-secondary" data-dash-action="copy-text">' + ic('copy', 14) + ' Copy Summary</button>' +
            '</div>' +
          '</div>' +
          spotlightHtml +
        '</section>' +

        '<section class="kpi-grid">' +
          '<div class="kpi-card">' +
            '<div class="kpi-head"><span class="kpi-label">Watch Time</span>' + ic('clock', 15) + '</div>' +
            '<div class="kpi-value" style="color:var(--gold);">' + esc(stats.totalDurationFormatted) + '</div>' +
            '<div class="kpi-sub">' + stats.totalMinutes.toLocaleString() + ' mins · ' + stats.totalDays.toFixed(1) + ' days</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-head"><span class="kpi-label">Titles Streamed</span>' + ic('film', 15) + '</div>' +
            '<div class="kpi-value">' + stats.watchedCount.toLocaleString() + '</div>' +
            '<div class="kpi-sub">' + stats.moviesCount + ' movies · ' + stats.seriesCount + ' series</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-head"><span class="kpi-label">' + (stats.isRealDebrid && stats.totalBytesStreamed > 0 ? 'Data Streamed' : 'Episodes Decoded') + '</span>' + ic(stats.isRealDebrid && stats.totalBytesStreamed > 0 ? 'zap' : 'tv', 15) + '</div>' +
            '<div class="kpi-value" style="color:var(--sky);">' +
              (stats.isRealDebrid && stats.totalBytesStreamed > 0 ? esc(stats.totalDataFormatted) : stats.totalEpisodesWatched.toLocaleString()) +
            '</div>' +
            '<div class="kpi-sub">' +
              (stats.isRealDebrid && stats.totalBytesStreamed > 0
                ? (stats.totalEpisodesWatched + ' eps · ' + stats.itemsWith4K + ' in 4K')
                : (Math.round(stats.completionRate) + '% completion rate')) +
            '</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-head"><span class="kpi-label">Chronotype</span>' + ic(cIcon, 15) + '</div>' +
            '<div class="kpi-value" style="font-size:1.38rem;color:var(--teal);">' + esc(stats.chronotype.label.replace(/^The /, '')) + '</div>' +
            '<div class="kpi-sub">' + (stats.peakMonth ? 'Peak: ' + esc(stats.peakMonth.name) : esc(stats.chronotype.range)) + '</div>' +
          '</div>' +
        '</section>' +

        '<section class="dash-two-col">' +
          '<div class="dash-panel">' +
            '<div class="panel-head"><h3>Top Most-Watched</h3><span>BY WATCH TIME</span></div>' +
            '<div class="rank-list" style="margin-top:0;">' + top5Html + '</div>' +
          '</div>' +
          '<div class="dash-panel">' +
            '<div class="panel-head"><h3>Weekly &amp; 24-Hour Cadence</h3><span>' + (stats.peakDay ? 'PEAK: ' + esc(stats.peakDay.name.toUpperCase()) : 'BY DAY') + '</span></div>' +
            '<div class="dow-bars">' + dowHtml + '</div>' +
            '<div class="hour-chart" aria-label="24 hour watching distribution">' + hourBarsHtml + '</div>' +
            '<div class="hour-axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span></div>' +
          '</div>' +
        '</section>' +

        '<section class="dash-two-col">' +
          '<div class="dash-panel">' +
            '<div class="panel-head"><h3>Monthly Activity</h3><span>' + (stats.peakMonth ? 'PEAK: ' + esc(stats.peakMonth.name.toUpperCase()) : esc(stats.periodLabel.toUpperCase())) + '</span></div>' +
            '<div class="dash-chart-bars">' + monthBarsHtml + '</div>' +
            '<div class="fun-fact-box" style="margin-top:16px;">' + ic('sparkles', 15) + '<span>' + esc(stats.funEquivalents[0] || '') + '</span></div>' +
          '</div>' +
          '<div class="dash-panel">' +
            '<div class="panel-head"><h3>Genres &amp; Addon Stack</h3><span>' + esc(stats.setupArchetype.title.toUpperCase()) + '</span></div>' +
            genresBlock +
            '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border-subtle);">' +
              '<div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;font-family:var(--font-mono);">Installed Addons (Sanitized)</div>' +
              addonsBlock +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="dash-panel">' +
          '<div class="panel-head"><h3>Library &amp; Watch History</h3><span id="dashResultCount"></span></div>' +
          '<div class="library-controls">' +
            '<div class="filter-pills">' +
              filters.map(function (f) {
                return '<button type="button" class="filter-pill' + (f.key === currentFilter ? ' active' : '') + '" data-filter="' + f.key + '">' + esc(f.label) + '</button>';
              }).join('') +
            '</div>' +
            '<div class="search-sort-row">' +
              '<input type="search" id="dashSearchInput" class="search-input" placeholder="Search title or genre..." value="' + esc(currentSearch) + '">' +
              '<select id="dashSortSelect" class="year-select" aria-label="Sort titles">' +
                '<option value="watchMs"' + (currentSort === 'watchMs' ? ' selected' : '') + '>Sort: Most Watched</option>' +
                '<option value="recent"' + (currentSort === 'recent' ? ' selected' : '') + '>Sort: Most Recent</option>' +
                '<option value="name"' + (currentSort === 'name' ? ' selected' : '') + '>Sort: Title A–Z</option>' +
                '<option value="year"' + (currentSort === 'year' ? ' selected' : '') + '>Sort: Release Year</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div id="dashMediaGrid" class="media-grid"></div>' +
        '</section>';

      renderMediaGrid();
    }

    containerEl.addEventListener('click', function (e) {
      var actionBtn = e.target.closest('[data-dash-action]');
      if (actionBtn) {
        onAction(actionBtn.getAttribute('data-dash-action'));
        return;
      }
      var filterBtn = e.target.closest('[data-filter]');
      if (filterBtn) {
        currentFilter = filterBtn.getAttribute('data-filter');
        var pills = containerEl.querySelectorAll('[data-filter]');
        for (var i = 0; i < pills.length; i++) {
          pills[i].classList.toggle('active', pills[i] === filterBtn);
        }
        renderMediaGrid();
      }
    });

    containerEl.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'dashSearchInput') {
        currentSearch = e.target.value;
        renderMediaGrid();
      }
    });

    containerEl.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'dashSortSelect') {
        currentSort = e.target.value;
        renderMediaGrid();
      }
    });

    return {
      render: render,
      resetFilters: function () {
        currentFilter = 'watched';
        currentSearch = '';
        currentSort = 'watchMs';
      }
    };
  }

  var api = {
    createDashboardController: createDashboardController
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.DashboardView = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
