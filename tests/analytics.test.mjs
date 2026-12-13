import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Bitfield = require('../js/bitfield.js');
const Parser = require('../js/parser.js');
const RdParser = require('../js/rdParser.js');
const Analytics = require('../js/analytics.js');
const DemoData = require('../js/demoData.js');
const ShareCard = require('../js/shareCard.js');

test('decodes authentic Stremio watched bitfield string', async () => {
  const decoded = await Bitfield.decodeWatchedBitfield('tt37543147:1:1:1:eJxjBAAAAgAC');
  assert.ok(decoded);
  assert.equal(decoded.anchorVideoId, 'tt37543147:1:1');
  assert.equal(decoded.totalSlots, 1);
  assert.equal(decoded.watchedCount, 1);
});

test('round-trips multi-episode watched bitfield encoding and decoding', async () => {
  const indices = [0, 1, 2, 5, 7, 10, 11, 18];
  const encoded = await Bitfield.encodeWatchedBitfield('tt11280740:2:10', 19, indices);
  const decoded = await Bitfield.decodeWatchedBitfield(encoded);
  assert.ok(decoded);
  assert.equal(decoded.anchorVideoId, 'tt11280740:2:10');
  assert.equal(decoded.totalSlots, 19);
  assert.equal(decoded.watchedCount, indices.length);
});

test('deduplicates repeated stremioExport library entries and strips secrets', async () => {
  const singleEntry = {
    __id: 'tt37543147',
    _id: '6a822910e39676682447a4fc',
    _mtime: '2026-08-16T21:46:02.997Z',
    _mtimestamp: 1786916762997,
    d: {
      _ctime: '2026-08-16T21:18:08.210Z',
      _id: 'tt37543147',
      _mtime: '2026-08-16T21:46:02.997Z',
      name: 'Life, Larry and the Pursuit of Unhappiness: an Almost History of America',
      poster: 'https://images.metahub.space/poster/small/tt37543147/img',
      removed: true,
      temp: true,
      type: 'series',
      year: '',
      state: {
        duration: 1928480,
        episode: 0,
        flaggedWatched: 1,
        lastWatched: '2026-08-16T21:46:02.734Z',
        overallTimeWatched: 1562009,
        season: 0,
        timeOffset: 1552009,
        timeWatched: 1562009,
        timesWatched: 1,
        video_id: 'tt37543147:1:1',
        watched: 'tt37543147:1:1:1:eJxjBAAAAgAC'
      }
    },
    user_id: 'secret_user_id_123'
  };

  const mockExport = {
    addons: {
      addons: [
        {
          transportUrl: 'https://torrentio.strem.fun/realdebrid=SUPER_SECRET_TOKEN_XYZ/manifest.json',
          manifest: {
            id: 'com.stremio.torrentio.addon',
            version: '0.0.15',
            name: 'Torrentio RD',
            description: 'RealDebrid streams',
            types: ['movie', 'series'],
            resources: ['stream']
          },
          flags: { official: false, protected: false }
        }
      ]
    },
    library: Array.from({ length: 12 }, () => structuredClone(singleEntry)),
    user: {
      _id: 'secret_user_id_123',
      email: 'private@example.com',
      dateRegistered: '2026-08-03T02:42:32.846Z',
      premiumPrefs: { userProfiles: { u1: { name: 'Master Profile' } } }
    }
  };

  const parsed = await Parser.parseStremioExport(mockExport);
  assert.equal(parsed.rawCount, 12);
  assert.equal(parsed.uniqueCount, 1);
  assert.equal(parsed.duplicatesRemoved, 11);
  assert.equal(parsed.possibleCorruptExport, true);

  // Verify zero secret leakage
  const serialized = JSON.stringify(parsed);
  assert.equal(serialized.includes('SUPER_SECRET_TOKEN_XYZ'), false);
  assert.equal(serialized.includes('private@example.com'), false);
  assert.equal(serialized.includes('secret_user_id_123'), false);

  // Verify item metrics
  const item = parsed.items[0];
  assert.equal(item.season, 1);
  assert.equal(item.episode, 1);
  assert.equal(item.episodesWatched, 1);
  assert.equal(item.isCompleted, true);
  assert.equal(item.hasActivity, true);
  assert.equal(item.activityYear, 2026);

  // Verify analytics on sparse 1-item export
  const stats = Analytics.computeWrapped(parsed, 'all');
  assert.equal(stats.watchedCount, 1);
  assert.equal(stats.seriesCount, 1);
  assert.equal(stats.totalEpisodesWatched, 1);
  assert.equal(stats.totalMinutes, 26);
  assert.equal(stats.completionRate, 100);
  assert.equal(stats.periodLabel, '2026');
  assert.ok(stats.persona.title);
  assert.ok(ShareCard.buildTextSummary(stats, Analytics).includes('Life, Larry'));
});

test('supports flat array and datastoreGet result formats', async () => {
  const flatItems = [
    {
      _id: 'tt0816692',
      name: 'Interstellar',
      type: 'movie',
      year: '2014',
      state: {
        overallTimeWatched: 10140000,
        duration: 10140000,
        timesWatched: 1,
        flaggedWatched: 1,
        lastWatched: '2026-05-01T21:00:00.000Z'
      }
    },
    {
      _id: 'tt0068646',
      name: 'The Godfather',
      type: 'movie',
      year: '1972',
      removed: false,
      state: {
        overallTimeWatched: 0,
        lastWatched: '1970-01-01T00:00:00.000Z'
      }
    }
  ];

  const fromArray = await Parser.parseStremioExport(flatItems);
  const fromResult = await Parser.parseStremioExport({ result: flatItems });

  assert.equal(fromArray.uniqueCount, 2);
  assert.equal(fromResult.uniqueCount, 2);

  const stats = Analytics.computeWrapped(fromArray, 'all');
  assert.equal(stats.watchedCount, 1);
  assert.equal(stats.watchlistUnwatchedCount, 1);
  assert.equal(stats.topTitle.name, 'Interstellar');
});

