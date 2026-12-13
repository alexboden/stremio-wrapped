(function (root) {
  'use strict';

  var Bitfield = (typeof module !== 'undefined' && module.exports)
    ? require('./bitfield.js')
    : (root.StremioWrapped && root.StremioWrapped.Bitfield);

  var RdParser = (typeof module !== 'undefined' && module.exports)
    ? require('./rdParser.js')
    : (root.StremioWrapped && root.StremioWrapped.RdParser);

  function parseValidDate(value) {
    if (!value) return null;
    var d = new Date(value);
    if (isNaN(d.getTime())) return null;
    // Stremio uses epoch 1970 or 0001-01-01 as sentinel "never watched"
    if (d.getUTCFullYear() < 1980) return null;
    return d;
  }

  function parseVideoIdParts(videoId) {
    if (!videoId || typeof videoId !== 'string') {
      return { season: 0, episode: 0 };
    }
    // Common Stremio formats: "tt1234567:2:5", "kitsu:12345:12"
    var parts = videoId.split(':');
    if (parts.length >= 3) {
      var ep = parseInt(parts[parts.length - 1], 10);
      var sea = parseInt(parts[parts.length - 2], 10);
      if (Number.isFinite(sea) && Number.isFinite(ep) && sea >= 0 && ep >= 0) {
        return { season: sea, episode: ep };
      }
    } else if (parts.length === 2) {
      var epOnly = parseInt(parts[1], 10);
      if (Number.isFinite(epOnly) && epOnly > 0) {
        return { season: 1, episode: epOnly };
      }
    }
    return { season: 0, episode: 0 };
  }

  function parseReleaseYear(yearRaw) {
    if (!yearRaw) return null;
    var str = String(yearRaw).trim();
    var match = str.match(/\b(19\d{2}|20\d{2})\b/);
    if (!match) return null;
    var y = parseInt(match[1], 10);
    return (y >= 1900 && y <= 2100) ? y : null;
  }

  function normalizePosterUrl(poster) {
    if (!poster || typeof poster !== 'string') return '';
    return poster.trim();
  }

  function upgradePosterUrl(poster) {
    if (!poster) return '';
    // Metahub supports /medium/ for crisper Wrapped visuals while keeping /small/ as fallback
    return poster.replace('/poster/small/', '/poster/medium/');
  }

  function classifyAddon(manifest, flags) {
    var name = (manifest.name || '').toLowerCase();
    var id = (manifest.id || '').toLowerCase();
    var desc = (manifest.description || '').toLowerCase();
    var resources = Array.isArray(manifest.resources) ? manifest.resources : [];
    var resourceNames = resources.map(function (r) {
      return typeof r === 'string' ? r : (r && r.name ? r.name : '');
    });

    var hasStream = resourceNames.indexOf('stream') !== -1;
    var hasCatalog = resourceNames.indexOf('catalog') !== -1;
    var hasSubtitles = resourceNames.indexOf('subtitles') !== -1;
    var hasMeta = resourceNames.indexOf('meta') !== -1;

    var isDebrid = /debrid|realdebrid|\brd\b|torbox|alldebrid|premiumize|torrentio|comet|mediafusion|jackettio|annatar/.test(name + ' ' + id + ' ' + desc);
    var isLetterboxd = /letterboxd|stremboxd|trakt|simkl|mdblist|rpdb|cyberflix|tmdb/.test(name + ' ' + id + ' ' + desc);

    var category = 'Other';
    if (hasSubtitles && !hasStream && !hasCatalog) category = 'Subtitles';
    else if (isDebrid || hasStream) category = 'Streams';
    else if (isLetterboxd || hasCatalog) category = 'Catalogs';
    else if (hasMeta) category = 'Metadata';

    return {
      category: category,
      hasStream: hasStream,
      hasCatalog: hasCatalog,
      hasSubtitles: hasSubtitles,
      hasMeta: hasMeta,
      isDebrid: isDebrid,
      isDiscovery: isLetterboxd,
      official: !!(flags && flags.official),
      protected: !!(flags && flags.protected)
    };
  }

  function sanitizeAddons(rawAddonsBlock) {
    var list = [];
    if (rawAddonsBlock && Array.isArray(rawAddonsBlock.addons)) {
      list = rawAddonsBlock.addons;
    } else if (Array.isArray(rawAddonsBlock)) {
      list = rawAddonsBlock;
    }

    var seen = Object.create(null);
    var sanitized = [];

    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (!entry || typeof entry !== 'object') continue;
      var manifest = entry.manifest || entry;
      if (!manifest || typeof manifest !== 'object') continue;

      var id = manifest.id || ('addon-' + i);
      if (seen[id]) continue;
      seen[id] = true;

      var meta = classifyAddon(manifest, entry.flags);
      // Intentionally NEVER copy transportUrl (may contain RealDebrid / TorBox / API keys)
      sanitized.push({
        id: String(id),
        name: String(manifest.name || id),
        version: String(manifest.version || ''),
        types: Array.isArray(manifest.types) ? manifest.types.slice() : [],
        category: meta.category,
        official: meta.official,
        protected: meta.protected,
        isDebrid: meta.isDebrid,
        isDiscovery: meta.isDiscovery,
        hasStream: meta.hasStream,
        hasCatalog: meta.hasCatalog,
        hasSubtitles: meta.hasSubtitles,
        hasMeta: meta.hasMeta
      });
    }

    return {
      items: sanitized,
      lastModified: parseValidDate(rawAddonsBlock && rawAddonsBlock.lastModified)
    };
  }

  function sanitizeUser(rawUser) {
    if (!rawUser || typeof rawUser !== 'object') {
      return {
        displayName: 'Stremio Streamer',
        dateRegistered: null,
        hasTrakt: false
      };
    }

    var displayName = '';
    if (rawUser.fullname && String(rawUser.fullname).trim()) {
      displayName = String(rawUser.fullname).trim();
    } else if (rawUser.premiumPrefs && rawUser.premiumPrefs.userProfiles) {
      var profiles = rawUser.premiumPrefs.userProfiles;
      var keys = Object.keys(profiles);
      for (var i = 0; i < keys.length; i++) {
        var prof = profiles[keys[i]];
        if (prof && prof.name && String(prof.name).trim()) {
          displayName = String(prof.name).trim();
          break;
        }
      }
    }

    if (!displayName || displayName.toLowerCase() === 'master profile') {
      displayName = displayName || 'Stremio Streamer';
    }

    var hasTrakt = !!(rawUser.trakt && Object.keys(rawUser.trakt).length > 0);

    // Intentionally NEVER copy email, _id, fbId, or tokens
    return {
      displayName: displayName,
      dateRegistered: parseValidDate(rawUser.dateRegistered),
      hasTrakt: hasTrakt
    };
  }

  function extractRawLibraryArray(parsed) {
    if (Array.isArray(parsed)) {
      return { items: parsed, format: 'array' };
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('JSON must be an object or an array of Stremio library items.');
    }
    if (Array.isArray(parsed.library)) {
      return { items: parsed.library, format: 'stremioExport' };
    }
    if (Array.isArray(parsed.result)) {
      return { items: parsed.result, format: 'datastoreGet' };
    }
    if (parsed.data && Array.isArray(parsed.data.library)) {
      return { items: parsed.data.library, format: 'nestedExport' };
    }
    throw new Error('Could not find a Stremio "library" array in this JSON. Make sure you exported from stremio.com → Account Settings → Export User Data.');
  }

  function unwrapLibraryEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    // Official Stremio GDPR export wraps the item in `raw.d`
    var doc = (raw.d && typeof raw.d === 'object') ? raw.d : raw;
    var canonicalId = doc._id || raw.__id || raw._id;
    if (!canonicalId) return null;

    var mtime = parseValidDate(doc._mtime || raw._mtime || (raw._mtimestamp ? Number(raw._mtimestamp) : null));
    var ctime = parseValidDate(doc._ctime || raw._ctime);
    var state = (doc.state && typeof doc.state === 'object') ? doc.state : {};

    return {
      id: String(canonicalId),
      name: String(doc.name || canonicalId).trim(),
      type: String(doc.type || 'other').toLowerCase(),
      poster: normalizePosterUrl(doc.poster),
      posterHD: upgradePosterUrl(normalizePosterUrl(doc.poster)),
      background: normalizePosterUrl(doc.background),
      yearRaw: doc.year ? String(doc.year) : '',
      releaseYear: parseReleaseYear(doc.year),
      removed: Boolean(doc.removed),
      temp: Boolean(doc.temp),
      ctime: ctime,
      mtime: mtime,
      mtimestamp: Number(raw._mtimestamp) || (mtime ? mtime.getTime() : 0),
      state: {
        duration: Math.max(0, Number(state.duration) || 0),
        timeOffset: Math.max(0, Number(state.timeOffset) || 0),
        timeWatched: Math.max(0, Number(state.timeWatched) || 0),
        overallTimeWatched: Math.max(0, Number(state.overallTimeWatched) || 0),
        timesWatched: Math.max(0, Number(state.timesWatched) || 0),
        flaggedWatched: Number(state.flaggedWatched) || 0,
        lastWatched: parseValidDate(state.lastWatched),
        season: Math.max(0, Number(state.season) || 0),
        episode: Math.max(0, Number(state.episode) || 0),
        videoId: state.video_id ? String(state.video_id) : '',
        watchedRaw: state.watched ? String(state.watched) : ''
      },
      // Optional pre-populated metadata (e.g. demo or previously enriched)
      genres: Array.isArray(doc.genres) ? doc.genres.slice() : [],
      imdbRating: doc.imdbRating ? parseFloat(doc.imdbRating) : null
    };
  }

  function mergeEntries(a, b) {
    // Prefer the newer document as base, but never lose watch time or metadata
    var newer = (b.mtimestamp >= a.mtimestamp) ? b : a;
    var older = (newer === b) ? a : b;

    var latestWatched = newer.state.lastWatched;
    if (!latestWatched || (older.state.lastWatched && older.state.lastWatched > latestWatched)) {
      latestWatched = older.state.lastWatched;
    }

    var earliestCtime = newer.ctime;
    if (!earliestCtime || (older.ctime && older.ctime < earliestCtime)) {
      earliestCtime = older.ctime;
    }

    var bestWatchedRaw = newer.state.watchedRaw || older.state.watchedRaw;
    if (older.state.watchedRaw && newer.state.watchedRaw && older.state.watchedRaw.length > newer.state.watchedRaw.length) {
      bestWatchedRaw = older.state.watchedRaw;
    }

    return {
      id: newer.id,
      name: newer.name !== newer.id ? newer.name : older.name,
      type: newer.type !== 'other' ? newer.type : older.type,
      poster: newer.poster || older.poster,
      posterHD: newer.posterHD || older.posterHD,
      background: newer.background || older.background,
      yearRaw: newer.yearRaw || older.yearRaw,
      releaseYear: newer.releaseYear || older.releaseYear,
      removed: newer.removed,
      temp: newer.temp,
      ctime: earliestCtime,
      mtime: newer.mtime || older.mtime,
      mtimestamp: Math.max(newer.mtimestamp, older.mtimestamp),
      state: {
        duration: Math.max(newer.state.duration, older.state.duration),
        timeOffset: Math.max(newer.state.timeOffset, older.state.timeOffset),
        timeWatched: Math.max(newer.state.timeWatched, older.state.timeWatched),
        overallTimeWatched: Math.max(newer.state.overallTimeWatched, older.state.overallTimeWatched),
        timesWatched: Math.max(newer.state.timesWatched, older.state.timesWatched),
        flaggedWatched: Math.max(newer.state.flaggedWatched, older.state.flaggedWatched),
        lastWatched: latestWatched,
        season: newer.state.season || older.state.season,
        episode: newer.state.episode || older.state.episode,
        videoId: newer.state.videoId || older.state.videoId,
        watchedRaw: bestWatchedRaw
      },
      genres: newer.genres.length ? newer.genres : older.genres,
      imdbRating: newer.imdbRating || older.imdbRating
    };
  }

  /**
   * Parses raw JSON string or object into a clean, deduplicated, sanitized Stremio dataset.
   */
  async function parseStremioExport(input) {
    var parsed;
    if (typeof input === 'string') {
      var cleanText = input.replace(/^\uFEFF/, '').trim();
      if (!cleanText) {
        throw new Error('Please paste your Stremio JSON or upload a stremioExport.json file.');
      }
      try {
        parsed = JSON.parse(cleanText);
      } catch (err) {
        throw new Error('Invalid JSON syntax: ' + err.message);
      }
    } else if (input && typeof input === 'object') {
      parsed = input;
    } else {
      throw new Error('Unsupported input format.');
    }

    // Automatically detect Real-Debrid /downloads or /torrents JSON exports!
    if (RdParser && RdParser.isRealDebridPayload(parsed)) {
      return RdParser.parseRealDebridExport(parsed);
    }

    var extracted = extractRawLibraryArray(parsed);
    var rawItems = extracted.items;
    var dedupMap = Object.create(null);
    var validRawCount = 0;

    for (var i = 0; i < rawItems.length; i++) {
      var item = unwrapLibraryEntry(rawItems[i]);
      if (!item) continue;
      validRawCount++;
      if (dedupMap[item.id]) {
        dedupMap[item.id] = mergeEntries(dedupMap[item.id], item);
      } else {
        dedupMap[item.id] = item;
      }
    }

    var ids = Object.keys(dedupMap);
    var duplicatesRemoved = Math.max(0, validRawCount - ids.length);

    // Decode watched bitfields & compute normalized per-item watch metrics
    var items = await Promise.all(ids.map(async function (id) {
      var entry = dedupMap[id];
      var st = entry.state;

      var bitfield = null;
      if (Bitfield && st.watchedRaw) {
        bitfield = await Bitfield.decodeWatchedBitfield(st.watchedRaw);
      }

      var vidParts = parseVideoIdParts(st.videoId || (bitfield && bitfield.anchorVideoId));
      var season = st.season > 0 ? st.season : vidParts.season;
      var episode = st.episode > 0 ? st.episode : vidParts.episode;

      // Exact recorded watch milliseconds
      var trackedMs = Math.max(st.overallTimeWatched, st.timeWatched, st.timeOffset);
      // If manually marked watched with duration available but no watch timer recorded
      var watchMs = trackedMs;
      var isEstimatedTime = false;
      if (watchMs === 0 && st.duration > 0 && (st.flaggedWatched > 0 || st.timesWatched > 0)) {
        watchMs = st.duration * Math.max(1, st.timesWatched);
        isEstimatedTime = true;
      }

      var episodesWatched = 0;
      if (entry.type === 'series' || entry.type === 'anime') {
        if (bitfield && bitfield.watchedCount > 0) {
          episodesWatched = bitfield.watchedCount;
        } else if (st.timesWatched > 0) {
          episodesWatched = st.timesWatched;
        } else if (episode > 0 && (watchMs > 0 || st.flaggedWatched > 0)) {
          episodesWatched = 1;
        } else if (watchMs > 0 || st.flaggedWatched > 0) {
          episodesWatched = 1;
        }
      }

      var progressRatio = 0;
      if (st.duration > 0) {
        var bestPos = Math.max(st.timeOffset, st.timeWatched);
        progressRatio = Math.min(1, bestPos / st.duration);
      } else if (bitfield && bitfield.totalSlots > 0) {
        progressRatio = Math.min(1, bitfield.watchedCount / bitfield.totalSlots);
      } else if (st.flaggedWatched > 0 || st.timesWatched > 0) {
        progressRatio = 1;
      }

      var isCompleted = false;
      if (entry.type === 'series' || entry.type === 'anime') {
        isCompleted = (
          st.flaggedWatched > 0 ||
          st.timesWatched > 0 ||
          (bitfield && bitfield.totalSlots > 0 && bitfield.watchedCount >= bitfield.totalSlots) ||
          (st.duration > 0 && progressRatio >= 0.8)
        );
      } else {
        isCompleted = (
          st.flaggedWatched > 0 ||
          st.timesWatched > 0 ||
          (st.duration > 0 && progressRatio >= 0.8)
        );
      }

      var hasActivity = (
        watchMs > 0 ||
        st.timesWatched > 0 ||
        st.flaggedWatched > 0 ||
        episodesWatched > 0 ||
        Boolean(st.lastWatched)
      );

      // Best date for timeline placement
      var activityDate = st.lastWatched || (hasActivity ? (entry.mtime || entry.ctime) : null);

      return {
        id: entry.id,
        name: entry.name,
        type: entry.type,
        poster: entry.poster,
        posterHD: entry.posterHD,
        background: entry.background,
        releaseYear: entry.releaseYear,
        yearRaw: entry.yearRaw,
        inLibrary: !entry.removed,
        isEphemeral: entry.removed && entry.temp,
        ctime: entry.ctime,
        mtime: entry.mtime,
        lastWatched: st.lastWatched,
        activityDate: activityDate,
        activityYear: activityDate ? activityDate.getFullYear() : null,
        watchMs: watchMs,
        trackedMs: trackedMs,
        isEstimatedTime: isEstimatedTime,
        durationMs: st.duration,
        timeOffsetMs: st.timeOffset,
        timesWatched: st.timesWatched,
        flaggedWatched: st.flaggedWatched > 0,
        progressRatio: progressRatio,
        isCompleted: isCompleted,
        hasActivity: hasActivity,
        season: season,
        episode: episode,
        episodesWatched: episodesWatched,
        bitfieldTotal: bitfield ? bitfield.totalSlots : 0,
        genres: entry.genres,
        imdbRating: entry.imdbRating,
        isImdb: /^tt\d+$/.test(entry.id)
      };
    }));

    var user = sanitizeUser(parsed.user);
    var addons = sanitizeAddons(parsed.addons);

    // Collect available years from active items
    var yearSet = Object.create(null);
    for (var j = 0; j < items.length; j++) {
      if (items[j].hasActivity && items[j].activityYear) {
        yearSet[items[j].activityYear] = true;
      }
    }
    var availableYears = Object.keys(yearSet)
      .map(function (y) { return parseInt(y, 10); })
      .sort(function (a, b) { return b - a; });

    return {
      format: extracted.format,
      rawCount: rawItems.length,
      uniqueCount: items.length,
      duplicatesRemoved: duplicatesRemoved,
      possibleCorruptExport: duplicatesRemoved >= 3 && items.length <= 3,
      user: user,
      addons: addons,
      items: items,
      availableYears: availableYears
    };
  }

  var api = {
    parseStremioExport: parseStremioExport,
    parseVideoIdParts: parseVideoIdParts,
    parseReleaseYear: parseReleaseYear
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.Parser = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
