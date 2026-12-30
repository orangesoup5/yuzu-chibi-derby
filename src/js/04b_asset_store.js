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

        function exportPack(includeData = true) {
          const out = JSON.parse(JSON.stringify(state));
          out.schema = includeData ? "yuzu-derby-pack-v1" : "yuzu-derby-manifest-v1";
          out.exportedAt = new Date().toISOString();
          if (!includeData) {
            if (out.bgm) out.bgm = { ...out.bgm, dataUrl: undefined, hasData: !!state.bgm.dataUrl };
            for (const cid of Object.keys(out.chars || {})) {
              const e = out.chars[cid];
              for (const k of ALL_IMAGE_SLOT_KEYS) {
                if (e[k]) e[k] = { ...e[k], dataUrl: undefined, hasData: true };
              }
              if (e.voices) {
                for (const ch of VOICE_CHANNELS) {
                  e.voices[ch] = (e.voices[ch] || []).map((v) => ({ ...v, dataUrl: undefined, hasData: true }));
                }
              }
            }
          }
          return out;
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
              const dst = ensureCharEntry(cid);
              if (Array.isArray(src.bondTitles) && src.bondTitles.length >= 4) dst.bondTitles = src.bondTitles.slice(0, 4);
              if (Array.isArray(src.touchLines) && src.touchLines.length > 0) dst.touchLines = src.touchLines.slice();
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
          await writeRaw(state);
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
          importPack,
          getStats,
          hydrateAllIntoRoster,
        };
      })();
