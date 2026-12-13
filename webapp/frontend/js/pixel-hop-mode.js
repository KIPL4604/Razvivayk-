"use strict";
(() => {
  const frame = document.getElementById("pixelHopFrame");
  const status = document.getElementById("pixelHopStatus");
  const statusText = document.getElementById("pixelHopStatusText");
  const retryButton = document.querySelector('[data-pixel-hop-action="retry"]');
  const gameUrl = "/static/games/pixel-hop-twins/index.html?v=colander-1";
  const pointerKeys = new Map();
  const heldPointers = new Map();
  let loadTimer = 0;
  let active = false;

  const shell = document.getElementById("pixelHopShell");
  const heading = document.getElementById("pixelHopTitle");
  const mute = shell.querySelector('[data-pixel-hop-code="KeyM"]');
  const pause = shell.querySelector('[data-pixel-hop-code="KeyP"]');
  function setMode(phase, muted) {
    const classic = phase === "classic";
    shell.dataset.phase = phase;
    heading.textContent = classic ? "Pixel Hop Twins" : "Операция «Дуршлаг»";
    pause.disabled = !["classic", "play", "catch", "paused"].includes(phase);
    pause.textContent = phase === "paused" ? "▶" : "II";
    pause.setAttribute("aria-label", phase === "paused" ? "Продолжить" : "Пауза");
    if (!classic) {
      mute.setAttribute("aria-pressed", String(muted));
      mute.setAttribute("aria-label", muted ? "Включить звук" : "Выключить звук");
      mute.textContent = muted ? "×♪" : "♪";
    } else {
      mute.removeAttribute("aria-pressed");
      mute.textContent = "♪";
      mute.setAttribute("aria-label","Включить или выключить звук");
    }
  }

  function art() {
    return '<img class="game-art pixel-hop-art" loading="lazy" decoding="async" src="/static/assets/pixel-hop-cover.png" alt="">';
  }

  function catalog(filter) {
    const hidden = filter !== "Все" && filter !== "Аркада";
    return '<button class="campaign-card pixel-hop-card" type="button" data-pixel-hop-action="open" ' +
      (hidden ? "hidden" : "") +
      ' aria-label="Папич: операция «Дуршлаг». Pixel Hop Twins. Открыть игру">' + art() +
      '<span class="campaign-card-copy"><span class="campaign-category">Аркада · платформер</span>' +
      '<strong>Папич: операция «Дуршлаг»</strong><span class="campaign-card-progress"><span>3 этапа + классика</span>' +
      '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span></button>';
  }

  function sendKey(type, code) {
    const child = frame.contentWindow;
    if (!child) return;
    const key = code === "Space" ? " " : code === "KeyP" ? "p" : code === "KeyM" ? "m" : code;
    child.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, code, key }));
  }

  function press(pointerId, code) {
    const active = heldPointers.get(code) || new Set();
    if (active.has(pointerId)) return;
    if (active.size === 0) sendKey("keydown", code);
    active.add(pointerId);
    heldPointers.set(code, active);
    pointerKeys.set(pointerId, code);
  }

  function release(pointerId) {
    const code = pointerKeys.get(pointerId);
    if (!code) return;
    pointerKeys.delete(pointerId);
    const active = heldPointers.get(code);
    active?.delete(pointerId);
    if (!active?.size) {
      heldPointers.delete(code);
      sendKey("keyup", code);
    }
  }

  function releaseAll() {
    for (const pointerId of [...pointerKeys.keys()]) release(pointerId);
  }

  function beginLoad() {
    window.clearTimeout(loadTimer);
    setMode("title", false);
    status.hidden = false;
    status.classList.remove("is-error");
    statusText.textContent = "Загружаем игру…";
    retryButton.hidden = true;
    loadTimer = window.setTimeout(() => showFailure(), 15000);
    if (frame.getAttribute("src") === gameUrl) {
      try { frame.contentWindow.location.reload(); } catch (_) { frame.src = gameUrl; }
    } else {
      frame.src = gameUrl;
    }
  }

  function showFailure() {
    window.clearTimeout(loadTimer);
    status.hidden = false;
    status.classList.add("is-error");
    statusText.textContent = "Не удалось загрузить игру. Проверь подключение и попробуй ещё раз.";
    retryButton.hidden = false;
  }

  function onScreen(name) {
    if (name === "pixel-hop") {
      active = true;
      if (frame.getAttribute("src") !== gameUrl) beginLoad();
      return;
    }
    active = false;
    window.clearTimeout(loadTimer);
    releaseAll();
    if (frame.hasAttribute("src")) frame.removeAttribute("src");
    status.hidden = true;
    status.classList.remove("is-error");
  }

  function click(target, event) {
    if (target.dataset.pixelHopCode) {
      if (event?.detail === 0) {
        const pointerId = `keyboard:${target.dataset.pixelHopCode}`;
        press(pointerId, target.dataset.pixelHopCode);
        window.setTimeout(() => release(pointerId), 120);
      }
      return true;
    }
    if (target.dataset.pixelHopAction === "retry") {
      beginLoad();
      return true;
    }
    return target.dataset.pixelHopAction === "open";
  }

  frame.addEventListener("load", () => {
    if (frame.contentDocument?.readyState === "complete" && !status.classList.contains("is-error")) {
      try { frame.contentWindow.focus(); } catch (_) {}
    }
  });

  window.addEventListener("message", event => {
    if (!active || event.origin !== window.location.origin || event.source !== frame.contentWindow || event.data?.source !== "teramont-pixel-hop") return;
    if (event.data.type === "state" || event.data.type === "ready") {
      const phase = event.data.phase || "classic";
      if (shell.dataset.phase !== phase) releaseAll();
      setMode(phase, !!event.data.muted);
    }
    if (event.data.type === "ready") {
      window.clearTimeout(loadTimer);
      status.hidden = true;
      try { frame.contentDocument?.getElementById("gameCanvas")?.focus({ preventScroll: true }); } catch (_) {}
    } else if (event.data.type === "error") {
      showFailure();
    }
  });

  document.querySelectorAll("[data-pixel-hop-code]").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      button.classList.add("is-pressed");
      frame.contentWindow?.focus();
      press(event.pointerId, button.dataset.pixelHopCode);
    });
    const releaseButton = event => {
      button.classList.remove("is-pressed");
      release(event.pointerId);
    };
    button.addEventListener("pointerup", releaseButton);
    button.addEventListener("pointercancel", releaseButton);
    button.addEventListener("lostpointercapture", releaseButton);
  });

  window.addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });

  window.PixelHopMode = { catalog, onScreen, click };
})();
