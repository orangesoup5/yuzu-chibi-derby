      // ============================================================
      // 04b_asset_store.js — Author Asset Store (IndexedDB + In-Memory Fallback + JSON Pack I/O)
      // Removed automatically during M4 packing into WebP Atlas & <=15 MP3 AudioSprites
      // ============================================================

      const ASSET_DB_NAME = "yuzu_chibi_derby_assets_v1";
      const ASSET_STORE_NAME = "pack_kv";
      const ASSET_DOC_KEY = "author_pack_v1";

      const AssetStore = (() => {
        const memFallback = new Map();
        let dbPromise = null;
        let state = createEmptyPack();

        function createEmptyPack() {
          return {
            schema: "yuzu-derby-pack-v1",
            updatedAt: new Date().toISOString(),
            bgm: null, // { id, label, mime, dataUrl }
            customCharacters: [], // extra slots added by author
            chars: {}, // charId -> { chibi, slimeDiff, portrait, exprNormal, exprPanic, exprGoofy, exprSpeechless, bondTitles, touchLines, voices: { tap:[], hazard:[], tick:[], win:[], touch:[] } }
          };
        }

        function ensureCharEntry(charId) {
          const id = String(charId);
          if (!state.chars[id]) {
            state.chars[id] = {
              chibi: null,
              slimeDiff: null,
              portrait: null,
              exprNormal: null,
              exprPanic: null,
              exprGoofy: null,
              exprSpeechless: null,
              bondTitles: null,
              touchLines: null,
              voices: { tap: [], hazard: [], tick: [], win: [], touch: [] },
            };
          }
          for (const k of EXPR_SLOT_KEYS) {
            if (state.chars[id][k] === undefined) state.chars[id][k] = null;
          }
          if (!state.chars[id].voices) {
            state.chars[id].voices = { tap: [], hazard: [], tick: [], win: [], touch: [] };
          }
          for (const ch of VOICE_CHANNELS) {
            if (!Array.isArray(state.chars[id].voices[ch])) state.chars[id].voices[ch] = [];
          }
          return state.chars[id];
        }

        function openDb() {
          if (dbPromise) return dbPromise;
          if (typeof indexedDB === "undefined") {
            dbPromise = Promise.resolve(null);
            return dbPromise;
          }
          dbPromise = new Promise((resolve) => {
            try {
              const req = indexedDB.open(ASSET_DB_NAME, 1);
              req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(ASSET_STORE_NAME)) {
                  db.createObjectStore(ASSET_STORE_NAME);
                }
              };
              req.onsuccess = () => resolve(req.result);
              req.onerror = () => resolve(null);
            } catch (_) {
              resolve(null);
            }
          });
          return dbPromise;
        }

        async function readRaw() {
          const db = await openDb();
          if (!db) return memFallback.get(ASSET_DOC_KEY) || null;
          return new Promise((resolve) => {
            try {
              const tx = db.transaction(ASSET_STORE_NAME, "readonly");
              const req = tx.objectStore(ASSET_STORE_NAME).get(ASSET_DOC_KEY);
              req.onsuccess = () => resolve(req.result || null);
              req.onerror = () => resolve(null);
            } catch (_) {
              resolve(null);
            }
          });
        }

        async function writeRaw(doc) {
          state.updatedAt = new Date().toISOString();
          const db = await openDb();
          if (!db) {
            memFallback.set(ASSET_DOC_KEY, doc);
            return true;
          }
          return new Promise((resolve) => {
            try {
              const tx = db.transaction(ASSET_STORE_NAME, "readwrite");
              tx.objectStore(ASSET_STORE_NAME).put(doc, ASSET_DOC_KEY);
              tx.oncomplete = () => resolve(true);
              tx.onerror = () => resolve(false);
            } catch (_) {
              resolve(false);
            }
          });
        }

        function resolveAssetSrc(meta) {
          if (!meta) return null;
          if (meta.dataUrl) return meta.dataUrl;
          if (meta.url) return String(meta.url).split("/").map(encodeURIComponent).join("/");
          return null;
        }

        function createImgFromDataUrl(dataUrl) {
          if (!dataUrl || typeof Image === "undefined") return null;
          const img = new Image();
          img.src = dataUrl;
          return img;
        }

        function hydrateAllIntoRoster() {
          // 1. Restore custom characters registered by author
          if (Array.isArray(state.customCharacters)) {
            for (const spec of state.customCharacters) {
              if (spec && spec.id && spec.name && !ROSTER.some((c) => c.id === spec.id)) {
                registerCharacterSlot(spec);
              }
            }
          }
          // 2. Apply images, bond titles, touch lines, and voice clips to ROSTER slots
          for (const char of ROSTER) {
            const entry = state.chars[char.id];
            if (!entry) {
              char.chibiSprite = null;
              char.slimeDiffSprite = null;
              char.portraitSprite = null;
              char.chibiDataUrl = null;
              char.slimeDiffDataUrl = null;
              char.portraitDataUrl = null;
              char.exprSprites = { normal: null, panic: null, goofy: null, speechless: null };
              char.exprDataUrls = { normal: null, panic: null, goofy: null, speechless: null };
              continue;
            }
            char.chibiDataUrl = resolveAssetSrc(entry.chibi);
            char.slimeDiffDataUrl = resolveAssetSrc(entry.slimeDiff);
            char.portraitDataUrl = resolveAssetSrc(entry.portrait);
            char.chibiSprite = char.chibiDataUrl ? createImgFromDataUrl(char.chibiDataUrl) : null;
            char.slimeDiffSprite = char.slimeDiffDataUrl ? createImgFromDataUrl(char.slimeDiffDataUrl) : null;
            char.portraitSprite = char.portraitDataUrl ? createImgFromDataUrl(char.portraitDataUrl) : null;
            if (!char.exprSprites) char.exprSprites = { normal: null, panic: null, goofy: null, speechless: null };
            if (!char.exprDataUrls) char.exprDataUrls = { normal: null, panic: null, goofy: null, speechless: null };
            for (const m of EXPR_SLOT_META) {
              const src = resolveAssetSrc(entry[m.key]);
              char.exprDataUrls[m.exprKey] = src;
              char.exprSprites[m.exprKey] = src ? createImgFromDataUrl(src) : null;
            }
            if (Array.isArray(entry.bondTitles) && entry.bondTitles.length >= 4) {
              char.bondTitles = entry.bondTitles.slice(0, 4);
            }
            if (Array.isArray(entry.touchLines) && entry.touchLines.length > 0) {
              char.touchLines = entry.touchLines.slice();
            }
            for (const ch of VOICE_CHANNELS) {
              char.voices[ch] = entry.voices && Array.isArray(entry.voices[ch]) ? entry.voices[ch].slice() : [];
            }
          }
          // 3. Apply BGM
          AudioBus.setCustomBgm(state.bgm || null);
        }

        function mergeDefaultsNonDestructive(defaults) {
          if (!defaults || typeof defaults !== "object" || !defaults.chars) return;
          if (!state.bgm && defaults.bgm) state.bgm = defaults.bgm;
          if (Array.isArray(defaults.customCharacters)) {
            for (const spec of defaults.customCharacters) {
              if (spec && spec.id && !state.customCharacters.some((x) => x.id === spec.id)) {
                state.customCharacters.push(spec);
              }
            }
          }
          for (const cid of Object.keys(defaults.chars)) {
            const src = defaults.chars[cid];
            if (!src || typeof src !== "object") continue;
            const dst = ensureCharEntry(cid);
            for (const k of ALL_IMAGE_SLOT_KEYS) {
              if (!dst[k] && src[k]) dst[k] = src[k];
            }
            if (!dst.bondTitles && Array.isArray(src.bondTitles) && src.bondTitles.length >= 4) {
              dst.bondTitles = src.bondTitles.slice(0, 4);
            }
            if (!dst.touchLines && Array.isArray(src.touchLines) && src.touchLines.length > 0) {
              dst.touchLines = src.touchLines.slice();
            }
            if (src.voices && typeof src.voices === "object") {
              for (const ch of VOICE_CHANNELS) {
                if ((!dst.voices[ch] || dst.voices[ch].length === 0) && Array.isArray(src.voices[ch]) && src.voices[ch].length > 0) {
                  dst.voices[ch] = src.voices[ch].slice();
                }
              }
            }
          }
        }

        async function load() {
          const saved = await readRaw();
          if (saved && typeof saved === "object" && saved.chars) {
            state = saved;
          } else {
            state = createEmptyPack();
          }
          const isFileProto = typeof location !== "undefined" && location.protocol === "file:";
          if (typeof fetch === "function" && !isFileProto) {
            try {
              const resp = await fetch("./assets/default_pack.json");
              if (resp.ok) {
                const defaults = await resp.json();
                mergeDefaultsNonDestructive(defaults);
              }
            } catch (_) {}
          }
          hydrateAllIntoRoster();
          return state;
        }

        async function setCharImage(charId, slotName, meta) {
          if (!ALL_IMAGE_SLOT_KEYS.includes(slotName)) return false;
          const entry = ensureCharEntry(charId);
          entry[slotName] = meta || null;
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function addCharVoice(charId, channel, clipMeta) {
          if (!VOICE_CHANNELS.includes(channel)) return false;
          const entry = ensureCharEntry(charId);
          entry.voices[channel].push(clipMeta);
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function removeCharVoice(charId, channel, clipId) {
          const entry = ensureCharEntry(charId);
          entry.voices[channel] = entry.voices[channel].filter((x) => x.id !== clipId);
          AudioBus.clearDecodedCache(clipId);
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function updateVoiceLabel(charId, channel, clipId, label) {
          const entry = ensureCharEntry(charId);
          const item = entry.voices[channel].find((x) => x.id === clipId);
          if (item) {
            item.label = String(label || "").trim() || item.fileName || "未命名台词";
            item.transcript = item.label;
          }
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function updateCharMeta(charId, { bondTitles, touchLines }) {
          const entry = ensureCharEntry(charId);
          if (Array.isArray(bondTitles) && bondTitles.length >= 4) {
            entry.bondTitles = bondTitles.slice(0, 4).map((x, i) => String(x || "").trim() || DEFAULT_BOND_TITLES[i]);
          }
          if (Array.isArray(touchLines)) {
            const clean = touchLines.map((x) => String(x || "").trim()).filter(Boolean);
            entry.touchLines = clean.length > 0 ? clean : null;
          }
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function addCustomCharacter(spec) {
          const cleanId = String(spec.id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
          const name = String(spec.name || "").trim();
          if (!cleanId || !name) throw new Error("角色 ID（英文/数字）与名字为必填项");
          if (ROSTER.some((c) => c.id === cleanId)) throw new Error(`角色 ID 已存在：${cleanId}`);
          const slotSpec = {
            id: cleanId,
            name,
            shortName: String(spec.shortName || name.slice(0, 3)).trim(),
            workId: spec.workId || "extra",
            color: spec.color || "#ec4899",
            hairColor: spec.color || "#ec4899",
            emblem: String(spec.emblem || "✦").slice(0, 2),
          };
          registerCharacterSlot(slotSpec);
          state.customCharacters.push(slotSpec);
          ensureCharEntry(cleanId);
          return writeRaw(state);
        }

        async function setBgm(bgmMeta) {
          state.bgm = bgmMeta || null;
          AudioBus.clearDecodedCache("bgm_");
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        async function clearAll() {
          state = createEmptyPack();
          AudioBus.clearDecodedCache();
          hydrateAllIntoRoster();
          return writeRaw(state);
        }

        const UNSAFE_JSON_STR_RE = new RegExp('["\\\\\\u0000-\\u001f\\uD800-\\uDFFF]');

        function appendJsonValue(parts, val) {
          if (val === null || val === undefined) {
            parts.push("null");
            return;
          }
          const t = typeof val;
          if (t === "string") {
            if (val.length > 4096 && val.startsWith("data:") && !UNSAFE_JSON_STR_RE.test(val)) {
              parts.push('"', val, '"');
            } else {
              parts.push(JSON.stringify(val));
            }
            return;
          }
          if (t === "number") {
            parts.push(Number.isFinite(val) ? String(val) : "null");
            return;
          }
          if (t === "boolean") {
            parts.push(val ? "true" : "false");
            return;
          }
          if (Array.isArray(val)) {
            parts.push("[");
            for (let i = 0; i < val.length; i++) {
              if (i > 0) parts.push(",");
              const item = val[i];
              if (item === undefined || typeof item === "function" || typeof item === "symbol") {
                parts.push("null");
              } else {
                appendJsonValue(parts, item);
              }
            }
            parts.push("]");
            return;
          }
          if (t === "object") {
            if (typeof val.toJSON === "function") {
              appendJsonValue(parts, val.toJSON());
              return;
            }
            parts.push("{");
            const keys = Object.keys(val);
            let wrote = false;
            for (let i = 0; i < keys.length; i++) {
              const k = keys[i];
              const v = val[k];
              if (v === undefined || typeof v === "function" || typeof v === "symbol") continue;
              if (wrote) parts.push(",");
              wrote = true;
              parts.push(JSON.stringify(k), ":");
              appendJsonValue(parts, v);
            }
            parts.push("}");
            return;
          }
          parts.push("null");
        }

        function cloneMetaShallow(meta, includeData) {
          if (!meta || typeof meta !== "object") return null;
          if (includeData) return { ...meta };
          const copy = { ...meta };
          delete copy.dataUrl;
          copy.hasData = !!(meta.dataUrl || meta.url);
          return copy;
        }

        function buildPackObject(includeData = true) {
          const outChars = {};
          for (const cid of Object.keys(state.chars || {})) {
            const src = state.chars[cid];
            if (!src || typeof src !== "object") continue;
            const dst = {};
            for (const k of ALL_IMAGE_SLOT_KEYS) {
              dst[k] = src[k] ? cloneMetaShallow(src[k], includeData) : null;
            }
            dst.bondTitles = Array.isArray(src.bondTitles) ? src.bondTitles.slice() : null;
            dst.touchLines = Array.isArray(src.touchLines) ? src.touchLines.slice() : null;
            if (Array.isArray(src.altSprites)) {
              dst.altSprites = src.altSprites.map((x) => cloneMetaShallow(x, includeData));
            }
            dst.voices = {};
            for (const ch of VOICE_CHANNELS) {
              const list = src.voices && Array.isArray(src.voices[ch]) ? src.voices[ch] : [];
              dst.voices[ch] = list.map((v) => cloneMetaShallow(v, includeData));
            }
            outChars[cid] = dst;
          }
          return {
            schema: includeData ? "yuzu-derby-pack-v1" : "yuzu-derby-manifest-v1",
            updatedAt: state.updatedAt || new Date().toISOString(),
            exportedAt: new Date().toISOString(),
            bgm: state.bgm ? cloneMetaShallow(state.bgm, includeData) : null,
            customCharacters: Array.isArray(state.customCharacters)
              ? state.customCharacters.map((c) => ({ ...c }))
              : [],
            chars: outChars,
          };
        }

        function objectToJsonBlob(obj, mimeType = "application/octet-stream") {
          const parts = [];
          appendJsonValue(parts, obj);
          return new Blob(parts, { type: mimeType });
        }

        function estimateMetaBytes(meta) {
          return meta ? ((meta.dataUrl ? meta.dataUrl.length : 0) + 320) : 4;
        }

        function getCharShortLabel(cid) {
          const c = typeof getCharacterById === "function" ? getCharacterById(cid) : null;
          return (c && (c.shortName || c.name)) || cid;
        }

        function planExportParts(maxPartBytes = 10 * 1024 * 1024) {
          const limit = Math.max(64 * 1024, Number(maxPartBytes) || 10 * 1024 * 1024);
          const items = [];

          if (Array.isArray(state.customCharacters) && state.customCharacters.length > 0) {
            items.push({ kind: "customCharacters", approxBytes: 1024 + state.customCharacters.length * 256, charId: null });
          }
          if (state.bgm) {
            items.push({ kind: "bgm", approxBytes: estimateMetaBytes(state.bgm), charId: null });
          }

          for (const cid of Object.keys(state.chars || {})) {
            const e = state.chars[cid];
            if (!e || typeof e !== "object") continue;
            const hasTitles = Array.isArray(e.bondTitles) && e.bondTitles.length >= 4;
            const hasLines = Array.isArray(e.touchLines) && e.touchLines.length > 0;
            if (hasTitles || hasLines) {
              items.push({
                kind: "meta",
                charId: cid,
                approxBytes: 256 + (hasTitles ? 256 : 0) + (hasLines ? e.touchLines.join("").length * 2 + 128 : 0),
              });
            }
            for (const k of ALL_IMAGE_SLOT_KEYS) {
              if (e[k]) {
                items.push({ kind: "image", charId: cid, slot: k, approxBytes: estimateMetaBytes(e[k]) });
              }
            }
            if (e.voices && typeof e.voices === "object") {
              for (const ch of VOICE_CHANNELS) {
                const list = Array.isArray(e.voices[ch]) ? e.voices[ch] : [];
                for (let i = 0; i < list.length; i++) {
                  const v = list[i];
                  if (v) {
                    items.push({ kind: "voice", charId: cid, channel: ch, clipId: v.id, approxBytes: estimateMetaBytes(v) });
                  }
                }
              }
            }
          }

          const buckets = [];
          let cur = null;
          for (const it of items) {
            if (!cur || (cur.items.length > 0 && cur.approxBytes + it.approxBytes > limit)) {
              cur = { items: [], approxBytes: 0, charIdSet: new Set(), hasBgm: false, hasCustom: false };
              buckets.push(cur);
            }
            cur.items.push(it);
            cur.approxBytes += it.approxBytes;
            if (it.charId) cur.charIdSet.add(it.charId);
            if (it.kind === "bgm") cur.hasBgm = true;
            if (it.kind === "customCharacters") cur.hasCustom = true;
          }

          if (buckets.length === 0) {
            buckets.push({ items: [], approxBytes: 256, charIdSet: new Set(), hasBgm: false, hasCustom: false });
          }

          const total = buckets.length;
          return buckets.map((b, idx) => {
            const index = idx + 1;
            const charIds = Array.from(b.charIdSet);
            const names = charIds.slice(0, 4).map(getCharShortLabel);
            if (charIds.length > 4) names.push(`等${charIds.length}人`);
            const labelParts = [];
            if (b.hasBgm) labelParts.push("BGM");
            if (names.length > 0) labelParts.push(names.join("/"));
            else if (b.hasCustom) labelParts.push("扩展角色");
            else if (!b.hasBgm) labelParts.push("空包");
            return {
              index,
              total,
              approxBytes: b.approxBytes,
              fileName: `yuzu-derby-pack-part${index}of${total}.json`,
              charIds,
              label: labelParts.join(" · "),
              spec: { items: b.items },
            };
          });
        }

        function exportPartBlob(partPlan, mimeType = "application/octet-stream") {
          const out = {
            schema: "yuzu-derby-pack-part-v1",
            partIndex: partPlan && partPlan.index ? partPlan.index : 1,
            partTotal: partPlan && partPlan.total ? partPlan.total : 1,
            updatedAt: state.updatedAt || new Date().toISOString(),
            exportedAt: new Date().toISOString(),
            customCharacters: [],
            bgm: null,
            chars: {},
          };
          const items = (partPlan && partPlan.spec && Array.isArray(partPlan.spec.items)) ? partPlan.spec.items : [];
          for (const it of items) {
            if (it.kind === "customCharacters") {
              out.customCharacters = Array.isArray(state.customCharacters)
                ? state.customCharacters.map((c) => ({ ...c }))
                : [];
            } else if (it.kind === "bgm") {
              out.bgm = state.bgm ? cloneMetaShallow(state.bgm, true) : null;
            } else if (it.charId && state.chars[it.charId]) {
              const src = state.chars[it.charId];
              if (!out.chars[it.charId]) out.chars[it.charId] = {};
              const dst = out.chars[it.charId];
              if (it.kind === "meta") {
                if (Array.isArray(src.bondTitles) && src.bondTitles.length >= 4) dst.bondTitles = src.bondTitles.slice();
                if (Array.isArray(src.touchLines) && src.touchLines.length > 0) dst.touchLines = src.touchLines.slice();
              } else if (it.kind === "image" && src[it.slot]) {
                dst[it.slot] = cloneMetaShallow(src[it.slot], true);
              } else if (it.kind === "voice") {
                const list = src.voices && Array.isArray(src.voices[it.channel]) ? src.voices[it.channel] : [];
                const clip = list.find((v) => v && v.id === it.clipId);
                if (clip) {
                  if (!dst.voices) dst.voices = {};
                  if (!Array.isArray(dst.voices[it.channel])) dst.voices[it.channel] = [];
                  dst.voices[it.channel].push(cloneMetaShallow(clip, true));
                }
              }
            }
          }
          return objectToJsonBlob(out, mimeType);
        }

        function exportPack(includeData = true) {
          return buildPackObject(includeData);
        }

        function exportPackBlob(includeData = true, mimeType = "application/octet-stream") {
          return objectToJsonBlob(buildPackObject(includeData), mimeType);
        }

        async function importPack(parsed) {
          if (!parsed || typeof parsed !== "object" || !parsed.chars || typeof parsed.chars !== "object") {
            throw new Error("无效的配装包 JSON（缺少 chars 字段）");
          }
          if (parsed.schema === "yuzu-derby-manifest-v1") {
            // Merge metadata-only manifest without wiping existing imported binary blobs
            for (const spec of parsed.customCharacters || []) {
              if (spec && spec.id && spec.name && !state.customCharacters.some((x) => x.id === spec.id)) {
                state.customCharacters.push(spec);
              }
            }
            for (const cid of Object.keys(parsed.chars)) {
              const src = parsed.chars[cid];
              if (!src || typeof src !== "object") continue;
              const dst = ensureCharEntry(cid);
              if (Array.isArray(src.bondTitles) && src.bondTitles.length >= 4) dst.bondTitles = src.bondTitles.slice(0, 4);
              if (Array.isArray(src.touchLines) && src.touchLines.length > 0) dst.touchLines = src.touchLines.slice();
            }
          } else if (parsed.schema === "yuzu-derby-pack-part-v1") {
            // Non-destructive slot-level merge for mobile split-volume imports
            for (const spec of parsed.customCharacters || []) {
              if (spec && spec.id && spec.name && !state.customCharacters.some((x) => x.id === spec.id)) {
                state.customCharacters.push(spec);
              }
            }
            if (parsed.bgm) {
              state.bgm = parsed.bgm;
            }
            for (const cid of Object.keys(parsed.chars)) {
              const src = parsed.chars[cid];
              if (!src || typeof src !== "object") continue;
              const dst = ensureCharEntry(cid);
              for (const k of ALL_IMAGE_SLOT_KEYS) {
                if (src[k]) dst[k] = src[k];
              }
              if (Array.isArray(src.bondTitles) && src.bondTitles.length >= 4) dst.bondTitles = src.bondTitles.slice(0, 4);
              if (Array.isArray(src.touchLines) && src.touchLines.length > 0) dst.touchLines = src.touchLines.slice();
              if (src.voices && typeof src.voices === "object") {
                for (const ch of VOICE_CHANNELS) {
                  const incoming = Array.isArray(src.voices[ch]) ? src.voices[ch] : [];
                  for (const clip of incoming) {
                    if (!clip) continue;
                    const existingIdx = clip.id ? dst.voices[ch].findIndex((x) => x && x.id === clip.id) : -1;
                    if (existingIdx >= 0) dst.voices[ch][existingIdx] = clip;
                    else dst.voices[ch].push(clip);
                  }
                }
              }
            }
          } else {
            state = {
              schema: "yuzu-derby-pack-v1",
              updatedAt: new Date().toISOString(),
              bgm: parsed.bgm || null,
              customCharacters: Array.isArray(parsed.customCharacters) ? parsed.customCharacters : [],
              chars: parsed.chars,
            };
          }
          AudioBus.clearDecodedCache();
          hydrateAllIntoRoster();
          const ok = await writeRaw(state);
          if (!ok) {
            throw new Error("写入浏览器本地存储失败，可能存储空间不足");
          }
          return getStats();
        }

        function getStats() {
          let baseImageCount = 0;
          let exprImageCount = 0;
          let oversizedImages = 0;
          let voiceCount = 0;
          let totalBytes = 0;
          const baseImageSlots = ROSTER.length * 3;
          const exprImageSlots = ROSTER.length * EXPR_SLOT_KEYS.length;
          const totalImageSlots = ROSTER.length * ALL_IMAGE_SLOT_KEYS.length;
          for (const cid of Object.keys(state.chars || {})) {
            const e = state.chars[cid];
            if (!e) continue;
            for (const k of ALL_IMAGE_SLOT_KEYS) {
              if (e[k]) {
                if (EXPR_SLOT_KEYS.includes(k)) exprImageCount += 1;
                else baseImageCount += 1;
                if ((e[k].width || 0) > 2048 || (e[k].height || 0) > 2048) oversizedImages += 1;
                if (e[k].dataUrl) totalBytes += e[k].dataUrl.length * 0.75;
                else totalBytes += Number(e[k].sizeBytes) || 0;
              }
            }
            if (e.voices) {
              for (const ch of VOICE_CHANNELS) {
                for (const v of e.voices[ch] || []) {
                  voiceCount += 1;
                  if (v.dataUrl) totalBytes += v.dataUrl.length * 0.75;
                  else totalBytes += Number(v.sizeBytes) || 0;
                }
              }
            }
          }
          if (state.bgm) {
            if (state.bgm.dataUrl) totalBytes += state.bgm.dataUrl.length * 0.75;
            else totalBytes += Number(state.bgm.sizeBytes) || 0;
          }
          return {
            imageCount: baseImageCount + exprImageCount,
            baseImageCount,
            baseImageSlots,
            exprImageCount,
            exprImageSlots,
            totalImageSlots,
            oversizedImages,
            voiceCount,
            hasBgm: !!state.bgm,
            customCharCount: (state.customCharacters || []).length,
            approxMb: totalBytes / (1024 * 1024),
          };
        }

        return {
          load,
          getEntry: (charId) => state.chars[charId] || null,
          getBgm: () => state.bgm || null,
          setCharImage,
          addCharVoice,
          removeCharVoice,
          updateVoiceLabel,
          updateCharMeta,
          addCustomCharacter,
          setBgm,
          clearAll,
          exportPack,
          exportPackBlob,
          planExportParts,
          exportPartBlob,
          importPack,
          getStats,
          hydrateAllIntoRoster,
        };
      })();
