(function (root) {
  'use strict';

  var SLIDE_DURATION_MS = 7800;

  var Icons = (typeof module !== 'undefined' && module.exports)
    ? require('./icons.js')
    : (root.StremioWrapped && root.StremioWrapped.Icons);

  function ic(name, size) {
    return Icons ? Icons.icon(name, size || 15) : '';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hashGradient(seed) {
    var palettes = [
      ['#3b2a6e', '#1a152e'],
      ['#154c57', '#102438'],
      ['#6b351e', '#261412'],
      ['#2d3561', '#14182c'],
      ['#5c2038', '#1e101c'],
      ['#23403c', '#101d20']
    ];
    var h = 0;
    var s = String(seed || 'stremio');
    for (var i = 0; i < s.length; i++) {
      h = ((h << 5) - h) + s.charCodeAt(i);
      h |= 0;
    }
    var pair = palettes[Math.abs(h) % palettes.length];
    return 'linear-gradient(145deg, ' + pair[0] + ', ' + pair[1] + ')';
  }

  function renderPosterHtml(item, extraClass) {
    var fallbackStyle = 'background:' + hashGradient(item.id || item.name);
    var fallbackHtml =
      '<div class="poster-fallback" style="' + fallbackStyle + '">' +
        '<span class="pf-type">' + escapeHtml(item.type || 'title') + '</span>' +
        '<span class="pf-title">' + escapeHtml(item.name) + '</span>' +
      '</div>';

    var src = item.posterHD || item.poster;
    if (!src) return fallbackHtml;

    return (
      '<img class="poster-img ' + (extraClass || '') + '" src="' + escapeHtml(src) + '" alt="' + escapeHtml(item.name) + '" loading="eager" ' +
      'data-fallback-src="' + escapeHtml(item.poster || '') + '" ' +
      'onerror="if(this.dataset.fallbackSrc && this.src !== this.dataset.fallbackSrc){this.src=this.dataset.fallbackSrc;}else{this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';}">' +
      '<div class="poster-fallback" style="display:none;' + fallbackStyle + '">' +
        '<span class="pf-type">' + escapeHtml(item.type || 'title') + '</span>' +
        '<span class="pf-title">' + escapeHtml(item.name) + '</span>' +
      '</div>'
    );
  }

  function formatDateMonthYear(d) {
    if (!d) return '';
    return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }

  function buildSlides(stats, Analytics) {
    var slides = [];
    var period = stats.periodLabel;
    var fmt = Analytics.formatDuration;

    // 1. COVER SLIDE
    slides.push({
      id: 'cover',
      chapter: 'Intro',
      theme: 'cover',
      label: 'STREMIO WRAPPED ' + period.toUpperCase(),
      orbColors: ['#6c5ce7', '#f5c451', '#2dd4bf'],
      render: function () {
        var since = stats.user.dateRegistered ? ('Member since ' + formatDateMonthYear(stats.user.dateRegistered)) : '';
        var dedupNote = stats.duplicatesRemoved > 0
          ? ('Cleaned ' + stats.duplicatesRemoved + ' duplicate export ' + (stats.duplicatesRemoved === 1 ? 'entry' : 'entries'))
          : '';
        return (
          '<div class="slide-center-stack">' +
            '<div class="cover-year-badge anim-in">' + ic('film', 14) + ' ' + escapeHtml(period) + ' WRAPPED</div>' +
            '<h1 class="cover-title anim-in delay-1">Your year in cinema, decoded.</h1>' +
            '<p class="slide-sub anim-in delay-2">Watch timers, episode bitfields, and streaming rhythms compiled into one personal reel.</p>' +
            '<div class="cover-meta-card anim-in delay-3">' +
              '<strong>' + escapeHtml(stats.user.displayName) + '</strong>' +
              '<span>' + stats.watchedCount.toLocaleString() + ' watched ' + (stats.watchedCount === 1 ? 'title' : 'titles') +
                (since ? ' · ' + escapeHtml(since) : '') +
              '</span>' +
              (dedupNote ? '<span style="color:var(--gold);font-size:0.75rem;display:inline-flex;align-items:center;gap:5px;">' + ic('check', 13) + ' ' + escapeHtml(dedupNote) + '</span>' : '') +
            '</div>' +
          '</div>'
        );
      }
    });

    if (stats.watchedCount === 0) {
      slides.push({
        id: 'empty',
        chapter: 'Overview',
        theme: 'time',
        label: 'QUIET SEASON',
        orbColors: ['#6c5ce7', '#38bdf8', '#f5c451'],
        render: function () {
          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in">NO WATCH ACTIVITY FOUND</div>' +
              '<h2 class="slide-headline anim-in delay-1">Nothing streamed in ' + escapeHtml(period) + ' yet.</h2>' +
              '<p class="slide-sub anim-in delay-2">Try switching the year selector above to <strong>All Time</strong>, or browse your saved watchlist in Full Report mode.</p>' +
            '</div>'
          );
        }
      });
      return slides;
    }

    // 2. TOTAL WATCH TIME
    slides.push({
      id: 'time',
      chapter: 'Time',
      theme: 'time',
      label: 'TOTAL SCREEN TIME',
      orbColors: ['#f5c451', '#6c5ce7', '#38bdf8'],
      render: function () {
        var useMinutes = stats.totalMinutes < 120;
        var primaryNum = useMinutes ? stats.totalMinutes : Math.round(stats.totalHours * 10) / 10;
        var primaryUnit = useMinutes
          ? (stats.totalMinutes === 1 ? 'minute watched' : 'minutes watched')
          : (primaryNum === 1 ? 'hour watched' : 'hours watched');

        var daysVal = stats.totalDays >= 1 ? stats.totalDays.toFixed(1) + ' days' : stats.totalMinutes.toLocaleString() + ' mins';
        var fact = stats.funEquivalents[0] || '';

        return (
          '<div class="slide-center-stack">' +
            '<div class="slide-kicker anim-in">' + ic('clock', 13) + ' SCREEN TIME</div>' +
            '<h2 class="slide-headline anim-in delay-1">You pressed play and stayed locked in.</h2>' +
            '<div class="mega-number anim-in delay-2" data-count-to="' + primaryNum + '" data-decimals="' + (useMinutes ? 0 : (primaryNum >= 100 ? 0 : 1)) + '">' +
              (useMinutes ? stats.totalMinutes.toLocaleString() : primaryNum.toLocaleString()) +
            '</div>' +
            '<div class="mega-unit anim-in delay-2">' + escapeHtml(primaryUnit) + '</div>' +
            '<div class="stat-pill-row anim-in delay-3">' +
              (stats.isRealDebrid && stats.totalBytesStreamed > 0
                ? '<div class="mini-stat-box"><span class="val">' + escapeHtml(stats.totalDataFormatted) + '</span><span class="lbl">Data Streamed</span></div>'
                : '<div class="mini-stat-box"><span class="val">' + escapeHtml(daysVal) + '</span><span class="lbl">Total Runtime</span></div>') +
              '<div class="mini-stat-box"><span class="val">' + stats.watchedCount.toLocaleString() + '</span><span class="lbl">' + (stats.watchedCount === 1 ? 'Title Streamed' : 'Titles Streamed') + '</span></div>' +
            '</div>' +
            (fact ? '<div class="fun-fact-box anim-in delay-4">' + ic('sparkles', 16) + '<span>' + escapeHtml(fact) + '</span></div>' : '') +
          '</div>'
        );
      }
    });

    // 3. MOVIES VS SERIES SPLIT
    slides.push({
      id: 'split',
      chapter: 'Split',
      theme: 'split',
      label: 'MOVIES VS. SERIES',
      orbColors: ['#f25f5c', '#38bdf8', '#6c5ce7'],
      render: function () {
        var mPct = Math.round(stats.movieShare * 100);
        var sPct = Math.max(0, 100 - mPct);
        if (stats.moviesCount === 0 && stats.seriesCount === 0) {
          mPct = 0; sPct = 0;
        }
        var verdict = mPct >= 65
          ? 'Big-screen energy all year long.'
          : (sPct >= 65 ? 'You came for the long-form arcs.' : 'A balanced cinema & series diet.');

        return (
          '<div class="slide-center-stack">' +
            '<div class="slide-kicker anim-in" style="color:var(--sky);">' + ic('sliders', 13) + ' FORMAT SPLIT</div>' +
            '<h2 class="slide-headline anim-in delay-1">' + escapeHtml(verdict) + '</h2>' +
            '<div class="split-bar-track anim-in delay-2">' +
              '<div class="split-bar-movies" style="width:' + Math.max(mPct, stats.moviesCount ? 4 : 0) + '%"></div>' +
              '<div class="split-bar-series" style="width:' + Math.max(sPct, stats.seriesCount ? 4 : 0) + '%"></div>' +
            '</div>' +
            '<div class="split-cards anim-in delay-3">' +
              '<div class="split-card movies">' +
                '<div class="pct">' + mPct + '%</div>' +
                '<div class="kind">' + ic('film', 14) + ' Movies</div>' +
                '<div class="meta">' + stats.moviesCount + ' watched · ' + fmt(stats.movieWatchMs) + '</div>' +
              '</div>' +
              '<div class="split-card series">' +
                '<div class="pct">' + sPct + '%</div>' +
                '<div class="kind">' + ic('tv', 14) + ' Series</div>' +
                '<div class="meta">' + stats.seriesCount + ' watched · ' + fmt(stats.seriesWatchMs) + '</div>' +
              '</div>' +
            '</div>' +
            (stats.totalEpisodesWatched > 0
              ? '<div class="episode-callout anim-in delay-4">' +
                  '<div><span>Decoded from Stremio watched bitfields</span></div>' +
                  '<strong>' + stats.totalEpisodesWatched.toLocaleString() + ' ' + (stats.totalEpisodesWatched === 1 ? 'EP' : 'EPS') + '</strong>' +
                '</div>'
              : '') +
          '</div>'
        );
      }
    });

    // 4. TOP #1 OBSESSION
    if (stats.topTitle) {
      slides.push({
        id: 'top1',
        chapter: '#1',
        theme: 'top1',
        label: 'YOUR #1 OBSESSION',
        orbColors: ['#f5c451', '#6c5ce7', '#f25f5c'],
        posterBackdrop: stats.topTitle.posterHD || stats.topTitle.poster || '',
        render: function () {
          var t = stats.topTitle;
          var pctOfTotal = stats.totalWatchMs > 0 ? Math.round((t.watchMs / stats.totalWatchMs) * 100) : 100;
          var subline = stats.watchedCount === 1
            ? 'Your standout stream of ' + period + '.'
            : ('Claimed ' + pctOfTotal + '% of your total watch time.');

          return (
            '<div class="slide-center-stack" style="text-align:center;">' +
              '<div class="slide-kicker anim-in" style="margin:0 auto 10px;">' + ic('award', 13) + ' #1 MOST WATCHED</div>' +
              '<div class="top1-poster-wrap anim-in delay-1">' +
                renderPosterHtml(t) +
                '<span class="top1-crown">#1</span>' +
              '</div>' +
              '<h2 class="top1-title anim-in delay-2">' + escapeHtml(t.name) + '</h2>' +
              '<p class="slide-sub anim-in delay-3">' + escapeHtml(subline) + '</p>' +
              '<div class="top1-stats-strip anim-in delay-4">' +
                '<span class="stat-tag">' + ic('clock', 13) + ' ' + escapeHtml(fmt(t.watchMs)) + '</span>' +
                (t.type === 'series' && t.episodesWatched > 0
                  ? '<span class="stat-tag">' + ic('tv', 13) + ' ' + t.episodesWatched + ' ' + (t.episodesWatched === 1 ? 'episode' : 'episodes') + '</span>'
                  : '') +
                (t.type === 'movie' && t.timesWatched > 1
                  ? '<span class="stat-tag">' + ic('repeat', 13) + ' ' + t.timesWatched + '× watched</span>'
                  : '') +
                (t.releaseYear ? '<span class="stat-tag">' + ic('calendar', 13) + ' ' + t.releaseYear + '</span>' : '') +
              '</div>' +
            '</div>'
          );
        }
      });
    }

    // 5. TOP 5 LEADERBOARD
    if (stats.topTitles.length >= 2) {
      slides.push({
        id: 'top5',
        chapter: 'Top 5',
        theme: 'top5',
        label: 'TOP ' + stats.topTitles.length + ' STREAMS',
        orbColors: ['#f25f5c', '#f5c451', '#6c5ce7'],
        render: function () {
          var maxMs = Math.max(1, stats.topTitles[0].watchMs);
          var rows = stats.topTitles.map(function (it, idx) {
            var widthPct = Math.max(8, Math.round((it.watchMs / maxMs) * 100));
            var detail = it.type === 'series'
              ? ('Series' + (it.episodesWatched ? ' · ' + it.episodesWatched + ' eps' : ''))
              : ('Movie' + (it.timesWatched > 1 ? ' · ' + it.timesWatched + '×' : ''));

            return (
              '<div class="rank-row anim-in" style="animation-delay:' + (0.06 * (idx + 1)) + 's">' +
                '<div class="rank-num">0' + (idx + 1) + '</div>' +
                '<div class="rank-poster">' + renderPosterHtml(it) + '</div>' +
                '<div class="rank-info">' +
                  '<div class="rank-name">' + escapeHtml(it.name) + '</div>' +
                  '<div class="rank-meta">' + escapeHtml(detail) + '</div>' +
                  '<div class="rank-bar-bg"><div class="rank-bar-fill" style="width:' + widthPct + '%"></div></div>' +
                '</div>' +
                '<div class="rank-time">' + escapeHtml(fmt(it.watchMs)) + '</div>' +
              '</div>'
            );
          }).join('');

          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in">' + ic('film', 13) + ' THE MARQUEE</div>' +
              '<h2 class="slide-headline anim-in delay-1">Your Top ' + stats.topTitles.length + ' Titles</h2>' +
              '<div class="rank-list">' + rows + '</div>' +
            '</div>'
          );
        }
      });
    }

    // 6. STREAMING RHYTHM
    if (stats.peakMonth) {
      slides.push({
        id: 'rhythm',
        chapter: 'Rhythm',
        theme: 'rhythm',
        label: 'STREAMING RHYTHM',
        orbColors: ['#2dd4bf', '#38bdf8', '#6c5ce7'],
        render: function () {
          var maxVal = Math.max.apply(null, stats.monthly.map(function (m) { return m.watchMs > 0 ? m.watchMs : m.count; }).concat([1]));
          var bars = stats.monthly.map(function (m) {
            var val = m.watchMs > 0 ? m.watchMs : m.count;
            var hPct = val > 0 ? Math.max(12, Math.round((val / maxVal) * 100)) : 4;
            var isPeak = stats.peakMonth && m.index === stats.peakMonth.index;
            return (
              '<div class="mini-bar-col' + (isPeak ? ' peak' : '') + '">' +
                '<div class="mini-bar-stick" style="height:' + hPct + '%"></div>' +
                '<span class="mini-bar-lbl">' + m.short[0] + '</span>' +
              '</div>'
            );
          }).join('');

          var peakText = stats.peakMonth.name + ' was your peak.';
          var peakSub = stats.peakDay
            ? ('Favorite day: ' + stats.peakDay.name + ' · Peak hour: ' + stats.chronotype.peakHourLabel)
            : ('Peak hour: ' + stats.chronotype.peakHourLabel);
          var cIcon = Icons ? Icons.chronoIconName(stats.chronotype.key) : 'clock';

          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in" style="color:var(--teal);">' + ic('activity', 13) + ' WHEN YOU STREAM</div>' +
              '<h2 class="slide-headline anim-in delay-1">' + escapeHtml(peakText) + '</h2>' +
              '<p class="slide-sub anim-in delay-2">' + escapeHtml(peakSub) + '</p>' +
              '<div class="mini-bar-chart anim-in delay-3">' + bars + '</div>' +
              '<div class="chrono-card anim-in delay-4">' +
                '<div class="chrono-head">' +
                  '<span class="chrono-icon-badge">' + ic(cIcon, 17) + '</span>' +
                  '<div class="chrono-title">' + escapeHtml(stats.chronotype.label) + '</div>' +
                '</div>' +
                '<p class="chrono-desc">' + escapeHtml(stats.chronotype.desc) + ' (' + escapeHtml(stats.chronotype.range) + ')</p>' +
              '</div>' +
            '</div>'
          );
        }
      });
    }

    // 7. FINISHING HABITS
    slides.push({
      id: 'habits',
      chapter: 'Habits',
      theme: 'habits',
      label: 'WATCHING HABITS',
      orbColors: ['#f25f5c', '#f5c451', '#6c5ce7'],
      render: function () {
        var pct = Math.round(stats.completionRate);
        var radius = 36;
        var circ = 2 * Math.PI * radius;
        var offset = circ * (1 - pct / 100);

        var items = [];
        if (stats.topBingeSeries && stats.topBingeSeries.episodesWatched > 0) {
          items.push({
            label: 'Biggest Series Run',
            value: stats.topBingeSeries.name + ' (' + stats.topBingeSeries.episodesWatched + ' eps)'
          });
        }
        if (stats.topRewatched) {
          items.push({
            label: 'Most Rewatched Film',
            value: stats.topRewatched.name + ' (' + stats.topRewatched.timesWatched + '×)'
          });
        }
        items.push({
          label: 'Library Style',
          value: stats.ephemeralWatchedCount > stats.savedWatchedCount
            ? ('Spontaneous (' + stats.ephemeralWatchedCount + ' quick-watched)')
            : ('Curator (' + stats.librarySavedCount + ' saved in library)')
        });
        if (stats.watchlistUnwatchedCount > 0) {
          items.push({
            label: 'Unwatched Watchlist',
            value: stats.watchlistUnwatchedCount + ' ' + (stats.watchlistUnwatchedCount === 1 ? 'title' : 'titles') + ' queued'
          });
        }

        var listHtml = items.slice(0, 3).map(function (h) {
          return (
            '<div class="habit-item">' +
              '<div><small>' + escapeHtml(h.label) + '</small><strong>' + escapeHtml(h.value) + '</strong></div>' +
            '</div>'
          );
        }).join('');

        return (
          '<div class="slide-center-stack">' +
            '<div class="slide-kicker anim-in" style="color:var(--vermilion);">' + ic('check', 13) + ' COMMITMENT CHECK</div>' +
            '<h2 class="slide-headline anim-in delay-1">' + (pct >= 75 ? 'You stay till the credits.' : 'You follow the mood.') + '</h2>' +
            '<div class="ring-wrap anim-in delay-2">' +
              '<svg class="ring-svg" viewBox="0 0 88 88" aria-hidden="true">' +
                '<circle cx="44" cy="44" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="8"/>' +
                '<circle cx="44" cy="44" r="' + radius + '" fill="none" stroke="#f25f5c" stroke-width="8" stroke-linecap="round" ' +
                  'stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '" transform="rotate(-90 44 44)"/>' +
              '</svg>' +
              '<div class="ring-text">' +
                '<strong>' + pct + '%</strong>' +
                '<span>Completion rate (' + stats.completedCount + ' of ' + stats.watchedCount + ' finished)</span>' +
              '</div>' +
            '</div>' +
            '<div class="habit-list anim-in delay-3">' + listHtml + '</div>' +
          '</div>'
        );
      }
    });

    // 8. GENRES & ERAS
    if (stats.topGenres.length > 0 || stats.topDecades.length > 0) {
      slides.push({
        id: 'taste',
        chapter: 'Taste',
        theme: 'taste',
        label: 'TASTE PROFILE',
        orbColors: ['#a855f7', '#f5c451', '#38bdf8'],
        render: function () {
          var headline = stats.topGenres.length
            ? (stats.topGenres[0].name + ' led your year.')
            : ('The ' + stats.topDecades[0].label + ' defined your queue.');

          var genresHtml = stats.topGenres.map(function (g, i) {
            return '<span class="genre-pill' + (i === 0 ? ' top' : '') + '">' + escapeHtml(g.name) + ' · ' + g.count + '</span>';
          }).join('');

          var ratingText = stats.avgImdbRating ? (stats.avgImdbRating.toFixed(1) + ' / 10') : null;

          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in" style="color:#c4b5fd;">' + ic('star', 13) + ' GENRES &amp; ERAS</div>' +
              '<h2 class="slide-headline anim-in delay-1">' + escapeHtml(headline) + '</h2>' +
              (genresHtml ? '<div class="genre-pills anim-in delay-2">' + genresHtml + '</div>' : '') +
              '<div class="stat-pill-row anim-in delay-3">' +
                (ratingText ? '<div class="mini-stat-box"><span class="val">' + escapeHtml(ratingText) + '</span><span class="lbl">Avg IMDb (' + stats.ratingCount + ' rated)</span></div>' : '') +
                (stats.topDecades.length ? '<div class="mini-stat-box"><span class="val">' + escapeHtml(stats.topDecades[0].label) + '</span><span class="lbl">Favorite Era</span></div>' : '') +
                (stats.oldestRelease ? '<div class="mini-stat-box"><span class="val">' + stats.oldestRelease.releaseYear + '</span><span class="lbl">Oldest: ' + escapeHtml(stats.oldestRelease.name) + '</span></div>' : '') +
              '</div>' +
            '</div>'
          );
        }
      });
    }

    // 9. REAL-DEBRID BANDWIDTH OR ADDON STACK
    if (stats.isRealDebrid && stats.totalBytesStreamed > 0) {
      slides.push({
        id: 'rd-quality',
        chapter: 'Quality',
        theme: 'addons',
        label: 'BANDWIDTH & BITRATE',
        orbColors: ['#34d399', '#38bdf8', '#6c5ce7'],
        render: function () {
          var rd = stats.rdStats || {};
          var qc = rd.qualityCounts || {};
          var badges = [];
          if (qc['4K']) badges.push({ icon: 'zap', text: qc['4K'] + ' in 4K UHD' });
          if (qc['1080p']) badges.push({ icon: 'film', text: qc['1080p'] + ' in 1080p' });
          if (rd.remuxCount) badges.push({ icon: 'disc', text: rd.remuxCount + ' REMUX' });
          if (rd.hdrCount) badges.push({ icon: 'sparkles', text: rd.hdrCount + ' HDR / DV' });

          var badgeHtml = badges.map(function (b, idx) {
            return '<span class="addon-pill' + (idx === 0 ? ' community' : '') + '">' + ic(b.icon, 13) + ' ' + escapeHtml(b.text) + '</span>';
          }).join('');

          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in" style="color:var(--emerald);">' + ic('zap', 13) + ' BANDWIDTH &amp; BITRATE</div>' +
              '<h2 class="slide-headline anim-in delay-1">You streamed ' + escapeHtml(stats.totalDataFormatted) + '.</h2>' +
              '<p class="slide-sub anim-in delay-2">' + (rd.totalVideoStreams || stats.watchedCount).toLocaleString() + ' cached video streams decoded.</p>' +
              (badgeHtml ? '<div class="addon-chip-grid anim-in delay-3">' + badgeHtml + '</div>' : '') +
              '<div class="stat-pill-row anim-in delay-4">' +
                '<div class="mini-stat-box"><span class="val">' + escapeHtml(stats.totalDataFormatted) + '</span><span class="lbl">Total Streamed</span></div>' +
                '<div class="mini-stat-box"><span class="val">' + stats.itemsWith4K + '</span><span class="lbl">4K Titles</span></div>' +
              '</div>' +
            '</div>'
          );
        }
      });
    } else if (stats.addons && stats.addons.items.length > 0) {
      slides.push({
        id: 'addons',
        chapter: 'Setup',
        theme: 'addons',
        label: 'YOUR STREMIO RIG',
        orbColors: ['#34d399', '#38bdf8', '#6c5ce7'],
        render: function () {
          var list = stats.addons.items;
          var communityCount = list.filter(function (a) { return !a.official; }).length;
          var chips = list.slice(0, 8).map(function (a) {
            return '<span class="addon-pill' + (!a.official ? ' community' : '') + '">' +
              ic(a.official ? 'layers' : 'zap', 13) + ' ' + escapeHtml(a.name) +
            '</span>';
          }).join('');

          return (
            '<div class="slide-center-stack">' +
              '<div class="slide-kicker anim-in" style="color:var(--emerald);">' + ic('layers', 13) + ' ADDON STACK</div>' +
              '<h2 class="slide-headline anim-in delay-1">' + escapeHtml(stats.setupArchetype.title) + '</h2>' +
              '<p class="slide-sub anim-in delay-2">' + escapeHtml(stats.setupArchetype.subtitle) + '</p>' +
              '<div class="addon-chip-grid anim-in delay-3">' + chips + '</div>' +
              '<div class="stat-pill-row anim-in delay-4">' +
                '<div class="mini-stat-box"><span class="val">' + list.length + '</span><span class="lbl">Installed Addons</span></div>' +
                '<div class="mini-stat-box"><span class="val">' + communityCount + '</span><span class="lbl">Community Power-Ups</span></div>' +
              '</div>' +
            '</div>'
          );
        }
      });
    }

    // 10. STREAMER PERSONA & AURA
    slides.push({
      id: 'persona',
      chapter: 'Aura',
      theme: 'persona',
      label: 'STREAMER ARCHETYPE',
      orbColors: stats.persona.palette,
      render: function () {
        var p = stats.persona;
        var auraBg = 'radial-gradient(circle at 30% 30%, ' + p.palette[0] + ', ' + p.palette[1] + ' 58%, ' + p.palette[2] + ' 100%)';
        var auraShadow = '0 0 60px ' + p.palette[0] + '66, 0 0 100px ' + p.palette[1] + '44';

        return (
          '<div class="slide-center-stack" style="text-align:center;">' +
            '<div class="slide-kicker anim-in" style="margin:0 auto 10px;">' + ic('sparkles', 13) + ' YOUR ARCHETYPE</div>' +
            '<div class="aura-orb anim-in delay-1" style="background:' + auraBg + ';box-shadow:' + auraShadow + ';"></div>' +
            '<h2 class="slide-headline anim-in delay-2">' + escapeHtml(p.title) + '</h2>' +
            '<p class="slide-sub anim-in delay-3">' + escapeHtml(p.tagline) + '</p>' +
            '<div class="persona-traits anim-in delay-4">' +
              p.traits.map(function (t) { return '<span class="trait-badge">' + escapeHtml(t) + '</span>'; }).join('') +
            '</div>' +
          '</div>'
        );
      }
    });

    // 11. FINAL SHAREABLE SUMMARY
    slides.push({
      id: 'summary',
      chapter: 'Wrap',
      theme: 'summary',
      label: 'SHARE YOUR WRAPPED',
      orbColors: ['#f5c451', '#6c5ce7', '#f25f5c'],
      autoAdvance: false,
      render: function () {
        var topRows = stats.topTitles.slice(0, 5).map(function (it, idx) {
          return (
            '<div class="receipt-top-item">' +
              '<span>' + (idx + 1) + '. ' + escapeHtml(it.name) + '</span>' +
              '<span>' + escapeHtml(fmt(it.watchMs)) + '</span>' +
            '</div>'
          );
        }).join('');

        return (
          '<div class="slide-center-stack">' +
            '<div class="slide-kicker anim-in">THAT’S A WRAP · ' + escapeHtml(period) + '</div>' +
            '<h2 class="slide-headline anim-in delay-1" style="font-size:1.6rem;">' + escapeHtml(stats.persona.title) + '</h2>' +
            '<div class="receipt-card anim-in delay-2">' +
              '<div class="receipt-top">' +
                '<strong>STREMIO WRAPPED</strong>' +
                '<span>' + escapeHtml(period) + '</span>' +
              '</div>' +
              '<div class="receipt-grid">' +
                '<div class="receipt-stat"><small>Watch Time</small><strong>' + escapeHtml(stats.totalDurationFormatted) + '</strong></div>' +
                '<div class="receipt-stat"><small>Titles</small><strong>' + stats.watchedCount.toLocaleString() + '</strong></div>' +
                '<div class="receipt-stat"><small>Episodes</small><strong>' + (stats.totalEpisodesWatched ? stats.totalEpisodesWatched.toLocaleString() : '—') + '</strong></div>' +
                '<div class="receipt-stat"><small>Chronotype</small><strong>' + escapeHtml(stats.chronotype.label.replace(/^The /, '')) + '</strong></div>' +
              '</div>' +
              '<div class="receipt-top-list">' + topRows + '</div>' +
            '</div>' +
            '<div class="summary-actions anim-in delay-3">' +
              '<button type="button" class="btn btn-primary" data-story-action="download-png">' + ic('download', 15) + ' Download 1080×1920 Poster</button>' +
              '<div class="summary-actions-row">' +
                '<button type="button" class="btn btn-secondary" data-story-action="copy-text" style="padding:10px 12px;font-size:0.82rem;">' + ic('copy', 14) + ' Copy Text</button>' +
                '<button type="button" class="btn btn-secondary" data-story-action="open-dashboard" style="padding:10px 12px;font-size:0.82rem;">' + ic('layout', 14) + ' Full Report</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }
    });

    return slides;
  }

  function animateCounters(container) {
    var reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    var els = container.querySelectorAll('[data-count-to]');
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        var target = parseFloat(el.getAttribute('data-count-to'));
        var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
        if (!Number.isFinite(target) || target <= 0) return;

        var start = performance.now();
        var dur = 760;
        function tick(now) {
          var t = Math.min(1, (now - start) / dur);
          var eased = 1 - Math.pow(1 - t, 3);
          var current = target * eased;
          el.textContent = decimals > 0
            ? current.toFixed(decimals)
            : Math.round(current).toLocaleString();
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      })(els[i]);
    }
  }

  function createStoryController(opts) {
    var cardEl = opts.cardEl;
    var progressBarEl = opts.progressBarEl;
    var contentEl = opts.contentEl;
    var decorEl = opts.decorEl;
    var chaptersEl = opts.chaptersEl;
    var labelEl = opts.labelEl;
    var counterEl = opts.counterEl;
    var prevBtn = opts.prevBtn;
    var nextBtn = opts.nextBtn;
    var playPauseBtn = opts.playPauseBtn;
    var pauseIcon = opts.pauseIcon;
    var playIcon = opts.playIcon;
    var ambientBg = opts.ambientBg;
    var onAction = opts.onAction || function () {};
    var Analytics = opts.Analytics;

    var slides = [];
    var currentIndex = 0;
    var isPaused = false;
    var timer = null;
    var remainingMs = SLIDE_DURATION_MS;
    var timerStart = 0;
    var touchStartX = 0;

    function clearTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function updatePlayPauseUI() {
      cardEl.classList.toggle('is-paused', isPaused);
      if (pauseIcon) pauseIcon.hidden = isPaused;
      if (playIcon) playIcon.hidden = !isPaused;
      if (playPauseBtn) {
        playPauseBtn.setAttribute('aria-label', isPaused ? 'Resume auto-advance' : 'Pause auto-advance');
      }
    }

    function scheduleAutoAdvance() {
      clearTimer();
      var slide = slides[currentIndex];
      if (!slide || slide.autoAdvance === false || isPaused || currentIndex >= slides.length - 1) {
        return;
      }
      timerStart = Date.now();
      timer = setTimeout(function () {
        next();
      }, remainingMs);
    }

    function updateAmbientOrbs(colors) {
      if (!ambientBg || !colors || colors.length < 2) return;
      var o1 = ambientBg.querySelector('.orb-1');
      var o2 = ambientBg.querySelector('.orb-2');
      var o3 = ambientBg.querySelector('.orb-3');
      if (o1) o1.style.background = colors[0];
      if (o2) o2.style.background = colors[1];
      if (o3 && colors[2]) o3.style.background = colors[2];
    }

    function renderProgress() {
      var html = slides.map(function (_s, idx) {
        var cls = 'progress-seg';
        if (idx < currentIndex) cls += ' done';
        else if (idx === currentIndex) cls += ' active';
        return '<div class="' + cls + '" data-seg-idx="' + idx + '" style="--slide-duration:' + SLIDE_DURATION_MS + 'ms"><div class="progress-fill"></div></div>';
      }).join('');
      progressBarEl.innerHTML = html;
    }

    function renderChapters() {
      if (!chaptersEl) return;
      chaptersEl.innerHTML = slides.map(function (s, idx) {
        var active = idx === currentIndex;
        return '<button type="button" class="chapter-pill' + (active ? ' active' : '') + '" data-chapter-idx="' + idx + '" aria-current="' + (active ? 'step' : 'false') + '">' +
          escapeHtml(s.chapter || String(idx + 1)) +
        '</button>';
      }).join('');
    }

    function goTo(index) {
      if (!slides.length) return;
      clearTimer();
      currentIndex = Math.max(0, Math.min(slides.length - 1, index));
      remainingMs = SLIDE_DURATION_MS;

      var slide = slides[currentIndex];
      cardEl.setAttribute('data-theme', slide.theme || 'cover');
      labelEl.textContent = slide.label || 'STREMIO WRAPPED';
      counterEl.textContent = (currentIndex + 1) + ' / ' + slides.length;
      contentEl.innerHTML = slide.render();
      contentEl.scrollTop = 0;

      if (decorEl) {
        if (slide.posterBackdrop) {
          decorEl.innerHTML = '<div class="story-poster-backdrop" style="background-image:url(\'' + escapeHtml(slide.posterBackdrop) + '\')"></div>';
        } else {
          decorEl.innerHTML = '';
        }
      }

      if (prevBtn) prevBtn.disabled = currentIndex === 0;
      if (nextBtn) nextBtn.disabled = currentIndex === slides.length - 1;

      updateAmbientOrbs(slide.orbColors);
      renderProgress();
      renderChapters();
      animateCounters(contentEl);

      if (slide.autoAdvance === false) {
        clearTimer();
      } else {
        scheduleAutoAdvance();
      }
    }

    function next() {
      if (currentIndex < slides.length - 1) goTo(currentIndex + 1);
    }

    function prev() {
      if (currentIndex > 0) goTo(currentIndex - 1);
    }

    function togglePause() {
      isPaused = !isPaused;
      updatePlayPauseUI();
      if (isPaused) {
        if (timer) {
          var elapsed = Date.now() - timerStart;
          remainingMs = Math.max(400, remainingMs - elapsed);
        }
        clearTimer();
      } else {
        scheduleAutoAdvance();
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', prev);
    if (nextBtn) nextBtn.addEventListener('click', next);
    if (playPauseBtn) playPauseBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      togglePause();
    });

    progressBarEl.addEventListener('click', function (e) {
      var seg = e.target.closest('[data-seg-idx]');
      if (!seg) return;
      e.stopPropagation();
      goTo(parseInt(seg.getAttribute('data-seg-idx'), 10));
    });

    if (chaptersEl) {
      chaptersEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-chapter-idx]');
        if (!btn) return;
        goTo(parseInt(btn.getAttribute('data-chapter-idx'), 10));
      });
    }

    cardEl.addEventListener('click', function (e) {
      var actionBtn = e.target.closest('[data-story-action]');
      if (actionBtn) {
        e.stopPropagation();
        onAction(actionBtn.getAttribute('data-story-action'));
        return;
      }
      if (e.target.closest('button, a, select, input')) return;

      var rect = cardEl.getBoundingClientRect();
      var relX = (e.clientX - rect.left) / rect.width;
      if (relX < 0.3) prev();
      else next();
    });

    cardEl.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });

    cardEl.addEventListener('touchend', function (e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 45) {
        if (dx < 0) next();
        else prev();
      }
    }, { passive: true });

    return {
      load: function (stats, startIndex) {
        slides = buildSlides(stats, Analytics);
        isPaused = false;
        updatePlayPauseUI();
        goTo(typeof startIndex === 'number' ? startIndex : 0);
      },
      next: next,
      prev: prev,
      togglePause: togglePause,
      pause: function () { if (!isPaused) togglePause(); },
      stop: clearTimer
    };
  }

  var api = {
    createStoryController: createStoryController,
    renderPosterHtml: renderPosterHtml,
    escapeHtml: escapeHtml,
    hashGradient: hashGradient
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.StoryView = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
