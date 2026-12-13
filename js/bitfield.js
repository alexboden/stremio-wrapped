(function (root) {
  'use strict';

  function base64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    var binary = atob(b64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('base64');
    }
    var binary = '';
    for (var i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  async function inflateZlib(bytes) {
    if (typeof DecompressionStream !== 'undefined') {
      var ds = new DecompressionStream('deflate');
      var writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      var buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    }
    if (typeof require === 'function') {
      var zlib = require('zlib');
      return new Uint8Array(zlib.inflateSync(Buffer.from(bytes)));
    }
    throw new Error('No zlib decompression support available in this environment');
  }

  async function deflateZlib(bytes) {
    if (typeof CompressionStream !== 'undefined') {
      var cs = new CompressionStream('deflate');
      var writer = cs.writable.getWriter();
      writer.write(bytes);
      writer.close();
      var buf = await new Response(cs.readable).arrayBuffer();
      return new Uint8Array(buf);
    }
    if (typeof require === 'function') {
      var zlib = require('zlib');
      return new Uint8Array(zlib.deflateSync(Buffer.from(bytes)));
    }
    throw new Error('No zlib compression support available in this environment');
  }

  function countBits(bytes, maxBits) {
    var totalBits = Math.min(maxBits, bytes.length * 8);
    var count = 0;
    for (var i = 0; i < totalBits; i++) {
      if ((bytes[i >> 3] & (1 << (i & 7))) !== 0) {
        count++;
      }
    }
    return count;
  }

  /**
   * Decodes Stremio's `state.watched` string:
   * Format: `<anchorVideoId>:<length>:<base64ZlibBitfield>`
   * Example: `tt37543147:1:1:1:eJxjBAAAAgAC`
   */
  async function decodeWatchedBitfield(watchedStr) {
    if (!watchedStr || typeof watchedStr !== 'string') {
      return null;
    }
    var trimmed = watchedStr.trim();
    if (!trimmed) return null;

    var lastColon = trimmed.lastIndexOf(':');
    if (lastColon <= 0) return null;
    var b64 = trimmed.slice(lastColon + 1);

    var rest = trimmed.slice(0, lastColon);
    var secondLastColon = rest.lastIndexOf(':');
    if (secondLastColon <= 0) return null;

    var lengthStr = rest.slice(secondLastColon + 1);
    var anchorVideoId = rest.slice(0, secondLastColon);
    var length = parseInt(lengthStr, 10);

    if (!Number.isFinite(length) || length <= 0 || !b64) {
      return null;
    }

    try {
      var compressed = base64ToBytes(b64);
      var raw = await inflateZlib(compressed);
      var watchedCount = countBits(raw, length);
      return {
        anchorVideoId: anchorVideoId,
        totalSlots: length,
        watchedCount: watchedCount
      };
    } catch (_err) {
      return null;
    }
  }

  /**
   * Encodes a count of watched episodes out of totalSlots into Stremio's bitfield format.
   */
  async function encodeWatchedBitfield(anchorVideoId, totalSlots, watchedIndices) {
    var byteLen = Math.ceil(totalSlots / 8);
    var bytes = new Uint8Array(byteLen);
    for (var i = 0; i < watchedIndices.length; i++) {
      var idx = watchedIndices[i];
      if (idx >= 0 && idx < totalSlots) {
        bytes[idx >> 3] |= (1 << (idx & 7));
      }
    }
    var compressed = await deflateZlib(bytes);
    return anchorVideoId + ':' + totalSlots + ':' + bytesToBase64(compressed);
  }

  var api = {
    decodeWatchedBitfield: decodeWatchedBitfield,
    encodeWatchedBitfield: encodeWatchedBitfield,
    countBits: countBits
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.StremioWrapped = root.StremioWrapped || {};
    root.StremioWrapped.Bitfield = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
