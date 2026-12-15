/* "The dorm server" posts: the clickable architecture figure. */
(() => {
  "use strict";
  document.querySelectorAll("[data-arch]").forEach(fig => {
    const nodes = Array.from(fig.querySelectorAll(".nd"));
    const wires = Array.from(fig.querySelectorAll(".wire"));
    const details = Array.from(fig.querySelectorAll(".arch-detail"));
    const select = id => {
      nodes.forEach(n => {
        const on = n.dataset.id === id;
        n.classList.toggle("is-on", on);
        n.setAttribute("aria-pressed", String(on));
      });
      wires.forEach(w => w.classList.toggle("is-on", !!id && w.dataset.n.split(" ").includes(id)));
      details.forEach(d => { d.hidden = d.dataset.for !== (id || "intro"); });
    };
    nodes.forEach(n => {
      n.addEventListener("click", () => select(n.classList.contains("is-on") ? null : n.dataset.id));
      n.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); n.dispatchEvent(new MouseEvent("click")); }
      });
    });
  });
})();

/* Parts 2-5: two-state figures, step-throughs, the incident filter, the subtitle picker, the TCP calculator. */
(() => {
  "use strict";
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const bi = (en, zh) => `<span class="l-en">${en}</span><span class="l-zh" lang="zh-CN">${zh}</span>`;
  const press = (btns, on) => btns.forEach(b => b.setAttribute("aria-pressed", String(b === on)));

  // Buttons with data-state-btn switch the figure; elements with data-when show only in their states.
  $$("[data-toggle]").forEach(fig => {
    const btns = $$("[data-state-btn]", fig);
    const parts = $$("[data-when]", fig);
    const set = s => {
      press(btns, btns.find(b => b.dataset.stateBtn === s));
      parts.forEach(p => p.classList.toggle("is-hidden", !p.dataset.when.split(" ").includes(s)));
    };
    btns.forEach(b => b.addEventListener("click", () => set(b.dataset.stateBtn)));
    set(btns[0].dataset.stateBtn);
  });

  // Previous/next through numbered steps; .st[data-on="1 2"] light up on those steps.
  $$("[data-steps]").forEach(fig => {
    const texts = $$("[data-step]", fig);
    const marks = $$("[data-on]", fig);
    const prev = fig.querySelector("[data-prev]"), next = fig.querySelector("[data-next]"), count = fig.querySelector("[data-count]");
    let i = 0;
    const go = k => {
      i = Math.max(0, Math.min(texts.length - 1, k));
      texts.forEach((t, j) => { t.hidden = j !== i; });
      marks.forEach(m => m.classList.toggle("is-on", m.dataset.on.split(" ").includes(String(i + 1))));
      prev.disabled = i === 0; next.disabled = i === texts.length - 1;
      count.textContent = `${i + 1} / ${texts.length}`;
    };
    prev.addEventListener("click", () => go(i - 1));
    next.addEventListener("click", () => go(i + 1));
    go(0);
  });

  // Filter a list by category.
  $$("[data-filter-list]").forEach(box => {
    const btns = $$("[data-filter]", box);
    const items = $$("[data-cat]", box);
    btns.forEach(b => b.addEventListener("click", () => {
      press(btns, b);
      const f = b.dataset.filter;
      items.forEach(it => { it.hidden = f !== "all" && !it.dataset.cat.split(" ").includes(f); });
    }));
  });

  // Part 2: what happens for a given player, subtitle format and video.
  $$("[data-subpick]").forEach(fig => {
    const out = fig.querySelector("[data-out]");
    const groups = $$("[data-opt]", fig);
    const state = {};
    const render = () => {
      const { player, sub, video } = state;
      const dv = video === "dv";
      const burn = player === "exo" && (sub === "ass" || sub === "pgs");
      let rows;
      if (burn) {
        rows = [
          [bi("Server", "服务器"), dv
            ? bi("Re-encodes the whole 4K film in software (libx264). The CPU is fully loaded and runs at only about 1.3× real time, so seeking takes several seconds and busy scenes can stall.", "用 CPU 软件编码（libx264）把整部 4K 片子重新压一遍。CPU 满负荷，只有 1.3 倍速左右，拖进度条要等好几秒，画面复杂的地方可能卡。")
            : bi("Re-encodes the video in software. A 1080p film is easy for this CPU; seeking waits a second or two.", "用 CPU 把视频重新压一遍。1080p 对这颗 CPU 不难，拖进度条要等一两秒。")],
          [bi("Picture", "画面"), dv
            ? bi('<span class="tag-bad">Dolby Vision and HDR are lost.</span> Tone-mapped to 8-bit SDR, with banding in dark scenes and skies.', '<span class="tag-bad">杜比视界和 HDR 都没了。</span>被转成 8 位 SDR，暗部和天空容易有色带。')
            : bi("Slightly softer than the original.", "比原片略软一点。")],
          [bi("Subtitles", "字幕"), bi("Burned into the picture. They can't be turned off or switched without restarting playback.", "烧进画面里，中途关不掉，也换不了。")],
          [bi("Audio", "声音"), bi('<span class="tag-bad">Re-encoded to AAC.</span> Lossless tracks (DTS-HD MA, TrueHD) are lost.', '<span class="tag-bad">被重新编码成 AAC。</span>无损音轨（DTS-HD MA、TrueHD）没了。')],
        ];
      } else if (player === "exo") {
        rows = [
          [bi("Server", "服务器"), bi("Just sends the file. Almost no CPU.", "只负责传文件，CPU 几乎不动。")],
          [bi("Picture", "画面"), dv ? bi("Original, with Dolby Vision.", "原画，杜比视界正常。") : bi("Original.", "原画。")],
          [bi("Subtitles", "字幕"), sub === "off" ? bi("Off.", "关闭。") : bi("Drawn by the player. Can be switched any time.", "播放器自己显示，可以随时切换。")],
          [bi("Audio", "声音"), bi("Original track.", "原音轨。")],
        ];
      } else {
        rows = [
          [bi("Server", "服务器"), bi("Just sends the file. Almost no CPU.", "只负责传文件，CPU 几乎不动。")],
          [bi("Picture", "画面"), dv ? bi("Original 4K, played as HDR10. Dolby Vision's per-scene metadata is not used.", "4K 原画，按 HDR10 播放，用不上杜比视界的逐场景信息。") : bi("Original.", "原画。")],
          [bi("Subtitles", "字幕"), sub === "off" ? bi("Off.", "关闭。") : bi("Drawn by MPV itself, styles included. Can be switched any time.", "MPV 自己画，样式完整，可以随时切换。")],
          [bi("Audio", "声音"), bi("Original track, decoded by MPV.", "原音轨，由 MPV 解码。")],
        ];
      }
      const verdict = burn
        ? `<p class="verdict is-bad">${bi("Transcode: subtitles burned in", "转码：字幕烧进画面")}</p>`
        : `<p class="verdict is-ok">${bi("Direct play", "直接播放")}</p>`;
      out.innerHTML = verdict + `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
    };
    groups.forEach(g => {
      const btns = $$("button", g);
      const pick = b => { press(btns, b); state[g.dataset.opt] = b.dataset.v; render(); };
      btns.forEach(b => b.addEventListener("click", () => pick(b)));
      const first = btns.find(b => b.hasAttribute("data-default")) || btns[0];
      press(btns, first); state[g.dataset.opt] = first.dataset.v;
    });
    render();
  });

  // Bonus: rough throughput of one loss-based TCP connection (Mathis et al.), times the number of connections.
  $$("[data-tcp]").forEach(fig => {
    const rtt = fig.querySelector("[name=rtt]"), loss = fig.querySelector("[name=loss]"), conns = fig.querySelector("[name=conns]");
    const o = k => fig.querySelector(`[data-o=${k}]`);
    const MSS = 1240; // bytes; Tailscale's MTU is 1280
    const need = Number(fig.dataset.need || 14.6);
    const presets = $$("[data-preset]", fig);
    const calc = () => {
      const r = Number(rtt.value), p = Number(loss.value) / 100, n = Number(conns.value);
      const one = (MSS * 8 / (r / 1000)) * (1.22 / Math.sqrt(p)) / 1e6;
      const all = one * n;
      o("rtt").textContent = `${r} ms`;
      o("loss").textContent = `${Number(loss.value).toFixed(1)}%`;
      o("conns").textContent = String(n);
      o("one").textContent = one < 10 ? one.toFixed(1) : one.toFixed(0);
      o("all").textContent = all < 10 ? all.toFixed(1) : all.toFixed(0);
      o("ok").innerHTML = all >= need
        ? bi(`Enough for a ${need} Mbps episode`, `够播 ${need} Mbps 的这一集`)
        : bi(`Not enough for a ${need} Mbps episode`, `不够播 ${need} Mbps 的这一集`);
      o("ok").className = all >= need ? "verdict is-ok" : "verdict is-bad";
    };
    [rtt, loss, conns].forEach(i => i.addEventListener("input", () => { press(presets, null); calc(); }));
    presets.forEach(b => b.addEventListener("click", () => {
      rtt.value = b.dataset.rtt; loss.value = b.dataset.loss; conns.value = b.dataset.conns || conns.value;
      calc(); press(presets, b);
    }));
    calc();
    if (presets[0]) press(presets, presets[0]);
  });
})();
