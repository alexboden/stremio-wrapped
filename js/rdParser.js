(function (root) {
  'use strict';

  var VIDEO_EXT_RE = /\.(mkv|mp4|avi|m4v|mov|webm|ts|m2ts|wmv|flv|mpg|mpeg)$/i;
  var SAMPLE_RE = /(?:^|[\s._\-\[\(])sample(?:[\s._\-\]\)]|$)/i;
  var RELEASE_CUT_RE = /\b(2160p|1080p|720p|480p|576p|4k|uhd|web[\s._-]?dl|webrip|web|bluray|blu[\s._-]?ray|bdrip|brrip|hdrip|dvdrip|remux|hdtv|x264|x265|h[\s._-]?264|h[\s._-]?265|hevc|av1|xvid|10bit|hdr10\+?|hdr|dv|dolby[\s._-]?vision|atmos|ddp?5[\s._-]?1|aac|ac3|dts|truehd|proper|repack|extended|unrated|imax|remastered|directors[\s._-]?cut|hybrid|internal|nf|amzn|atvp|dsnp|hmax|hulu|pcok|pmtp|multi|dual[\s._-]?audio|complete)\b/i;

  var DEFAULT_MOVIE_MS = 115 * 60 * 1000; // 1h 55m typical feature
  var DEFAULT_SERIES_EP_MS = 45 * 60 * 1000; // 45m typical episode
  var SESSION_DEDUP_MS = 30 * 60 * 1000; // 30m retry/link-switch window

  var SMALL_WORDS = {
    a: 1, an: 1, and: 1, as: 1, at: 1, but: 1, by: 1, for: 1,
    in: 1, nor: 1, of: 1, on: 1, or: 1, per: 1, the: 1, to: 1, vs: 1
  };

  function isRealDebridItem(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (typeof obj.filename !== 'string') return false;
    return (
      'generated' in obj ||
      'filesize' in obj ||
      'mimeType' in obj ||
      ('added' in obj && 'bytes' in obj)
    );
  }

  function isRealDebridPayload(parsed) {
    if (!parsed) return false;
    if (Array.isArray(parsed)) {
      return parsed.length > 0 && isRealDebridItem(parsed[0]);
    }
    if (typeof parsed === 'object') {
      if (parsed.source === 'real-debrid') return true;
      if (Array.isArray(parsed.downloads) && (parsed.downloads.length === 0 || isRealDebridItem(parsed.downloads[0]))) {
        return true;
      }
      if (Array.isArray(parsed.torrents) && (parsed.torrents.length === 0 || isRealDebridItem(parsed.torrents[0]))) {
        return true;
      }
    }
    return false;
  }

  function isVideoEntry(entry) {
    var name = String(entry.filename || '');
    if (!name) return false;
    if (SAMPLE_RE.test(name)) return false;

    var size = Number(entry.filesize || entry.bytes || 0);
    // Ignore tiny non-video or subtitle/sample files (< 15 MB) if size is known
    if (size > 0 && size < 15 * 1024 * 1024) return false;

    var mime = String(entry.mimeType || '').toLowerCase();
    if (mime.indexOf('video/') === 0) return true;
    if (VIDEO_EXT_RE.test(name)) return true;
    if (entry.streamable === 1) return true;
    // Torrents endpoint often gives folder/release names without .mkv extension
    if ('added' in entry && 'bytes' in entry && size >= 50 * 1024 * 1024) {
      if (!/\.(zip|rar|7z|iso|exe|dmg|pkg|pdf|epub|mp3|flac)$/i.test(name)) {
        return true;
      }
    }
    return false;
  }

  function smartTitleCase(str) {
    var words = str.trim().split(/\s+/);
    return words.map(function (word, idx) {
      if (!word) return '';
      // Keep uppercase acronyms like II, III, IV, US, UK, NYC, FBI, CSI
      if (/^[A-Z0-9]{2,4}$/.test(word) && !/^(THE|AND|FOR|OF)$/.test(word)) {
        return word;
      }
      var lower = word.toLowerCase();
      if (idx > 0 && idx < words.length - 1 && SMALL_WORDS[lower]) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }).join(' ');
  }

  function cleanTitleFragment(raw) {
    var s = String(raw || '');
    // Remove leading [Group] or (Group) release tags
    s = s.replace(/^\s*(?:\[[^\]]+\]\s*)+/, '');
    // Replace dots and underscores with spaces
    s = s.replace(/[._]+/g, ' ');
    // Remove empty/trailing brackets and dangling separators
    s = s.replace(/[\[\(\{]\s*[\]\)\}]/g, ' ');
    s = s.replace(/[\s\-:–—|]+$/, '');
    s = s.replace(/^\s*[\-:–—|]+/, '');
    s = s.replace(/\s{2,}/g, ' ').trim();
    if (!s) return 'Unknown Title';
    return smartTitleCase(s);
  }

  function normalizeKey(title, type) {
    return type + '::' + String(title || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '');
  }

  function detectQuality(filename) {
    var lower = String(filename || '').toLowerCase();
    var res = 'SD';
    if (/\b(2160p|4k|uhd)\b/.test(lower)) res = '4K';
    else if (/\b1080p\b/.test(lower)) res = '1080p';
    else if (/\b720p\b/.test(lower)) res = '720p';

    return {
      resolution: res,
      is4K: res === '4K',
      isRemux: /\bremux\b/.test(lower),
      isHDR: /\b(hdr10\+?|hdr|dolby[\s._-]?vision|(?<![a-z])dv(?![a-z]))\b/.test(lower),
      isAtmos: /\batmos\b/.test(lower)
    };
  }

  function extractYear(str) {
    // Prefer year in parentheses like (2024)
    var parenMatches = str.match(/\((19\d{2}|20\d{2})\)/g);
    if (parenMatches && parenMatches.length) {
      var lastParen = parenMatches[parenMatches.length - 1];
      var m = lastParen.match(/(19\d{2}|20\d{2})/);
      if (m) return { year: parseInt(m[1], 10), index: str.lastIndexOf(lastParen) };
    }
    // Otherwise match standalone 4-digit year not followed by 'p' (excludes 2160p/1080p)
    var re = /(?:^|[\s._\-\(\[])(19\d{2}|20[0-3]\d)(?=$|[\s._\-\)\]])/g;
    var match;
    var found = null;
    while ((match = re.exec(str)) !== null) {
      var y = parseInt(match[1], 10);
      if (y >= 1920 && y <= 2035) {
        // Avoid treating title-leading years like "2001 A Space Odyssey" or "1917" as cut points if at index 0
        if (match.index > 0) {
          found = { year: y, index: match.index };
        }
      }
    }
    return found;
  }

  function parseReleaseFilename(filename) {
    var base = String(filename || '').trim();
    // Strip path if present
    var slashIdx = Math.max(base.lastIndexOf('/'), base.lastIndexOf('\\'));
    if (slashIdx >= 0) base = base.slice(slashIdx + 1);
    // Strip video extension
    base = base.replace(VIDEO_EXT_RE, '');

    var quality = detectQuality(base);

    // 1. Check S01E02 or S01E01-E02 pattern
    var seMatch = base.match(/(?:^|[\s._\-\(\[])S(\d{1,2})[\s._-]*E(\d{1,3})(?:[\s._-]*-?[\s._-]*E(\d{1,3}))?/i);
    if (seMatch) {
      var rawTitle = base.slice(0, seMatch.index);
      var yearInfo = extractYear(rawTitle);
      var year = yearInfo ? yearInfo.year : null;
      if (yearInfo) rawTitle = rawTitle.slice(0, yearInfo.index);

      var season = parseInt(seMatch[1], 10);
      var epStart = parseInt(seMatch[2], 10);
      var epEnd = seMatch[3] ? parseInt(seMatch[3], 10) : epStart;
      var epCount = Math.max(1, Math.min(6, epEnd - epStart + 1));

      return {
        type: 'series',
        title: cleanTitleFragment(rawTitle),
        releaseYear: year,
        season: season,
        episode: epStart,
        episodeSpan: epCount,
        episodeKey: 'S' + season + 'E' + epStart,
        quality: quality
      };
    }

    // 2. Check 1x02 pattern
    var xMatch = base.match(/(?:^|[\s._\-])(\d{1,2})x(\d{2})(?=$|[\s._\-])/i);
    if (xMatch) {
      var xRaw = base.slice(0, xMatch.index);
      var xYearInfo = extractYear(xRaw);
      if (xYearInfo) xRaw = xRaw.slice(0, xYearInfo.index);
      var xSeason = parseInt(xMatch[1], 10);
      var xEp = parseInt(xMatch[2], 10);
      return {
        type: 'series',
        title: cleanTitleFragment(xRaw),
        releaseYear: xYearInfo ? xYearInfo.year : null,
        season: xSeason,
        episode: xEp,
        episodeSpan: 1,
        episodeKey: 'S' + xSeason + 'E' + xEp,
        quality: quality
      };
    }

    // 3. Check Anime pattern: "[SubsPlease] Solo Leveling - 12 (1080p)"
    var animeMatch = base.match(/^\s*\[[^\]]+\]\s*(.+?)\s*[-–—]\s*(\d{1,3})(?:v\d)?(?:\s*[\(\[]|\s*$)/i);
    if (animeMatch) {
      var aEp = parseInt(animeMatch[2], 10);
      return {
        type: 'series',
        title: cleanTitleFragment(animeMatch[1]),
        releaseYear: null,
        season: 1,
        episode: aEp,
        episodeSpan: 1,
        episodeKey: 'S1E' + aEp,
        quality: quality
      };
    }

    // 4. Season pack check (e.g. "Severance.S02.2160p...")
    var seasonOnly = base.match(/(?:^|[\s._\-])(?:S(\d{1,2})|Season[\s._-]*(\d{1,2}))(?=$|[\s._\-])/i);
    if (seasonOnly) {
      var sRaw = base.slice(0, seasonOnly.index);
      var sYear = extractYear(sRaw);
      if (sYear) sRaw = sRaw.slice(0, sYear.index);
      var seaNum = parseInt(seasonOnly[1] || seasonOnly[2], 10);
      return {
        type: 'series',
        title: cleanTitleFragment(sRaw),
        releaseYear: sYear ? sYear.year : null,
        season: seaNum,
        episode: 1,
        episodeSpan: 1,
        episodeKey: 'S' + seaNum + 'PACK',
        quality: quality
      };
    }

    // 5. Movie!
    var mYearInfo = extractYear(base);
    var mRaw = base;
    if (mYearInfo) {
      mRaw = base.slice(0, mYearInfo.index);
    } else {
      var cutMatch = base.match(RELEASE_CUT_RE);
      if (cutMatch && cutMatch.index > 0) {
        mRaw = base.slice(0, cutMatch.index);
      }
    }

    return {
      type: 'movie',
      title: cleanTitleFragment(mRaw),
      releaseYear: mYearInfo ? mYearInfo.year : null,
      season: 0,
      episode: 0,
      episodeSpan: 0,
      episodeKey: '',
      quality: quality
    };
  }

  function parseDateSafe(val) {
    if (!val) return null;
    var d = new Date(val);
    if (isNaN(d.getTime()) || d.getUTCFullYear() < 1990) return null;
    return d;
  }

  function parseRealDebridExport(parsed) {
    var rawEntries = [];
    var sourceLabel = 'real-debrid';
    var username = 'Real-Debrid Streamer';

    if (Array.isArray(parsed)) {
      rawEntries = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (parsed.user && parsed.user.username) {
        username = String(parsed.user.username);
      }
      var dl = Array.isArray(parsed.downloads) ? parsed.downloads : [];
      var tor = Array.isArray(parsed.torrents) ? parsed.torrents : [];
      // Prefer /downloads because it logs every individual streamed video file with exact timestamps;
      // fallback to /torrents if /downloads is empty
      rawEntries = dl.length > 0 ? dl : tor;
    }

    // Filter to valid video streams & sort chronologically (oldest -> newest) for session deduplication
    var videoStreams = [];
    for (var i = 0; i < rawEntries.length; i++) {
      var entry = rawEntries[i];
      if (!entry || !isVideoEntry(entry)) continue;
      var date = parseDateSafe(entry.generated || entry.added || entry.ended);
      var parsedFile = parseReleaseFilename(entry.filename);
      var bytes = Math.max(0, Number(entry.filesize || entry.bytes || 0));

      videoStreams.push({
        raw: entry,
        date: date,
        ts: date ? date.getTime() : 0,
        bytes: bytes,
        parsed: parsedFile
      });
    }

    videoStreams.sort(function (a, b) { return a.ts - b.ts; });

    // Group streams into canonical Movie / Series items with 30-min retry dedup
    var groups = Object.create(null);
    var totalBytesStreamed = 0;
    var totalVideoStreams = 0;
    var qualityCounts = { '4K': 0, '1080p': 0, '720p': 0, 'SD': 0 };
    var remuxCount = 0;
    var hdrCount = 0;
    var atmosCount = 0;
    var retriesMerged = 0;

    for (var s = 0; s < videoStreams.length; s++) {
      var st = videoStreams[s];
      var pf = st.parsed;
      var key = normalizeKey(pf.title, pf.type);
      if (!key || key === pf.type + '::') continue;

      totalVideoStreams++;
      totalBytesStreamed += st.bytes;
      qualityCounts[pf.quality.resolution] = (qualityCounts[pf.quality.resolution] || 0) + 1;
      if (pf.quality.isRemux) remuxCount++;
      if (pf.quality.isHDR) hdrCount++;
      if (pf.quality.isAtmos) atmosCount++;

      var g = groups[key];
      if (!g) {
        g = groups[key] = {
          id: 'rd:' + key,
          name: pf.title,
          type: pf.type,
          releaseYear: pf.releaseYear,
          firstDate: st.date,
          lastDate: st.date,
          bytes: 0,
          streamCount: 0,
          sessionCount: 0,
          lastSessionTsBySlot: Object.create(null),
          uniqueEpisodes: Object.create(null),
          episodeCount: 0,
          maxSeason: 0,
          maxEpisode: 0,
          qualities: Object.create(null),
          has4K: false,
          hasRemux: false,
          hasHDR: false,
          hasAtmos: false,
          activityEvents: []
        };
      }

      if (!g.releaseYear && pf.releaseYear) g.releaseYear = pf.releaseYear;
      if (st.date && (!g.firstDate || st.date < g.firstDate)) g.firstDate = st.date;
      if (st.date && (!g.lastDate || st.date > g.lastDate)) g.lastDate = st.date;

      g.bytes += st.bytes;
      g.streamCount++;
      g.qualities[pf.quality.resolution] = (g.qualities[pf.quality.resolution] || 0) + 1;
      if (pf.quality.is4K) g.has4K = true;
      if (pf.quality.isRemux) g.hasRemux = true;
      if (pf.quality.isHDR) g.hasHDR = true;
      if (pf.quality.isAtmos) g.hasAtmos = true;

      if (pf.type === 'series') {
        if (pf.season > g.maxSeason || (pf.season === g.maxSeason && pf.episode > g.maxEpisode)) {
          g.maxSeason = pf.season;
          g.maxEpisode = pf.episode;
        }
      }

      // Check 30-min dedup window for link-switching / buffering retries on the same slot
      var slotKey = pf.type === 'series' ? (pf.episodeKey || 'ep') : 'movie';
      var prevTs = g.lastSessionTsBySlot[slotKey];
      var isRetry = prevTs && st.ts > 0 && (st.ts - prevTs) <= SESSION_DEDUP_MS;

      if (isRetry) {
        retriesMerged++;
      } else {
        g.sessionCount++;
        g.lastSessionTsBySlot[slotKey] = st.ts;
        if (pf.type === 'series') {
          if (!g.uniqueEpisodes[slotKey]) {
            g.uniqueEpisodes[slotKey] = true;
            g.episodeCount += (pf.episodeSpan || 1);
          }
        }
        if (st.date) {
          g.activityEvents.push({
            date: st.date,
            watchMs: pf.type === 'series'
              ? DEFAULT_SERIES_EP_MS * (pf.episodeSpan || 1)
              : DEFAULT_MOVIE_MS,
            bytes: st.bytes
          });
        }
      }
    }

    var keys = Object.keys(groups);
    var yearSet = Object.create(null);

    var items = keys.map(function (k) {
      var g = groups[k];
      var estMs = g.type === 'series'
        ? Math.max(1, g.sessionCount) * DEFAULT_SERIES_EP_MS
        : Math.max(1, g.sessionCount) * DEFAULT_MOVIE_MS;

      var actDate = g.lastDate || g.firstDate;
      var yearsPresent = [];
      for (var e = 0; e < g.activityEvents.length; e++) {
        var ey = g.activityEvents[e].date.getFullYear();
        yearSet[ey] = true;
        if (yearsPresent.indexOf(ey) === -1) yearsPresent.push(ey);
      }
      if (actDate) {
        yearSet[actDate.getFullYear()] = true;
      }

      return {
        id: g.id,
        name: g.name,
        type: g.type,
        poster: '',
        posterHD: '',
        background: '',
        releaseYear: g.releaseYear,
        yearRaw: g.releaseYear ? String(g.releaseYear) : '',
        inLibrary: false,
        isEphemeral: false,
        ctime: g.firstDate,
        mtime: g.lastDate,
        lastWatched: g.lastDate,
        activityDate: actDate,
        activityYear: actDate ? actDate.getFullYear() : null,
        activityEvents: g.activityEvents,
        watchMs: estMs,
        trackedMs: 0,
        isEstimatedTime: true,
        durationMs: g.type === 'series' ? DEFAULT_SERIES_EP_MS : DEFAULT_MOVIE_MS,
        timeOffsetMs: 0,
        timesWatched: g.sessionCount,
        flaggedWatched: true,
        progressRatio: 1,
        isCompleted: true,
        hasActivity: true,
        season: g.maxSeason,
        episode: g.maxEpisode,
        episodesWatched: g.type === 'series' ? Math.max(g.episodeCount, g.sessionCount) : 0,
        bitfieldTotal: 0,
        genres: [],
        imdbRating: null,
        isImdb: false,
        totalBytes: g.bytes,
        streamCount: g.streamCount,
        has4K: g.has4K,
        hasRemux: g.hasRemux,
        hasHDR: g.hasHDR,
        hasAtmos: g.hasAtmos
      };
    });

    var availableYears = Object.keys(yearSet)
      .map(function (y) { return parseInt(y, 10); })
      .sort(function (a, b) { return b - a; });

    return {
      format: sourceLabel,
      rawCount: rawEntries.length,
      uniqueCount: items.length,
      duplicatesRemoved: retriesMerged,
      possibleCorruptExport: false,
      isRealDebrid: true,
      rdStats: {
        totalBytesStreamed: totalBytesStreamed,
        totalVideoStreams: totalVideoStreams,
        retriesMerged: retriesMerged,
        qualityCounts: qualityCounts,
        remuxCount: remuxCount,
        hdrCount: hdrCount,
        atmosCount: atmosCount
      },
      user: {
        displayName: username,
        dateRegistered: null,
        hasTrakt: false
      },
      addons: {
        items: [
          {
            id: 'rd.history',
            name: 'Real-Debrid',
            version: '',
            types: ['movie', 'series'],
            category: 'Streams',
            official: false,
            protected: false,
            isDebrid: true,
            isDiscovery: false,
            hasStream: true,
            hasCatalog: false,
            hasSubtitles: false,
            hasMeta: false
          }
        ],
        lastModified: null
      },
      items: items,
      availableYears: availableYears
    };
  }

  var api = {
    isRealDebridPayload: isRealDebridPayload,
    parseRealDebridExport: parseRealDebridExport,
    parseReleaseFilename: parseReleaseFilename,
    normalizeKey: normalizeKey
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.RdParser = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
