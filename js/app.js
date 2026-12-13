(function (root) {
  'use strict';

  var NS = root.StremioWrapped || {};
  var Parser = NS.Parser;
  var Analytics = NS.Analytics;
  var Enricher = NS.Enricher;
  var DemoData = NS.DemoData;
  var ShareCard = NS.ShareCard;
  var StoryView = NS.StoryView;
  var DashboardView = NS.DashboardView;

  document.addEventListener('DOMContentLoaded', function () {
    // Elements
    var landingView = document.getElementById('landingView');
    var wrappedApp = document.getElementById('wrappedApp');
    var ambientBg = document.getElementById('ambientBg');

    var dropZone = document.getElementById('dropZone');
    var fileInput = document.getElementById('fileInput');
    var jsonInput = document.getElementById('jsonInput');
    var enrichOnLoadToggle = document.getElementById('enrichOnLoadToggle');
    var importError = document.getElementById('importError');
    var generateBtn = document.getElementById('generateBtn');
    var tryDemoBtn = document.getElementById('tryDemoBtn');

    var consoleSnippetCode = document.getElementById('consoleSnippetCode');
    var copySnippetBtn = document.getElementById('copySnippetBtn');

    var corruptExportBanner = document.getElementById('corruptExportBanner');
    var corruptBannerMsg = document.getElementById('corruptBannerMsg');
    var fixIncompleteExportBtn = document.getElementById('fixIncompleteExportBtn');
    var dismissCorruptBannerBtn = document.getElementById('dismissCorruptBannerBtn');

    var backToImportBtn = document.getElementById('backToImportBtn');
    var demoBadge = document.getElementById('demoBadge');
    var modeStoryBtn = document.getElementById('modeStoryBtn');
    var modeDashboardBtn = document.getElementById('modeDashboardBtn');
    var yearSelect = document.getElementById('yearSelect');
    var enrichToolbarBtn = document.getElementById('enrichToolbarBtn');
    var enrichBtnLabel = document.getElementById('enrichBtnLabel');
    var downloadCardToolbarBtn = document.getElementById('downloadCardToolbarBtn');

    var storyViewEl = document.getElementById('storyView');
    var dashboardViewEl = document.getElementById('dashboardView');
    var toastEl = document.getElementById('toast');

    // App State
    var state = {
      dataset: null,
      stats: null,
      selectedYear: 'all',
      viewMode: 'story',
      isDemo: false,
      isEnriching: false
    };

    var toastTimer = null;
    function showToast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.hidden = true;
      }, 3200);
    }

    function showError(msg) {
      importError.textContent = msg;
      importError.hidden = false;
    }

    function clearError() {
      importError.textContent = '';
      importError.hidden = true;
    }

    // Controllers
    var storyCtrl = StoryView.createStoryController({
      cardEl: document.getElementById('storyCard'),
      progressBarEl: document.getElementById('storyProgressBar'),
      contentEl: document.getElementById('storySlideContent'),
      decorEl: document.getElementById('storyDecor'),
      chaptersEl: document.getElementById('storyChapters'),
      labelEl: document.getElementById('storySlideLabel'),
      counterEl: document.getElementById('slideCounter'),
      prevBtn: document.getElementById('storyPrevArrow'),
      nextBtn: document.getElementById('storyNextArrow'),
      playPauseBtn: document.getElementById('storyPlayPauseBtn'),
      pauseIcon: document.getElementById('pauseIcon'),
      playIcon: document.getElementById('playIcon'),
      ambientBg: ambientBg,
      Analytics: Analytics,
      onAction: handleSharedAction
    });

    var dashboardCtrl = DashboardView.createDashboardController({
      containerEl: document.getElementById('dashboardContent'),
      Analytics: Analytics,
      StoryView: StoryView,
      onAction: handleSharedAction
    });

    function handleSharedAction(action) {
      if (!state.stats) return;
      if (action === 'download-png') {
        var file = ShareCard.downloadShareCardPng(state.stats, Analytics);
        showToast('Saved ' + file);
      } else if (action === 'copy-text') {
        var txt = ShareCard.buildTextSummary(state.stats, Analytics);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            showToast('Wrapped summary copied to clipboard!');
          }).catch(function () {
            showToast('Could not access clipboard.');
          });
        } else {
          showToast('Clipboard API unavailable in this browser.');
        }
      } else if (action === 'open-dashboard') {
        setViewMode('dashboard');
      } else if (action === 'replay-story') {
        setViewMode('story');
        storyCtrl.load(state.stats, 0);
      }
    }

    function setViewMode(mode) {
      state.viewMode = mode;
      var isStory = mode === 'story';
      storyViewEl.hidden = !isStory;
      dashboardViewEl.hidden = isStory;
      modeStoryBtn.classList.toggle('active', isStory);
      modeStoryBtn.setAttribute('aria-selected', String(isStory));
      modeDashboardBtn.classList.toggle('active', !isStory);
      modeDashboardBtn.setAttribute('aria-selected', String(!isStory));

      if (isStory && state.stats) {
        storyCtrl.load(state.stats, 0);
      } else {
        storyCtrl.stop();
        if (state.stats) dashboardCtrl.render(state.stats);
      }
    }

    function populateYearSelector(availableYears, selected) {
      var opts = ['<option value="all">All Time</option>'];
      for (var i = 0; i < availableYears.length; i++) {
        var y = availableYears[i];
        opts.push('<option value="' + y + '">' + y + '</option>');
      }
      yearSelect.innerHTML = opts.join('');
      yearSelect.value = String(selected);
    }

    function recomputeAndRender(preserveSlide) {
      if (!state.dataset) return;
      state.stats = Analytics.computeWrapped(state.dataset, state.selectedYear);

      // Update enrich button visibility/state
      var needsEnrich = state.dataset.items.some(function (it) {
        return it.hasActivity && (!it.genres || it.genres.length === 0 || !it.poster);
      });
      enrichToolbarBtn.hidden = !needsEnrich;
      if (state.dataset.isRealDebrid) {
        enrichBtnLabel.textContent = 'Enrich Posters & Genres';
      } else {
        enrichBtnLabel.textContent = 'Enrich Genres';
      }

      if (state.viewMode === 'story') {
        storyCtrl.load(state.stats, preserveSlide ? undefined : 0);
      } else {
        dashboardCtrl.render(state.stats);
      }
    }

    async function runEnrichment() {
      if (!state.dataset || state.isEnriching) return;
      state.isEnriching = true;
      enrichToolbarBtn.disabled = true;
      enrichBtnLabel.textContent = 'Enriching...';

      try {
        var res = await Enricher.enrichDataset(state.dataset, {
          maxItems: 60,
          onProgress: function (done, total) {
            if (total > 0) {
              enrichBtnLabel.textContent = 'Enriching ' + done + '/' + total;
            }
          }
        });
        recomputeAndRender(false);
        if (res.enriched > 0) {
          showToast('Enriched ' + res.enriched + ' titles with genres & IMDb ratings!');
        } else {
          showToast('Could not reach Cinemeta API (or no IMDb titles needed enrichment).');
        }
      } finally {
        state.isEnriching = false;
        enrichToolbarBtn.disabled = false;
        enrichBtnLabel.textContent = 'Enrich Genres';
      }
    }

    async function launchWithInput(rawInput, isDemo) {
      clearError();
      generateBtn.disabled = true;
      tryDemoBtn.disabled = true;

      try {
        var dataset = await Parser.parseStremioExport(rawInput);

        // Pick smart initial timeframe: if latest year has >= 5 titles and multiple years exist, default to latest year; else All Time
        var defaultYear = 'all';
        if (dataset.availableYears.length > 1) {
          var latest = dataset.availableYears[0];
          var latestCount = dataset.items.filter(function (i) { return i.hasActivity && i.activityYear === latest; }).length;
          if (latestCount >= 5) {
            defaultYear = latest;
          }
        }

        state.dataset = dataset;
        state.selectedYear = defaultYear;
        state.isDemo = Boolean(isDemo);

        demoBadge.hidden = !state.isDemo;
        populateYearSelector(dataset.availableYears, state.selectedYear);
        dashboardCtrl.resetFilters();

        landingView.hidden = true;
        wrappedApp.hidden = false;
        setViewMode('story');
        recomputeAndRender(false);

        if (dataset.possibleCorruptExport && !isDemo) {
          corruptBannerMsg.textContent =
            'This Stremio GDPR export only has ' + dataset.uniqueCount + ' unique ' +
            (dataset.uniqueCount === 1 ? 'title' : 'titles') +
            ' (repeated ' + dataset.rawCount + '× — a known Stremio export bug). Use the web.stremio.com export command to get your complete history.';
          corruptExportBanner.hidden = false;
        } else {
          corruptExportBanner.hidden = true;
        }

        if (dataset.duplicatesRemoved > 0 && !dataset.possibleCorruptExport) {
          var dedupLabel = dataset.isRealDebrid
            ? ('Merged ' + dataset.duplicatesRemoved + ' duplicate stream retries.')
            : ('Deduplicated ' + dataset.duplicatesRemoved + ' repeated export ' + (dataset.duplicatesRemoved === 1 ? 'entry' : 'entries') + '.');
          showToast(dedupLabel);
        }

        if (!isDemo && ((enrichOnLoadToggle && enrichOnLoadToggle.checked) || dataset.isRealDebrid)) {
          runEnrichment();
        }
      } catch (err) {
        showError(err.message || 'Could not parse this Stremio export.');
      } finally {
        generateBtn.disabled = false;
        tryDemoBtn.disabled = false;
      }
    }

    // 1-Click Stremio Web Console Exporter (bypasses Stremio GDPR export bug)
    var CONSOLE_SNIPPET =
      '(async()=>{const p=JSON.parse(localStorage.getItem("profile")||"{}");const k=p?.auth?.key;if(!k)return alert("Sign in to web.stremio.com first!");' +
      'const post=(ep,b)=>fetch("https://api.strem.io/api/"+ep,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({authKey:k,...b})}).then(r=>r.json());' +
      'const[lib,add]=await Promise.all([post("datastoreGet",{collection:"libraryItem",ids:[],all:true}),post("addonCollectionGet",{update:false})]);' +
      'const safeAddons=(add?.result?.addons||[]).map(a=>({manifest:a.manifest,flags:a.flags}));' +
      'const u=p?.auth?.user||{};const out={library:lib?.result||[],addons:{addons:safeAddons,lastModified:add?.result?.lastModified},user:{fullname:u.fullname||"",dateRegistered:u.dateRegistered,premiumPrefs:u.premiumPrefs}};' +
      'const b=new Blob([JSON.stringify(out)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="stremio-full-history.json";a.click();' +
      'console.log("Exported "+out.library.length+" Stremio library items!");})();';

    if (consoleSnippetCode) {
      consoleSnippetCode.textContent = CONSOLE_SNIPPET;
    }

    copySnippetBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(CONSOLE_SNIPPET).then(function () {
          var label = copySnippetBtn.querySelector('span');
          if (label) {
            label.textContent = 'Copied';
            setTimeout(function () { label.textContent = 'Copy Command'; }, 2000);
          }
          showToast('Command copied — paste it in the web.stremio.com console.');
        }).catch(function () {
          showToast('Could not copy automatically — select the command text manually.');
        });
      }
    });

    fixIncompleteExportBtn.addEventListener('click', function () {
      storyCtrl.stop();
      wrappedApp.hidden = true;
      landingView.hidden = false;
      copySnippetBtn.focus();
    });

    dismissCorruptBannerBtn.addEventListener('click', function () {
      corruptExportBanner.hidden = true;
    });

    // Landing Interactions
    var loadedFileText = null;
    var loadedFilePreview = null;

    jsonInput.addEventListener('input', function () {
      loadedFileText = null;
      loadedFilePreview = null;
    });

    generateBtn.addEventListener('click', function () {
      var payload = (loadedFileText && jsonInput.value === loadedFilePreview)
        ? loadedFileText
        : jsonInput.value;
      launchWithInput(payload, false);
    });

    tryDemoBtn.addEventListener('click', async function () {
      var demo = await DemoData.buildDemoExport();
      launchWithInput(demo, true);
    });

    function readJsonFile(file) {
      if (!file) return;
      clearError();
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        if (text.length > 180000) {
          loadedFileText = text;
          loadedFilePreview = '// Loaded ' + file.name + ' (' + Math.round(text.length / 1024) + ' KB)\n' + text.slice(0, 4000) + '\n...';
          jsonInput.value = loadedFilePreview;
        } else {
          loadedFileText = null;
          loadedFilePreview = null;
          jsonInput.value = text;
        }
        launchWithInput(text, false);
      };
      reader.onerror = function () {
        showError('Could not read the selected file.');
      };
      reader.readAsText(file);
    }

    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) {
        readJsonFile(fileInput.files[0]);
        fileInput.value = '';
      }
    });

    // Drag & Drop support
    ['dragenter', 'dragover'].forEach(function (evName) {
      dropZone.addEventListener(evName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(function (evName) {
      dropZone.addEventListener(evName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('drag-over');
      });
    });

    dropZone.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) {
        readJsonFile(files[0]);
      }
    });

    // Toolbar Interactions
    backToImportBtn.addEventListener('click', function () {
      storyCtrl.stop();
      wrappedApp.hidden = true;
      landingView.hidden = false;
      // Reset ambient orbs to Cinema Editorial defaults
      var o1 = ambientBg.querySelector('.orb-1');
      var o2 = ambientBg.querySelector('.orb-2');
      var o3 = ambientBg.querySelector('.orb-3');
      if (o1) o1.style.background = '#6c5ce7';
      if (o2) o2.style.background = '#f5c451';
      if (o3) o3.style.background = '#2dd4bf';
    });

    modeStoryBtn.addEventListener('click', function () { setViewMode('story'); });
    modeDashboardBtn.addEventListener('click', function () { setViewMode('dashboard'); });

    yearSelect.addEventListener('change', function () {
      state.selectedYear = yearSelect.value === 'all' ? 'all' : Number(yearSelect.value);
      recomputeAndRender(false);
    });

    enrichToolbarBtn.addEventListener('click', runEnrichment);
    downloadCardToolbarBtn.addEventListener('click', function () {
      handleSharedAction('download-png');
    });

    // Global Keyboard Controls for Story Mode
    document.addEventListener('keydown', function (e) {
      if (wrappedApp.hidden || state.viewMode !== 'story') return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        storyCtrl.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        storyCtrl.prev();
      } else if (e.key === ' ') {
        e.preventDefault();
        storyCtrl.togglePause();
      } else if (e.key === 'Escape') {
        setViewMode('dashboard');
      }
    });
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
