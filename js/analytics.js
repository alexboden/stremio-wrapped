(function (root) {
  'use strict';

  var MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function formatDuration(ms) {
    if (!ms || ms <= 0) return '0m';
    var totalMinutes = Math.round(ms / 60000);
    if (totalMinutes < 1) {
      var secs = Math.max(1, Math.round(ms / 1000));
      return secs + 's';
    }
    if (totalMinutes < 60) return totalMinutes + 'm';
    var hours = Math.floor(totalMinutes / 60);
    var mins = totalMinutes % 60;
    if (hours < 24) {
      return mins > 0 ? (hours + 'h ' + mins + 'm') : (hours + 'h');
    }
    var days = Math.floor(hours / 24);
    var remHours = hours % 24;
    if (days >= 2) {
      return remHours > 0 ? (days + 'd ' + remHours + 'h') : (days + 'd');
    }
    return hours + 'h ' + mins + 'm';
  }

  function formatHoursDecimal(ms) {
    if (!ms || ms <= 0) return '0';
    var h = ms / 3600000;
    if (h < 10) return h.toFixed(1);
    return Math.round(h).toLocaleString();
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 GB';
    var gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1024) {
      return (gb / 1024).toFixed(2) + ' TB';
    }
    if (gb >= 10) {
      return Math.round(gb).toLocaleString() + ' GB';
    }
    return gb.toFixed(1) + ' GB';
  }

  function getChronotype(hourCounts) {
    // Buckets: Late Night (0-4), Morning (5-11), Afternoon (12-17), Prime Time (18-21), Night Owl (22-23)
    var buckets = {
      lateNight: { label: 'The 3AM Gremlin', range: '12 AM – 5 AM', desc: 'Sleep is optional when the next episode auto-plays.', emoji: '🌙', count: 0 },
      morning: { label: 'The Sunrise Streamer', range: '5 AM – 12 PM', desc: 'Coffee in one hand, Stremio remote in the other.', emoji: '☀️', count: 0 },
      afternoon: { label: 'The Matinee Maverick', range: '12 PM – 6 PM', desc: 'Turning daylight hours into private cinema sessions.', emoji: '🌤️', count: 0 },
      primeTime: { label: 'The Prime-Time Regular', range: '6 PM – 10 PM', desc: 'Classic golden-hour couch ritual, right on schedule.', emoji: '🍿', count: 0 },
      nightOwl: { label: 'The Midnight Owl', range: '10 PM – 12 AM', desc: 'Your best streaming begins when the rest of the world clocks out.', emoji: '🦉', count: 0 }
    };

    var total = 0;
    for (var h = 0; h < 24; h++) {
      var c = hourCounts[h] || 0;
      total += c;
      if (h < 5) buckets.lateNight.count += c;
      else if (h < 12) buckets.morning.count += c;
      else if (h < 18) buckets.afternoon.count += c;
      else if (h < 22) buckets.primeTime.count += c;
      else buckets.nightOwl.count += c;
    }

    if (total === 0) {
      return {
        label: 'The Timeless Watcher',
        range: 'Anytime',
        desc: 'You stream on your own mysterious clock.',
        emoji: '✨',
        peakHour: null,
        peakHourLabel: '—',
        buckets: buckets
      };
    }

    var bestKey = 'primeTime';
    var bestCount = -1;
    var keys = Object.keys(buckets);
    for (var i = 0; i < keys.length; i++) {
      if (buckets[keys[i]].count > bestCount) {
        bestCount = buckets[keys[i]].count;
        bestKey = keys[i];
      }
    }

    var peakHour = 0;
    var peakHourVal = -1;
    for (var hr = 0; hr < 24; hr++) {
      if (hourCounts[hr] > peakHourVal) {
        peakHourVal = hourCounts[hr];
        peakHour = hr;
      }
    }

    var ampm = peakHour >= 12 ? 'PM' : 'AM';
    var hour12 = peakHour % 12 === 0 ? 12 : (peakHour % 12);

    var winner = buckets[bestKey];
    return {
      key: bestKey,
      label: winner.label,
      range: winner.range,
      desc: winner.desc,
      emoji: winner.emoji,
      peakHour: peakHour,
      peakHourLabel: hour12 + ' ' + ampm,
      buckets: buckets
    };
  }

  function getFunEquivalents(totalMinutes) {
    var list = [];
    if (totalMinutes <= 0) {
      return ['Ready for your opening credits to roll.'];
    }
    var lotrExtended = totalMinutes / 683; // 11h 23m trilogy
    var nycTokyo = totalMinutes / 840; // ~14h flight
    var shrekCount = totalMinutes / 90; // 90m Shrek
    var sitcomEps = Math.round(totalMinutes / 22);

    if (lotrExtended >= 1) {
      list.push('That’s ' + lotrExtended.toFixed(1) + '× the entire Extended Lord of the Rings trilogy.');
    }
    if (nycTokyo >= 1) {
      list.push('Enough screen time for ' + nycTokyo.toFixed(1) + ' nonstop flights from NYC to Tokyo.');
    }
    if (shrekCount >= 1) {
      list.push('Equivalent to watching Shrek back-to-back ' + Math.round(shrekCount).toLocaleString() + ' times.');
    }
    if (list.length === 0) {
      if (sitcomEps >= 2) {
        list.push('About ' + sitcomEps + ' classic sitcom episodes worth of pure screen time.');
      } else {
        list.push('A crisp ' + Math.round(totalMinutes) + '-minute featurette — every epic watch history starts with scene one.');
      }
    }
    return list;
  }

  function computeSetupArchetype(addons) {
    var list = (addons && addons.items) ? addons.items : [];
    var community = list.filter(function (a) { return !a.official; });
    var hasDebrid = list.some(function (a) { return a.isDebrid; });
    var hasDiscovery = list.some(function (a) { return a.isDiscovery; });
    var hasSubtitles = list.some(function (a) { return a.hasSubtitles; });

    if (list.length === 0) {
      return {
        title: 'The Mystery Rig',
        subtitle: 'No addon manifest included in this export.',
        badges: ['Clean Slate']
      };
    }

    var badges = [];
    if (hasDebrid) badges.push('Debrid-Powered');
    if (hasDiscovery) badges.push('Curated Discovery');
    if (hasSubtitles) badges.push('Subtitle Ready');
    if (community.length >= 4) badges.push('Addon Tinkerer');
    if (community.length === 0) badges.push('Pure Official');

    if (hasDebrid && hasDiscovery) {
      return {
        title: 'The Cinephile Rocketship',
        subtitle: 'Curated film catalogs paired with high-speed debrid streams — peak Stremio craftsmanship.',
        badges: badges
      };
    }
    if (hasDebrid) {
      return {
        title: 'The High-Bitrate Voyager',
        subtitle: 'Locked in with community debrid streams for instant, zero-buffer playback.',
        badges: badges
      };
    }
    if (community.length >= 3) {
      return {
        title: 'The Addon Alchemist',
        subtitle: 'You’ve tailored Stremio into your own custom streaming universe.',
        badges: badges
      };
    }
    if (hasDiscovery) {
      return {
        title: 'The Taste Curator',
        subtitle: 'Discovery-first setup — always hunting for the next standout watch.',
        badges: badges
      };
    }
    return {
      title: 'The Minimalist Purist',
      subtitle: 'Lean, clean, official Stremio essentials without the clutter.',
      badges: badges.length ? badges : ['Streamlined']
    };
  }

  function computePersona(stats) {
    var totalHours = stats.totalWatchMs / 3600000;
    var movieShare = stats.movieShare;
    var seriesShare = stats.seriesShare;
    var completionRate = stats.completionRate;
    var chronoKey = stats.chronotype.key;
    var hasRewatches = stats.rewatchTotal > 0;
    var topGenre = stats.topGenres.length ? stats.topGenres[0].name : null;

    var title = 'The Stremio Explorer';
    var tagline = 'Always one click away from your next obsession.';
    var palette = ['#8B5CF6', '#EC4899', '#06B6D4'];
    var traits = [];

    if (stats.watchedCount <= 2) {
      title = 'The First-Scene Pioneer';
      tagline = 'Just getting warmed up — your opening credits are rolling and the queue is wide open.';
      palette = ['#A855F7', '#F59E0B', '#22D3EE'];
      traits = ['Fresh Journey', 'Zero Filler', stats.moviesCount > 0 ? 'Film First' : 'Series Starter'];
    } else if (totalHours >= 150 && seriesShare >= 0.65) {
      title = 'The Binge Architect';
      tagline = '“Just one more episode” is your official love language — and you mean it every single time.';
      palette = ['#7C3AED', '#F43F5E', '#FB923C'];
      traits = ['Marathon Stamina', 'Cliffhanger Immune', stats.chronotype.label.replace(/^The /, '')];
    } else if (movieShare >= 0.7) {
      title = 'The Silver Screen Auteur';
      tagline = 'You live for the two-hour arc, the opening frame, and the final credits roll.';
      palette = ['#F59E0B', '#EF4444', '#8B5CF6'];
      traits = ['Cinema Purist', 'Feature-Length Focus', completionRate >= 75 ? 'Credits-to-Credits' : 'Mood Driven'];
    } else if (chronoKey === 'lateNight' || chronoKey === 'nightOwl') {
      title = 'The Midnight Projectionist';
      tagline = 'When the city turns off its lights, your private screening room lights up.';
      palette = ['#4F46E5', '#C026D3', '#06B6D4'];
      traits = ['After-Hours Regular', seriesShare >= 0.5 ? 'Episode Chaser' : 'Late-Night Cinephile', completionRate >= 70 ? 'Locked In' : 'Vibe Surfer'];
    } else if (completionRate >= 85 && stats.watchedCount >= 5) {
      title = 'The Prestige Completionist';
      tagline = 'If you press play, you see it through to the very last frame. No unfinished arcs on your watch.';
      palette = ['#10B981', '#06B6D4', '#6366F1'];
      traits = [Math.round(completionRate) + '% Finisher', 'Zero DNF Energy', hasRewatches ? 'Loyal Rewatcher' : 'Forward Momentum'];
    } else if (hasRewatches && stats.topRewatched && stats.topRewatched.timesWatched >= 3) {
      title = 'The Comfort-Watch Devotee';
      tagline = 'You know what hits right — and you aren’t afraid to hit replay on your all-time favorites.';
      palette = ['#EC4899', '#F97316', '#FACC15'];
      traits = ['Replay Royalty', 'High Comfort Quotient', 'Timeless Taste'];
    } else if (seriesShare >= 0.6) {
      title = 'The Serial Storyteller';
      tagline = 'Multi-season sagas, slow-burn arcs, and deep character worlds are where you thrive.';
      palette = ['#6366F1', '#A855F7', '#EC4899'];
      traits = ['Long-Form Devotee', stats.totalEpisodesWatched + ' Episodes Deep', 'Plot Hunter'];
    } else {
      title = 'The Genre-Bending Nomad';
      tagline = 'Movies one night, a full season the next — you treat Stremio like an infinite festival.';
      palette = ['#14B8A6', '#8B5CF6', '#F43F5E'];
      traits = ['Balanced Diet', 'Curious Streamer', stats.addons.items.length >= 5 ? 'Power Setup' : 'Effortless Flow'];
    }

    if (topGenre && traits.length < 4) {
      traits.push(topGenre + ' Devotee');
    }

    return {
      title: title,
      tagline: tagline,
      palette: palette,
      traits: traits.slice(0, 3)
    };
  }

  /**
   * Computes complete Wrapped analytics for a parsed dataset and optional year filter ('all' or numeric year).
   */
  function computeWrapped(dataset, yearFilter) {
    var selectedYear = (yearFilter === 'all' || !yearFilter) ? 'all' : Number(yearFilter);
    var allItems = dataset.items || [];

    // Filter watched/active items by selected year (supporting multi-event RD items cleanly)
    var activeItems = [];
    for (var fi = 0; fi < allItems.length; fi++) {
      var rawIt = allItems[fi];
      if (!rawIt.hasActivity) continue;

      if (selectedYear === 'all') {
        activeItems.push(rawIt);
      } else if (Array.isArray(rawIt.activityEvents) && rawIt.activityEvents.length > 0) {
        var matchingEvents = rawIt.activityEvents.filter(function (ev) {
          return ev.date && ev.date.getFullYear() === selectedYear;
        });
        if (matchingEvents.length > 0) {
          var evWatchMs = 0;
          var evBytes = 0;
          for (var me = 0; me < matchingEvents.length; me++) {
            evWatchMs += (matchingEvents[me].watchMs || 0);
            evBytes += (matchingEvents[me].bytes || 0);
          }
          var cloned = Object.assign({}, rawIt, {
            activityEvents: matchingEvents,
            watchMs: evWatchMs,
            totalBytes: evBytes,
            timesWatched: matchingEvents.length,
            episodesWatched: (rawIt.type === 'series' || rawIt.type === 'anime') ? matchingEvents.length : 0,
            activityDate: matchingEvents[matchingEvents.length - 1].date,
            activityYear: selectedYear
          });
          activeItems.push(cloned);
        }
      } else if (rawIt.activityYear === selectedYear) {
        activeItems.push(rawIt);
      }
    }

    var libraryItems = allItems.filter(function (item) {
      return item.inLibrary;
    });
    var watchlistUnwatched = libraryItems.filter(function (item) {
      return !item.hasActivity;
    });

    // Core totals
    var totalWatchMs = 0;
    var movieWatchMs = 0;
    var seriesWatchMs = 0;
    var otherWatchMs = 0;
    var movies = [];
    var series = [];
    var others = [];
    var totalEpisodesWatched = 0;
    var completedCount = 0;
    var inProgressCount = 0;
    var savedWatchedCount = 0;
    var ephemeralWatchedCount = 0;
    var rewatchTotal = 0;

    var monthlyMs = new Array(12).fill(0);
    var monthlyCount = new Array(12).fill(0);
    var dayOfWeekMs = new Array(7).fill(0);
    var dayOfWeekCount = new Array(7).fill(0);
    var hourCounts = new Array(24).fill(0);
    var hourMs = new Array(24).fill(0);

    var genreCounts = Object.create(null);
    var genreMs = Object.create(null);
    var decadeCounts = Object.create(null);
    var ratingSum = 0;
    var ratingCount = 0;

    var earliestActivity = null;
    var latestActivity = null;

    for (var i = 0; i < activeItems.length; i++) {
      var it = activeItems[i];
      var ms = it.watchMs || 0;
      totalWatchMs += ms;

      if (it.type === 'movie') {
        movies.push(it);
        movieWatchMs += ms;
      } else if (it.type === 'series' || it.type === 'anime') {
        series.push(it);
        seriesWatchMs += ms;
        totalEpisodesWatched += (it.episodesWatched || 0);
      } else {
        others.push(it);
        otherWatchMs += ms;
      }

      if (it.isCompleted) completedCount++;
      else if (ms > 0) inProgressCount++;

      if (it.inLibrary) savedWatchedCount++;
      else ephemeralWatchedCount++;

      if (it.type === 'movie' && it.timesWatched > 1) {
        rewatchTotal += (it.timesWatched - 1);
      }

      if (Array.isArray(it.activityEvents) && it.activityEvents.length > 0) {
        for (var evIdx = 0; evIdx < it.activityEvents.length; evIdx++) {
          var ev = it.activityEvents[evIdx];
          if (!ev || !ev.date) continue;
          var ed = ev.date;
          if (!earliestActivity || ed < earliestActivity) earliestActivity = ed;
          if (!latestActivity || ed > latestActivity) latestActivity = ed;

          var emo = ed.getMonth();
          var edow = ed.getDay();
          var ehr = ed.getHours();

          monthlyMs[emo] += (ev.watchMs || 0);
          monthlyCount[emo] += 1;
          dayOfWeekMs[edow] += (ev.watchMs || 0);
          dayOfWeekCount[edow] += 1;
          hourCounts[ehr] += 1;
          hourMs[ehr] += (ev.watchMs || 0);
        }
      } else if (it.activityDate) {
        var d = it.activityDate;
        if (!earliestActivity || d < earliestActivity) earliestActivity = d;
        if (!latestActivity || d > latestActivity) latestActivity = d;

        var mo = d.getMonth();
        var dow = d.getDay();
        var hr = d.getHours();

        monthlyMs[mo] += ms;
        monthlyCount[mo] += 1;
        dayOfWeekMs[dow] += ms;
        dayOfWeekCount[dow] += 1;
        hourCounts[hr] += 1;
        hourMs[hr] += ms;
      }

      if (it.genres && it.genres.length) {
        for (var g = 0; g < it.genres.length; g++) {
          var gName = it.genres[g];
          genreCounts[gName] = (genreCounts[gName] || 0) + 1;
          genreMs[gName] = (genreMs[gName] || 0) + ms;
        }
      }

      if (it.releaseYear) {
        var decade = Math.floor(it.releaseYear / 10) * 10;
        decadeCounts[decade] = (decadeCounts[decade] || 0) + 1;
      }

      if (typeof it.imdbRating === 'number' && !isNaN(it.imdbRating) && it.imdbRating > 0) {
        ratingSum += it.imdbRating;
        ratingCount++;
      }
    }

    // Rankings
    var byWatchTime = activeItems.slice().sort(function (a, b) {
      if (b.watchMs !== a.watchMs) return b.watchMs - a.watchMs;
      if (b.episodesWatched !== a.episodesWatched) return b.episodesWatched - a.episodesWatched;
      return (b.timesWatched || 0) - (a.timesWatched || 0);
    });

    var topTitles = byWatchTime.slice(0, 5);
    var topTitle = topTitles[0] || null;
    var topMovies = movies.slice().sort(function (a, b) { return b.watchMs - a.watchMs; }).slice(0, 5);
    var topSeries = series.slice().sort(function (a, b) {
      if (b.watchMs !== a.watchMs) return b.watchMs - a.watchMs;
      return b.episodesWatched - a.episodesWatched;
    }).slice(0, 5);

    var topBingeSeries = series.slice().sort(function (a, b) {
      if (b.episodesWatched !== a.episodesWatched) return b.episodesWatched - a.episodesWatched;
      return b.watchMs - a.watchMs;
    })[0] || null;

    var topRewatched = activeItems
      .filter(function (it) { return it.type === 'movie' && it.timesWatched > 1; })
      .sort(function (a, b) { return b.timesWatched - a.timesWatched; })[0] || null;

    var oldestRelease = activeItems
      .filter(function (it) { return it.releaseYear; })
      .sort(function (a, b) { return a.releaseYear - b.releaseYear; })[0] || null;

    var newestRelease = activeItems
      .filter(function (it) { return it.releaseYear; })
      .sort(function (a, b) { return b.releaseYear - a.releaseYear; })[0] || null;

    // Ratios
    var splitBase = (movieWatchMs + seriesWatchMs) > 0
      ? (movieWatchMs + seriesWatchMs)
      : (movies.length + series.length);

    var movieShare = splitBase > 0
      ? ((movieWatchMs + seriesWatchMs) > 0 ? movieWatchMs / splitBase : movies.length / splitBase)
      : 0;
    var seriesShare = splitBase > 0
      ? ((movieWatchMs + seriesWatchMs) > 0 ? seriesWatchMs / splitBase : series.length / splitBase)
      : 0;

    var completionRate = activeItems.length > 0 ? (completedCount / activeItems.length) * 100 : 0;

    // Peak Month & Day
    var peakMonthIdx = -1;
    var peakMonthScore = -1;
    for (var m = 0; m < 12; m++) {
      var score = monthlyMs[m] > 0 ? monthlyMs[m] : monthlyCount[m];
      if (monthlyCount[m] > 0 && score > peakMonthScore) {
        peakMonthScore = score;
        peakMonthIdx = m;
      }
    }

    var peakDayIdx = -1;
    var peakDayScore = -1;
    for (var dIdx = 0; dIdx < 7; dIdx++) {
      var dScore = dayOfWeekMs[dIdx] > 0 ? dayOfWeekMs[dIdx] : dayOfWeekCount[dIdx];
      if (dayOfWeekCount[dIdx] > 0 && dScore > peakDayScore) {
        peakDayScore = dScore;
        peakDayIdx = dIdx;
      }
    }

    var chronotype = getChronotype(hourCounts);

    // Genres & Decades
    var topGenres = Object.keys(genreCounts)
      .map(function (name) {
        return { name: name, count: genreCounts[name], watchMs: genreMs[name] || 0 };
      })
      .sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return b.watchMs - a.watchMs;
      })
      .slice(0, 6);

    var topDecades = Object.keys(decadeCounts)
      .map(function (dec) { return { decade: parseInt(dec, 10), label: dec + 's', count: decadeCounts[dec] }; })
      .sort(function (a, b) { return b.count - a.count; });

    var avgImdbRating = ratingCount > 0 ? (ratingSum / ratingCount) : null;

    var totalMinutes = Math.round(totalWatchMs / 60000);
    var totalHours = totalWatchMs / 3600000;
    var totalDays = totalHours / 24;

    var periodLabel = selectedYear === 'all'
      ? (dataset.availableYears.length === 1 ? String(dataset.availableYears[0]) : 'All Time')
      : String(selectedYear);

    var setupArchetype = computeSetupArchetype(dataset.addons);

    // Real-Debrid data & quality stats (if sourced from Real-Debrid)
    var totalBytesStreamed = 0;
    var itemsWith4K = 0;
    for (var bi = 0; bi < activeItems.length; bi++) {
      totalBytesStreamed += (activeItems[bi].totalBytes || 0);
      if (activeItems[bi].has4K) itemsWith4K++;
    }
    var rdMeta = dataset.rdStats || null;
    if (selectedYear === 'all' && rdMeta && rdMeta.totalBytesStreamed > totalBytesStreamed) {
      totalBytesStreamed = rdMeta.totalBytesStreamed;
    }

    var stats = {
      selectedYear: selectedYear,
      periodLabel: periodLabel,
      availableYears: dataset.availableYears,
      isRealDebrid: Boolean(dataset.isRealDebrid),
      totalBytesStreamed: totalBytesStreamed,
      totalDataFormatted: formatBytes(totalBytesStreamed),
      itemsWith4K: itemsWith4K,
      rdStats: rdMeta,
      user: dataset.user,
      addons: dataset.addons,
      setupArchetype: setupArchetype,
      duplicatesRemoved: dataset.duplicatesRemoved,
      uniqueLibraryCount: dataset.uniqueCount,
      watchedCount: activeItems.length,
      moviesCount: movies.length,
      seriesCount: series.length,
      othersCount: others.length,
      librarySavedCount: libraryItems.length,
      watchlistUnwatchedCount: watchlistUnwatched.length,
      savedWatchedCount: savedWatchedCount,
      ephemeralWatchedCount: ephemeralWatchedCount,
      totalWatchMs: totalWatchMs,
      totalMinutes: totalMinutes,
      totalHours: totalHours,
      totalDays: totalDays,
      totalDurationFormatted: formatDuration(totalWatchMs),
      movieWatchMs: movieWatchMs,
      seriesWatchMs: seriesWatchMs,
      otherWatchMs: otherWatchMs,
      movieShare: movieShare,
      seriesShare: seriesShare,
      totalEpisodesWatched: totalEpisodesWatched,
      completedCount: completedCount,
      inProgressCount: inProgressCount,
      completionRate: completionRate,
      rewatchTotal: rewatchTotal,
      topTitle: topTitle,
      topTitles: topTitles,
      topMovies: topMovies,
      topSeries: topSeries,
      topBingeSeries: topBingeSeries,
      topRewatched: topRewatched,
      oldestRelease: oldestRelease,
      newestRelease: newestRelease,
      monthly: MONTH_NAMES.map(function (name, idx) {
        return {
          index: idx,
          name: name,
          short: MONTH_SHORT[idx],
          watchMs: monthlyMs[idx],
          hours: +(monthlyMs[idx] / 3600000).toFixed(1),
          count: monthlyCount[idx]
        };
      }),
      peakMonth: peakMonthIdx >= 0 ? {
        index: peakMonthIdx,
        name: MONTH_NAMES[peakMonthIdx],
        short: MONTH_SHORT[peakMonthIdx],
        watchMs: monthlyMs[peakMonthIdx],
        count: monthlyCount[peakMonthIdx]
      } : null,
      daysOfWeek: DAY_NAMES.map(function (name, idx) {
        return {
          index: idx,
          name: name,
          short: DAY_SHORT[idx],
          watchMs: dayOfWeekMs[idx],
          count: dayOfWeekCount[idx]
        };
      }),
      peakDay: peakDayIdx >= 0 ? {
        index: peakDayIdx,
        name: DAY_NAMES[peakDayIdx],
        short: DAY_SHORT[peakDayIdx],
        watchMs: dayOfWeekMs[peakDayIdx],
        count: dayOfWeekCount[peakDayIdx]
      } : null,
      hoursOfDay: hourCounts.map(function (count, hr) {
        return { hour: hr, count: count, watchMs: hourMs[hr] };
      }),
      chronotype: chronotype,
      topGenres: topGenres,
      topDecades: topDecades,
      avgImdbRating: avgImdbRating,
      ratingCount: ratingCount,
      earliestActivity: earliestActivity,
      latestActivity: latestActivity,
      funEquivalents: getFunEquivalents(totalMinutes),
      activeItems: activeItems,
      allItems: allItems
    };

    stats.persona = computePersona(stats);
    return stats;
  }

  var api = {
    computeWrapped: computeWrapped,
    formatDuration: formatDuration,
    formatHoursDecimal: formatHoursDecimal,
    formatBytes: formatBytes,
    MONTH_NAMES: MONTH_NAMES,
    DAY_NAMES: DAY_NAMES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.Analytics = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