test('demo dataset parses cleanly and supports multi-year filtering', async () => {
  const rawDemo = await DemoData.buildDemoExport();
  const parsed = await Parser.parseStremioExport(rawDemo);

  assert.equal(parsed.duplicatesRemoved, 1);
  assert.equal(parsed.possibleCorruptExport, false);
  assert.deepEqual(parsed.availableYears, [2026, 2025]);

  const stats2026 = Analytics.computeWrapped(parsed, 2026);
  const stats2025 = Analytics.computeWrapped(parsed, 2025);
  const statsAll = Analytics.computeWrapped(parsed, 'all');

  assert.ok(stats2026.watchedCount > 15);
  assert.ok(stats2025.watchedCount >= 5);
  assert.equal(statsAll.watchedCount, stats2026.watchedCount + stats2025.watchedCount);
  assert.ok(stats2026.totalEpisodesWatched > 100);
  assert.ok(stats2026.topTitles.length === 5);
  assert.ok(stats2026.topGenres.length > 0);
  assert.ok(stats2026.avgImdbRating > 7);
  assert.equal(stats2026.setupArchetype.title, 'The Cinephile Rocketship');
});

test('parses Real-Debrid downloads, merges 30-min link retries, and computes bandwidth & quality stats', async () => {
  const rdDownloads = [
    // Movie with a retry 5 minutes later (should merge into 1 watch session, sum bytes)
    {
      id: 'd1',
      filename: 'Dune.Part.Two.2024.2160p.WEB-DL.DDP5.1.Atmos.DV.HDR.H.265-FLUX.mkv',
      mimeType: 'video/x-matroska',
      filesize: 22 * 1024 * 1024 * 1024,
      streamable: 1,
      generated: '2026-08-10T22:00:00.000Z'
    },
    {
      id: 'd2',
      filename: 'Dune.Part.Two.2024.1080p.BluRay.x264.mkv',
      mimeType: 'video/x-matroska',
      filesize: 10 * 1024 * 1024 * 1024,
      streamable: 1,
      generated: '2026-08-10T22:05:00.000Z'
    },
    // Series episodes across 2 years
    {
      id: 'd3',
      filename: 'Severance.S02E01.Hello.Ms.Cobel.2160p.ATVP.WEB-DL.HDR.mkv',
      mimeType: 'video/x-matroska',
      filesize: 6 * 1024 * 1024 * 1024,
      streamable: 1,
      generated: '2026-02-01T23:10:00.000Z'
    },
    {
      id: 'd4',
      filename: 'Severance.S02E02.Goodbye.Mrs.Selvig.2160p.ATVP.WEB-DL.HDR.mkv',
      mimeType: 'video/x-matroska',
      filesize: 6 * 1024 * 1024 * 1024,
      streamable: 1,
      generated: '2026-02-02T00:05:00.000Z'
    },
    {
      id: 'd5',
      filename: 'Severance.S01E09.1080p.WEB-DL.mkv',
      mimeType: 'video/x-matroska',
      filesize: 3 * 1024 * 1024 * 1024,
      streamable: 1,
      generated: '2025-12-20T22:00:00.000Z'
    },
    // Anime release
    {
      id: 'd6',
      filename: '[SubsPlease] Solo Leveling - 12 (1080p) [ABCD1234].mkv',
      mimeType: 'video/x-matroska',
      filesize: 1400 * 1024 * 1024,
      streamable: 1,
      generated: '2026-03-14T21:30:00.000Z'
    },
    // Non-video / sample file (should be ignored)
    {
      id: 'd7',
      filename: 'Dune.Part.Two.2024.sample.mkv',
      mimeType: 'video/x-matroska',
      filesize: 50 * 1024 * 1024,
      streamable: 1,
      generated: '2026-08-10T22:00:00.000Z'
    },
    {
      id: 'd8',
      filename: 'Dune.Part.Two.2024.en.srt',
      mimeType: 'text/plain',
      filesize: 120000,
      streamable: 0,
      generated: '2026-08-10T22:00:00.000Z'
    }
  ];

  assert.equal(RdParser.isRealDebridPayload(rdDownloads), true);

  const parsed = await Parser.parseStremioExport(rdDownloads);
  assert.equal(parsed.isRealDebrid, true);
  assert.equal(parsed.uniqueCount, 3); // Dune Part Two, Severance, Solo Leveling
  assert.equal(parsed.duplicatesRemoved, 1); // Merged the 5-min Dune retry
  assert.deepEqual(parsed.availableYears, [2026, 2025]);

  const statsAll = Analytics.computeWrapped(parsed, 'all');
  assert.equal(statsAll.isRealDebrid, true);
  assert.equal(statsAll.moviesCount, 1);
  assert.equal(statsAll.seriesCount, 2);
  assert.equal(statsAll.totalEpisodesWatched, 4); // 3 Severance + 1 Solo Leveling
  assert.equal(statsAll.itemsWith4K, 2); // Dune + Severance
  assert.ok(statsAll.totalBytesStreamed > 45 * 1024 * 1024 * 1024);

  // Verify year filter splits Severance events cleanly between 2026 and 2025
  const stats2026 = Analytics.computeWrapped(parsed, 2026);
  const sev2026 = stats2026.activeItems.find((i) => i.name === 'Severance');
  assert.equal(sev2026.episodesWatched, 2);

  const stats2025 = Analytics.computeWrapped(parsed, 2025);
  assert.equal(stats2025.watchedCount, 1);
  assert.equal(stats2025.activeItems[0].episodesWatched, 1);
});
