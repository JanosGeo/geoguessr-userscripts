// ==UserScript==
// @name         Geoguessr Map Pin Usernames
// @namespace    http://tampermonkey.net/
// @version      1.0
// @license      MIT
// @description  Shows the player name when hovering a guess pin on the challenge results map
// @author       JanosGeo
// @match        https://www.geoguessr.com/results/*
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
  "use strict";

  GM_addStyle(`
    #gg-pin-username {
      position: fixed;
      z-index: 2147483647;
      display: none;
      pointer-events: none;
      padding: 4px 8px;
      border-radius: 6px;
      background: rgba(20, 20, 20, 0.92);
      color: #fff;
      font: 600 13px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      white-space: nowrap;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    }
  `);

  const tip = document.createElement("div");
  tip.id = "gg-pin-username";
  document.documentElement.appendChild(tip);

  let currentPin = null;

  function pinId(src) {
    return src?.match(/\/pin\/([a-f0-9]+)\.png/i)?.[1] || "";
  }

  function nickForPin(id) {
    if (!id) return "";

    for (const image of document.querySelectorAll('img[src*="/pin/"]')) {
      if (image.closest('[data-qa="results-map"]')) continue;
      if (pinId(image.currentSrc || image.src) !== id) continue;

      const nick = image
        .closest("a")
        ?.querySelector('[class*="_nick_"]')
        ?.textContent?.trim();
      if (nick) return nick;
      if (image.alt.trim()) return image.alt.trim();
    }

    return "";
  }

  function guessPin(target) {
    const pin = target.closest?.('[class*="_mapPin_"]');
    if (!pin || pin.getAttribute("data-qa") === "correct-location-marker") {
      return null;
    }
    if (!pin.closest('[data-qa="results-map"]')) return null;
    if (!pin.querySelector('img[src*="/pin/"]')) return null;
    return pin;
  }

  function placeTip(x, y) {
    tip.style.display = "block";
    const pad = 14;
    let left = x + pad;
    let top = y + pad;
    const rect = tip.getBoundingClientRect();
    if (left + rect.width > window.innerWidth - 8) left = x - rect.width - pad;
    if (top + rect.height > window.innerHeight - 8) top = y - rect.height - pad;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function hideTip() {
    currentPin = null;
    tip.style.display = "none";
  }

  document.addEventListener("mouseover", (event) => {
    const pin = guessPin(event.target);
    if (!pin || pin === currentPin) return;

    const image = pin.querySelector('img[src*="/pin/"]');
    const name = nickForPin(pinId(image?.currentSrc || image?.src));
    if (!name) return;

    currentPin = pin;
    tip.textContent = name;
    placeTip(event.clientX, event.clientY);
  });

  document.addEventListener("mousemove", (event) => {
    if (!currentPin || !currentPin.isConnected) {
      if (currentPin) hideTip();
      return;
    }
    placeTip(event.clientX, event.clientY);
  });

  document.addEventListener("mouseout", (event) => {
    if (!currentPin || currentPin.contains(event.relatedTarget)) return;
    hideTip();
  });
})();
