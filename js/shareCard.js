(function (root) {
  'use strict';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function truncateText(ctx, text, maxWidth) {
    var str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    while (str.length > 1 && ctx.measureText(str + '…').width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str + '…';
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').split(/\s+/);
    var lines = [];
    var current = '';
    for (var i = 0; i < words.length; i++) {
      var test = current ? (current + ' ' + words[i]) : words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) break;
      }
    }
    if (current) lines.push(truncateText(ctx, current, maxWidth));
    return lines.slice(0, maxLines);
  }

  function renderShareCardCanvas(stats, Analytics) {
    var W = 1080;
    var H = 1920;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    var palette = (stats.persona && stats.persona.palette) || ['#8B5CF6', '#EC4899', '#06B6D4'];
    var fmt = Analytics.formatDuration;

    // 1. Deep theater obsidian background
    var bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#13131d');
    bgGrad.addColorStop(0.52, '#09090d');
    bgGrad.addColorStop(1, '#12101a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Restrained ambient cinema glows
    function drawGlow(cx, cy, r, color, alpha) {
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color + alpha);
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawGlow(180, 220, 520, '#6c5ce7', '38');
    drawGlow(920, 420, 480, '#f5c451', '2c');
    drawGlow(240, 1520, 500, '#2dd4bf', '24');

    // Architectural grid lines (subtle)
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    for (var gx = 96; gx < W; gx += 96) {
      ctx.beginPath(); ctx.moveTo(gx, 48); ctx.lineTo(gx, H - 48); ctx.stroke();
    }
    for (var gy = 96; gy < H; gy += 96) {
      ctx.beginPath(); ctx.moveTo(48, gy); ctx.lineTo(W - 48, gy); ctx.stroke();
    }

    // Outer editorial border frame
    roundRect(ctx, 48, 48, W - 96, H - 96, 40);
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Top Header
    var padX = 96;
    ctx.fillStyle = '#f5c451';
    roundRect(ctx, padX, 108, 22, 22, 6);
    ctx.fill();

    ctx.fillStyle = '#f6f6f9';
    ctx.font = '700 30px "JetBrains Mono", "Inter", -apple-system, sans-serif';
    ctx.fillText('STREMIO WRAPPED', padX + 38, 129);

    // Period pill on right
    var periodText = String(stats.periodLabel || 'ALL TIME').toUpperCase();
    ctx.font = '700 26px "JetBrains Mono", -apple-system, sans-serif';
    var pillW = Math.max(150, ctx.measureText(periodText).width + 52);
    roundRect(ctx, W - padX - pillW, 92, pillW, 54, 14);
    ctx.fillStyle = '#f5c451';
    ctx.fill();
    ctx.fillStyle = '#0b0a0e';
    ctx.textAlign = 'center';
    ctx.fillText(periodText, W - padX - pillW / 2, 128);
    ctx.textAlign = 'left';

    // 4. Persona Aura + Title
    var auraY = 270;
    var auraGrad = ctx.createLinearGradient(padX, auraY - 70, padX + 140, auraY + 70);
    auraGrad.addColorStop(0, palette[0]);
    auraGrad.addColorStop(0.5, palette[1]);
    auraGrad.addColorStop(1, palette[2]);
    ctx.save();
    ctx.shadowColor = palette[0];
    ctx.shadowBlur = 40;
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(padX + 66, auraY, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#a1a1b5';
    ctx.font = '600 23px "JetBrains Mono", -apple-system, sans-serif';
    ctx.fillText((stats.user.displayName || 'STREMIO STREAMER').toUpperCase(), padX + 160, auraY - 24);

    ctx.fillStyle = '#f6f6f9';
    ctx.font = '800 54px "Bricolage Grotesque", "Inter", -apple-system, sans-serif';
    var personaLines = wrapLines(ctx, stats.persona.title, W - padX * 2 - 160, 2);
    for (var pl = 0; pl < personaLines.length; pl++) {
      ctx.fillText(personaLines[pl], padX + 160, auraY + 34 + pl * 60);
    }

    // Tagline
    var tagY = auraY + 124;
    ctx.fillStyle = '#b4b4c6';
    ctx.font = '500 27px "Inter", -apple-system, sans-serif';
    var tagLines = wrapLines(ctx, stats.persona.tagline, W - padX * 2, 2);
    for (var tl = 0; tl < tagLines.length; tl++) {
      ctx.fillText(tagLines[tl], padX, tagY + tl * 38);
    }

    // 5. 2x2 Bento KPI Grid
    var gridY = tagY + 110;
    var gap = 24;
    var boxW = (W - padX * 2 - gap) / 2;
    var boxH = 190;

    var kpis = [
      { label: 'TOTAL WATCH TIME', val: stats.totalDurationFormatted, sub: stats.totalMinutes.toLocaleString() + ' minutes', accent: '#f5c451' },
      { label: 'TITLES STREAMED', val: String(stats.watchedCount), sub: stats.moviesCount + ' movies · ' + stats.seriesCount + ' series', accent: '#38bdf8' },
      { label: stats.totalEpisodesWatched > 0 ? 'EPISODES WATCHED' : 'COMPLETION RATE', val: stats.totalEpisodesWatched > 0 ? String(stats.totalEpisodesWatched) : (Math.round(stats.completionRate) + '%'), sub: stats.totalEpisodesWatched > 0 ? (Math.round(stats.completionRate) + '% completion rate') : (stats.completedCount + ' finished'), accent: '#f25f5c' },
      { label: 'CHRONOTYPE', val: stats.chronotype.label.replace(/^The /, ''), sub: stats.peakMonth ? ('Peak month: ' + stats.peakMonth.name) : stats.chronotype.range, accent: '#2dd4bf' }
    ];

    for (var k = 0; k < kpis.length; k++) {
      var col = k % 2;
      var row = Math.floor(k / 2);
      var bx = padX + col * (boxW + gap);
      var by = gridY + row * (boxH + gap);

      roundRect(ctx, bx, by, boxW, boxH, 24);
      ctx.fillStyle = '#14141d';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.11)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#8b8b9e';
      ctx.font = '600 20px "JetBrains Mono", -apple-system, sans-serif';
      ctx.fillText(kpis[k].label, bx + 28, by + 48);

      ctx.fillStyle = kpis[k].accent;
      ctx.font = '800 50px "Bricolage Grotesque", "Inter", -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, kpis[k].val, boxW - 56), bx + 28, by + 118);

      ctx.fillStyle = '#b4b4c6';
      ctx.font = '500 22px "Inter", -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, kpis[k].sub, boxW - 56), bx + 28, by + 158);
    }

    // 6. Top Titles Leaderboard Panel
    var listY = gridY + (boxH + gap) * 2 + 26;
    var listH = 610;
    roundRect(ctx, padX, listY, W - padX * 2, listH, 28);
    ctx.fillStyle = '#14141d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.11)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f5c451';
    ctx.font = '700 22px "JetBrains Mono", -apple-system, sans-serif';
    ctx.fillText('TOP STREAMED TITLES', padX + 36, listY + 56);

    var topList = stats.topTitles.slice(0, 5);
    var maxMs = Math.max(1, topList.length ? topList[0].watchMs : 1);

    for (var i = 0; i < topList.length; i++) {
      var item = topList[i];
      var ry = listY + 105 + i * 96;

      roundRect(ctx, padX + 36, ry - 8, 52, 52, 12);
      ctx.fillStyle = i === 0 ? '#f5c451' : 'rgba(255,255,255,0.09)';
      ctx.fill();
      ctx.fillStyle = i === 0 ? '#0b0a0e' : '#f6f6f9';
      ctx.font = '700 26px "JetBrains Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('0' + (i + 1), padX + 62, ry + 28);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#f6f6f9';
      ctx.font = '700 30px "Inter", -apple-system, sans-serif';
      ctx.fillText(truncateText(ctx, item.name, 540), padX + 108, ry + 18);

      var durText = fmt(item.watchMs);
      ctx.fillStyle = i === 0 ? '#f5c451' : '#b4b4c6';
      ctx.font = '600 26px "JetBrains Mono", -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(durText, W - padX - 36, ry + 18);
      ctx.textAlign = 'left';

      var barX = padX + 108;
      var barW = W - padX * 2 - 144;
      var barY = ry + 34;
      roundRect(ctx, barX, barY, barW, 9, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fill();

      var fillW = Math.max(24, Math.round((item.watchMs / maxMs) * barW));
      roundRect(ctx, barX, barY, fillW, 9, 5);
      var barGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
      barGrad.addColorStop(0, '#f5c451');
      barGrad.addColorStop(1, '#f25f5c');
      ctx.fillStyle = barGrad;
      ctx.fill();
    }

    // 7. Bottom Traits & Footer
    var traitsY = listY + listH + 54;
    var pillX = padX;
    var bottomPills = [];
    if (stats.topGenres.length) {
      bottomPills = stats.topGenres.slice(0, 3).map(function (g) { return '#' + g.name; });
    } else if (stats.persona.traits) {
      bottomPills = stats.persona.traits.slice(0, 3);
    }

    ctx.font = '700 24px "Space Grotesk", -apple-system, sans-serif';
    for (var p = 0; p < bottomPills.length; p++) {
      var label = bottomPills[p];
      var tw = ctx.measureText(label).width + 44;
      if (pillX + tw > W - padX) break;
      roundRect(ctx, pillX, traitsY, tw, 52, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, pillX + 22, traitsY + 34);
      pillX += tw + 16;
    }

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 22px "Space Grotesk", -apple-system, sans-serif';
    ctx.fillText('STREMIO WRAPPED  ·  GENERATED LOCALLY IN BROWSER', padX, H - 96);

    return canvas;
  }

  function downloadShareCardPng(stats, Analytics) {
    var canvas = renderShareCardCanvas(stats, Analytics);
    var periodSlug = String(stats.periodLabel || 'all-time').toLowerCase().replace(/\s+/g, '-');
    var filename = 'stremio-wrapped-' + periodSlug + '.png';

    var link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return filename;
  }

  function buildTextSummary(stats, Analytics) {
    var fmt = Analytics.formatDuration;
    var lines = [
      '🎬 My Stremio Wrapped (' + stats.periodLabel + ')',
      '✨ Archetype: ' + stats.persona.title,
      '⏱ Watch Time: ' + stats.totalDurationFormatted + ' (' + stats.totalMinutes.toLocaleString() + ' mins)',
      '🍿 Streamed: ' + stats.watchedCount + ' titles (' + stats.moviesCount + ' movies, ' + stats.seriesCount + ' series' +
        (stats.totalEpisodesWatched > 0 ? ', ' + stats.totalEpisodesWatched + ' eps' : '') + ')'
    ];
    if (stats.peakMonth) {
      lines.push('📅 Peak Month: ' + stats.peakMonth.name + ' · ' + stats.chronotype.emoji + ' ' + stats.chronotype.label);
    }
    if (stats.topTitles.length > 0) {
      lines.push('');
      lines.push('🏆 Top Streamed:');
      stats.topTitles.slice(0, 5).forEach(function (it, idx) {
        lines.push((idx + 1) + '. ' + it.name + ' — ' + fmt(it.watchMs));
      });
    }
    if (stats.topGenres.length > 0) {
      lines.push('');
      lines.push('🎭 Top Genres: ' + stats.topGenres.slice(0, 4).map(function (g) { return g.name; }).join(', '));
    }
    return lines.join('\n');
  }

  var api = {
    renderShareCardCanvas: renderShareCardCanvas,
    downloadShareCardPng: downloadShareCardPng,
    buildTextSummary: buildTextSummary
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.ShareCard = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
