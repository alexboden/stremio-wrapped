(function (root) {
  'use strict';

  var CACHE_PREFIX = 'stremio_wrapped_meta_v2_';
  var memoryCache = Object.create(null);

  function getCached(key) {
    if (memoryCache[key]) return memoryCache[key];
    try {
      if (typeof sessionStorage !== 'undefined') {
        var raw = sessionStorage.getItem(CACHE_PREFIX + key);
        if (raw) {
          var parsed = JSON.parse(raw);
          memoryCache[key] = parsed;
          return parsed;
        }
      }
    } catch (_e) {
      // Ignore storage errors
    }
    return null;
  }

  function setCached(key, val) {
    memoryCache[key] = val;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(val));
      }
    } catch (_e) {
      // Ignore quota errors
    }
  }

  function parseRuntimeMinutes(runtimeStr) {
    if (!runtimeStr) return null;
    var m = String(runtimeStr).match(/(\d{1,3})\s*min/i);
    if (m) return parseInt(m[1], 10);
    var num = parseInt(String(runtimeStr), 10);
    return (Number.isFinite(num) && num >= 10 && num <= 400) ? num : null;
  }

  function normalizeTitle(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '');
  }

  async function fetchJsonWithTimeout(url, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 6500) : null;
    try {
      var res = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!res.ok) return null;
      return await res.json();
    } catch (_e) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function extractMetaFields(meta) {
    if (!meta) return null;
    var yearMatch = String(meta.releaseInfo || meta.year || '').match(/\b(19\d{2}|20\d{2})\b/);
    return {
      imdbId: (meta.imdb_id || meta.id || '').startsWith('tt') ? (meta.imdb_id || meta.id) : '',
      name: meta.name || '',
      genres: Array.isArray(meta.genres) ? meta.genres.slice(0, 4) : (Array.isArray(meta.genre) ? meta.genre.slice(0, 4) : []),
      imdbRating: meta.imdbRating ? parseFloat(meta.imdbRating) : null,
      releaseYear: yearMatch ? parseInt(yearMatch[1], 10) : null,
      poster: meta.poster || '',
      background: meta.background || '',
      runtimeMinutes: parseRuntimeMinutes(meta.runtime)
    };
  }

  async function fetchCinemetaItem(type, id) {
    var apiType = (type === 'movie' || type === 'series') ? type : 'movie';
    var key = 'id:' + apiType + ':' + id;
    var cached = getCached(key);
    if (cached) return cached;

    var url = 'https://v3-cinemeta.strem.io/meta/' + encodeURIComponent(apiType) + '/' + encodeURIComponent(id) + '.json';
    var data = await fetchJsonWithTimeout(url, 6500);
    var result = extractMetaFields(data && data.meta);
    if (result) setCached(key, result);
    return result;
  }

  /**
   * Searches Stremio's public Cinemeta catalog by title (used for Real-Debrid items without IMDb IDs).
   */
  async function searchCinemetaByTitle(type, title, releaseYear) {
    var apiType = (type === 'movie' || type === 'series') ? type : 'movie';
    var normTarget = normalizeTitle(title);
    if (!normTarget) return null;

    var key = 'search:' + apiType + ':' + normTarget + ':' + (releaseYear || '');
    var cached = getCached(key);
    if (cached) return cached;

    var url = 'https://v3-cinemeta.strem.io/catalog/' + encodeURIComponent(apiType) + '/top/search=' + encodeURIComponent(title) + '.json';
    var data = await fetchJsonWithTimeout(url, 6500);
    var metas = data && Array.isArray(data.metas) ? data.metas : [];
    if (metas.length === 0) return null;

    // Pick best match: prefer exact normalized title + matching year, else exact title, else first strong match
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < Math.min(metas.length, 8); i++) {
      var m = metas[i];
      var mNorm = normalizeTitle(m.name);
      var mYearMatch = String(m.releaseInfo || m.year || '').match(/\b(19\d{2}|20\d{2})\b/);
      var mYear = mYearMatch ? parseInt(mYearMatch[1], 10) : null;

      var score = 0;
      if (mNorm === normTarget) score += 100;
      else if (mNorm.indexOf(normTarget) === 0 || normTarget.indexOf(mNorm) === 0) score += 55;
      else if (i === 0) score += 20;

      if (releaseYear && mYear) {
        if (mYear === releaseYear) score += 40;
        else if (Math.abs(mYear - releaseYear) <= 1) score += 20;
        else score -= 15;
      }

      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }

    if (!best || bestScore < 20) return null;
    var result = extractMetaFields(best);
    if (result) setCached(key, result);
    return result;
  }

  /**
   * Enriches items with posters, genres, ratings, and runtimes via public Cinemeta API.
   * Works for both IMDb-ID items (Stremio export) and title-parsed items (Real-Debrid export).
   */
  async function enrichDataset(dataset, options) {
    var opts = options || {};
    var maxItems = opts.maxItems || 60;
    var concurrency = opts.concurrency || 6;
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};

    var candidates = (dataset.items || [])
      .filter(function (it) {
        if (!it.hasActivity) return false;
        var needsMeta = (!it.genres || it.genres.length === 0 || !it.poster || !it.imdbRating);
        return needsMeta && (it.isImdb || Boolean(it.name));
      })
      .sort(function (a, b) { return b.watchMs - a.watchMs; })
      .slice(0, maxItems);

    var total = candidates.length;
    if (total === 0) {
      onProgress(0, 0);
      return { enriched: 0, total: 0 };
    }

    var completed = 0;
    var enrichedCount = 0;
    var cursor = 0;

    async function worker() {
      while (cursor < candidates.length) {
        var idx = cursor++;
        var item = candidates[idx];
        var meta = item.isImdb
          ? await fetchCinemetaItem(item.type, item.id)
          : await searchCinemetaByTitle(item.type, item.name, item.releaseYear);

        if (meta) {
          if (meta.imdbId && !item.isImdb) {
            item.imdbId = meta.imdbId;
            item.isImdb = true;
          }
          if ((!item.genres || item.genres.length === 0) && meta.genres.length > 0) {
            item.genres = meta.genres;
          }
          if (!item.imdbRating && meta.imdbRating) {
            item.imdbRating = meta.imdbRating;
          }
          if (!item.releaseYear && meta.releaseYear) {
            item.releaseYear = meta.releaseYear;
          }
          if (!item.poster && meta.poster) {
            item.poster = meta.poster;
            item.posterHD = meta.poster;
          }
          if (!item.background && meta.background) {
            item.background = meta.background;
          }
          // Refine estimated RD watch time using actual Cinemeta runtime!
          if (item.isEstimatedTime && meta.runtimeMinutes) {
            var realUnitMs = meta.runtimeMinutes * 60000;
            item.durationMs = realUnitMs;
            if (Array.isArray(item.activityEvents) && item.activityEvents.length > 0) {
              var newTotal = 0;
              for (var e = 0; e < item.activityEvents.length; e++) {
                item.activityEvents[e].watchMs = realUnitMs;
                newTotal += realUnitMs;
              }
              item.watchMs = newTotal;
            } else {
              item.watchMs = realUnitMs * Math.max(1, item.timesWatched || 1);
            }
          }
          enrichedCount++;
        }
        completed++;
        onProgress(completed, total);
      }
    }

    var workers = [];
    for (var w = 0; w < Math.min(concurrency, total); w++) {
      workers.push(worker());
    }
    await Promise.all(workers);

    return { enriched: enrichedCount, total: total };
  }

  var api = {
    enrichDataset: enrichDataset,
    fetchCinemetaItem: fetchCinemetaItem,
    searchCinemetaByTitle: searchCinemetaByTitle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.Enricher = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
