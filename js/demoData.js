(function (root) {
  'use strict';

  var Bitfield = (typeof module !== 'undefined' && module.exports)
    ? require('./bitfield.js')
    : (root.StremioWrapped && root.StremioWrapped.Bitfield);

  var DEMO_TITLES = [
    // 2026 Series (heavy binges)
    { id: 'tt11280740', name: 'Severance', type: 'series', year: '2022', genres: ['Drama', 'Mystery', 'Sci-Fi'], imdbRating: 8.7, eps: 19, totalEps: 19, season: 2, ep: 10, hours: 18.6, date: '2026-03-22T23:18:00.000Z', removed: false, flagged: 1 },
    { id: 'tt0903747', name: 'Breaking Bad', type: 'series', year: '2008', genres: ['Crime', 'Drama', 'Thriller'], imdbRating: 9.5, eps: 42, totalEps: 62, season: 4, ep: 13, hours: 35.4, date: '2026-08-14T00:42:00.000Z', removed: false, flagged: 0 },
    { id: 'tt14452776', name: 'The Bear', type: 'series', year: '2022', genres: ['Comedy', 'Drama'], imdbRating: 8.6, eps: 28, totalEps: 28, season: 3, ep: 10, hours: 15.8, date: '2026-06-29T22:15:00.000Z', removed: false, flagged: 1 },
    { id: 'tt13406094', name: 'The White Lotus', type: 'series', year: '2021', genres: ['Comedy', 'Drama', 'Mystery'], imdbRating: 8.0, eps: 21, totalEps: 21, season: 3, ep: 8, hours: 21.2, date: '2026-04-11T21:40:00.000Z', removed: false, flagged: 1 },
    { id: 'tt7660850', name: 'Succession', type: 'series', year: '2018', genres: ['Comedy', 'Drama'], imdbRating: 8.8, eps: 24, totalEps: 39, season: 3, ep: 9, hours: 24.5, date: '2026-10-05T23:05:00.000Z', removed: true, flagged: 0 },
    { id: 'tt2788316', name: 'Shōgun', type: 'series', year: '2024', genres: ['Adventure', 'Drama', 'History'], imdbRating: 8.6, eps: 10, totalEps: 10, season: 1, ep: 10, hours: 10.4, date: '2026-02-19T22:50:00.000Z', removed: false, flagged: 1 },
    { id: 'tt11126994', name: 'Arcane', type: 'series', year: '2021', genres: ['Animation', 'Action', 'Sci-Fi'], imdbRating: 9.0, eps: 18, totalEps: 18, season: 2, ep: 9, hours: 12.6, date: '2026-11-16T01:12:00.000Z', removed: false, flagged: 1 },
    { id: 'tt5875444', name: 'Slow Horses', type: 'series', year: '2022', genres: ['Drama', 'Thriller'], imdbRating: 8.2, eps: 18, totalEps: 24, season: 3, ep: 6, hours: 14.1, date: '2026-09-27T21:30:00.000Z', removed: true, flagged: 0 },
    { id: 'tt2401256', name: 'The Night Of', type: 'series', year: '2016', genres: ['Crime', 'Drama', 'Mystery'], imdbRating: 8.4, eps: 8, totalEps: 8, season: 1, ep: 8, hours: 8.7, date: '2026-01-25T23:55:00.000Z', removed: true, flagged: 1 },
    { id: 'tt2049403', name: 'Andor', type: 'series', year: '2022', genres: ['Action', 'Adventure', 'Sci-Fi'], imdbRating: 8.4, eps: 12, totalEps: 12, season: 1, ep: 12, hours: 9.8, date: '2026-05-08T22:10:00.000Z', removed: false, flagged: 1 },

    // 2026 Movies
    { id: 'tt15239678', name: 'Dune: Part Two', type: 'movie', year: '2024', genres: ['Action', 'Adventure', 'Sci-Fi'], imdbRating: 8.5, hours: 8.3, times: 3, durMins: 166, date: '2026-08-21T22:45:00.000Z', removed: false, flagged: 1 },
    { id: 'tt6751668', name: 'Parasite', type: 'movie', year: '2019', genres: ['Drama', 'Thriller'], imdbRating: 8.5, hours: 4.4, times: 2, durMins: 132, date: '2026-07-12T23:30:00.000Z', removed: false, flagged: 1 },
    { id: 'tt17009710', name: 'Anatomy of a Fall', type: 'movie', year: '2023', genres: ['Crime', 'Drama', 'Thriller'], imdbRating: 7.7, hours: 2.5, times: 1, durMins: 151, date: '2026-03-04T21:15:00.000Z', removed: true, flagged: 1 },
    { id: 'tt28607951', name: 'Anora', type: 'movie', year: '2024', genres: ['Comedy', 'Drama', 'Romance'], imdbRating: 7.8, hours: 2.3, times: 1, durMins: 139, date: '2026-02-07T22:20:00.000Z', removed: false, flagged: 1 },
    { id: 'tt13238346', name: 'Past Lives', type: 'movie', year: '2023', genres: ['Drama', 'Romance'], imdbRating: 7.8, hours: 1.8, times: 1, durMins: 106, date: '2026-05-19T23:10:00.000Z', removed: false, flagged: 1 },
    { id: 'tt0816692', name: 'Interstellar', type: 'movie', year: '2014', genres: ['Adventure', 'Drama', 'Sci-Fi'], imdbRating: 8.7, hours: 5.6, times: 2, durMins: 169, date: '2026-10-18T00:15:00.000Z', removed: false, flagged: 1 },
    { id: 'tt2543164', name: 'Arrival', type: 'movie', year: '2016', genres: ['Drama', 'Mystery', 'Sci-Fi'], imdbRating: 7.9, hours: 1.9, times: 1, durMins: 116, date: '2026-04-26T21:55:00.000Z', removed: true, flagged: 1 },
    { id: 'tt16426418', name: 'Challengers', type: 'movie', year: '2024', genres: ['Drama', 'Romance', 'Sport'], imdbRating: 7.1, hours: 2.2, times: 1, durMins: 131, date: '2026-06-08T20:40:00.000Z', removed: true, flagged: 1 },
    { id: 'tt0118715', name: 'The Big Lebowski', type: 'movie', year: '1998', genres: ['Comedy', 'Crime'], imdbRating: 8.1, hours: 2.0, times: 1, durMins: 117, date: '2026-08-03T23:50:00.000Z', removed: true, flagged: 1 },
    { id: 'tt0083658', name: 'Blade Runner', type: 'movie', year: '1982', genres: ['Action', 'Drama', 'Sci-Fi'], imdbRating: 8.1, hours: 1.95, times: 1, durMins: 117, date: '2026-09-10T01:05:00.000Z', removed: false, flagged: 1 },
    { id: 'tt20215234', name: 'Conclave', type: 'movie', year: '2024', genres: ['Drama', 'Thriller'], imdbRating: 7.4, hours: 2.0, times: 1, durMins: 120, date: '2026-11-02T21:20:00.000Z', removed: false, flagged: 1 },
    { id: 'tt17526714', name: 'The Substance', type: 'movie', year: '2024', genres: ['Drama', 'Horror', 'Sci-Fi'], imdbRating: 7.3, hours: 1.1, times: 0, durMins: 141, date: '2026-10-31T23:45:00.000Z', removed: true, flagged: 0 },
    { id: 'tt0245429', name: 'Spirited Away', type: 'movie', year: '2001', genres: ['Animation', 'Adventure', 'Family'], imdbRating: 8.6, hours: 2.1, times: 1, durMins: 125, date: '2026-12-06T20:15:00.000Z', removed: false, flagged: 1 },

    // 2025 History (to showcase multi-year switcher!)
    { id: 'tt15398776', name: 'Oppenheimer', type: 'movie', year: '2023', genres: ['Biography', 'Drama', 'History'], imdbRating: 8.3, hours: 3.0, times: 1, durMins: 180, date: '2025-11-14T22:10:00.000Z', removed: false, flagged: 1 },
    { id: 'tt6710474', name: 'Everything Everywhere All at Once', type: 'movie', year: '2022', genres: ['Action', 'Adventure', 'Comedy'], imdbRating: 7.8, hours: 4.6, times: 2, durMins: 139, date: '2025-09-22T23:25:00.000Z', removed: false, flagged: 1 },
    { id: 'tt3032476', name: 'Better Call Saul', type: 'series', year: '2015', genres: ['Crime', 'Drama'], imdbRating: 9.0, eps: 30, totalEps: 63, season: 3, ep: 10, hours: 26.2, date: '2025-10-19T23:40:00.000Z', removed: false, flagged: 0 },
    { id: 'tt14849194', name: 'The Holdovers', type: 'movie', year: '2023', genres: ['Comedy', 'Drama'], imdbRating: 7.9, hours: 2.2, times: 1, durMins: 133, date: '2025-12-23T21:05:00.000Z', removed: false, flagged: 1 },
    { id: 'tt21064584', name: 'The Fallout', type: 'series', year: '2024', genres: ['Action', 'Adventure', 'Sci-Fi'], imdbRating: 8.4, eps: 8, totalEps: 8, season: 1, ep: 8, hours: 7.8, date: '2025-07-04T22:30:00.000Z', removed: true, flagged: 1 },

    // Unwatched Saved Watchlist items
    { id: 'tt0068646', name: 'The Godfather', type: 'movie', year: '1972', genres: ['Crime', 'Drama'], imdbRating: 9.2, hours: 0, times: 0, durMins: 175, date: null, removed: false, flagged: 0 },
    { id: 'tt0110912', name: 'Pulp Fiction', type: 'movie', year: '1994', genres: ['Crime', 'Drama'], imdbRating: 8.9, hours: 0, times: 0, durMins: 154, date: null, removed: false, flagged: 0 },
    { id: 'tt0407887', name: 'The Departed', type: 'movie', year: '2006', genres: ['Crime', 'Drama', 'Thriller'], imdbRating: 8.5, hours: 0, times: 0, durMins: 151, date: null, removed: false, flagged: 0 }
  ];

  async function buildDemoExport() {
    var library = [];

    for (var i = 0; i < DEMO_TITLES.length; i++) {
      var t = DEMO_TITLES[i];
      var watchMs = Math.round((t.hours || 0) * 3600000);
      var durMs = t.type === 'movie'
        ? (t.durMins || 120) * 60000
        : 52 * 60000;

      var watchedBitfield = '';
      var videoId = t.id;
      if (t.type === 'series' && t.eps > 0) {
        videoId = t.id + ':' + (t.season || 1) + ':' + (t.ep || t.eps);
        if (Bitfield && Bitfield.encodeWatchedBitfield) {
          var indices = [];
          for (var e = 0; e < t.eps; e++) indices.push(e);
          watchedBitfield = await Bitfield.encodeWatchedBitfield(videoId, t.totalEps || t.eps, indices);
        }
      }

      var mtime = t.date || '2026-01-10T12:00:00.000Z';
      var ts = new Date(mtime).getTime();
      var timeOffset = t.flagged ? Math.round(durMs * 0.94) : (watchMs > 0 ? Math.min(Math.round(durMs * 0.48), watchMs) : 0);

      var doc = {
        __id: t.id,
        _id: 'demo_' + t.id,
        _mtime: mtime,
        _mtimestamp: ts,
        d: {
          _ctime: mtime,
          _id: t.id,
          _mtime: mtime,
          background: 'https://images.metahub.space/background/medium/' + t.id + '/img',
          logo: '',
          name: t.name,
          poster: 'https://images.metahub.space/poster/small/' + t.id + '/img',
          posterShape: 'poster',
          removed: t.removed,
          temp: t.removed,
          type: t.type,
          year: t.year,
          genres: t.genres,
          imdbRating: t.imdbRating,
          state: {
            duration: durMs,
            episode: t.type === 'series' ? (t.ep || 0) : 0,
            flaggedWatched: t.flagged ? 1 : 0,
            lastWatched: t.date || '1970-01-01T00:00:00.000Z',
            noNotif: false,
            overallTimeWatched: watchMs,
            season: t.type === 'series' ? (t.season || 0) : 0,
            timeOffset: timeOffset,
            timeWatched: Math.min(durMs, watchMs),
            timesWatched: t.times || (t.flagged ? 1 : 0),
            video_id: videoId,
            watched: watchedBitfield
          }
        },
        user_id: 'demo_user'
      };

      library.push(doc);
      // Add an intentional duplicate for Severance to mirror real Stremio export quirks
      if (i === 0) {
        library.push(JSON.parse(JSON.stringify(doc)));
      }
    }

    return {
      addons: {
        lastModified: '2026-01-15T18:00:00.000Z',
        addons: [
          {
            transportUrl: 'https://v3-cinemeta.strem.io/manifest.json',
            manifest: { id: 'com.linvo.cinemeta', version: '3.0.14', name: 'Cinemeta', types: ['movie', 'series'], resources: ['catalog', 'meta'] },
            flags: { official: true, protected: true }
          },
          {
            transportUrl: 'https://example.invalid/stremboxd/manifest.json',
            manifest: { id: 'community.stremboxd', version: '1.2.3', name: 'Stremboxd', description: 'Letterboxd catalogs for Stremio', types: ['movie'], resources: ['catalog', 'meta'] },
            flags: { official: false, protected: false }
          },
          {
            transportUrl: 'https://example.invalid/torrentio/manifest.json',
            manifest: { id: 'com.stremio.torrentio.addon', version: '0.0.15', name: 'Torrentio RD', description: 'Torrent streams with RealDebrid support', types: ['movie', 'series', 'anime'], resources: ['stream'] },
            flags: { official: false, protected: false }
          },
          {
            transportUrl: 'https://opensubtitles-v3.strem.io/manifest.json',
            manifest: { id: 'org.stremio.opensubtitlesv3', version: '1.0.0', name: 'OpenSubtitles v3', types: ['movie', 'series'], resources: ['subtitles'] },
            flags: { official: true, protected: false }
          },
          {
            transportUrl: 'http://127.0.0.1:11470/local-addon/manifest.json',
            manifest: { id: 'org.stremio.local', version: '1.10.0', name: 'Local Files', types: ['movie', 'series'], resources: ['stream'] },
            flags: { official: true, protected: true }
          }
        ]
      },
      library: library,
      user: {
        fullname: '',
        dateRegistered: '2025-05-12T10:30:00.000Z',
        trakt: {},
        premiumPrefs: {
          userProfiles: {
            demo_user: { name: 'Demo Streamer' }
          }
        }
      }
    };
  }

  var api = {
    buildDemoExport: buildDemoExport
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.DemoData = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
