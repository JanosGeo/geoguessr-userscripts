// ==UserScript==
// @name         GeoGuessr Profile – Best/Worst Countries
// @namespace    http://tampermonkey.net/
// @version      0.3.1
// @description  Show a player's best and worst countries on their profile page, below the level progressbar
// @author       JanosGeo
// @match        https://www.geoguessr.com/user/*
// @match        https://www.geoguessr.com/me/profile
// @icon         https://www.google.com/s2/favicons?sz=64&domain=geoguessr.com
// @grant        none
// @license      MIT
// @downloadURL https://update.greasyfork.org/scripts/551343/GeoGuessr%20Profile%20%E2%80%93%20BestWorst%20Countries.user.js
// @updateURL https://update.greasyfork.org/scripts/551343/GeoGuessr%20Profile%20%E2%80%93%20BestWorst%20Countries.meta.js
// ==/UserScript==

// Update 0.3.1: Insert the box only after React has hydrated the profile, and put it back if a later render removes it.

// Update 0.3.0: Adapt to new profile page by Geoguessr. The current position is TBD, it might change once other scripts that I personally use
// have decided on their placements (specifically: head-to-head duel statistics script).

// Update 0.2.0: Change how flags are generated - should work on more browsers than Firefox now

const ANCHOR_SELECTOR = '[class*="_levelProgressRoot_"]';

let placementObserver = null;
let loadGeneration = 0;
let latestData = null;

function checkURL() {
  return (
    location.pathname.includes("/user") ||
    location.pathname.includes("/me/profile")
  );
}

async function fetchBestCountries(profileId) {
  try {
    const res = await fetch(
      `${location.origin}/api/v4/ranked-system/progress/${profileId}`,
    );
    return res.json();
  } catch (err) {
    console.log("Fetch error:", err);
    return null;
  }
}

function codeToFlagEmoji(code) {
  const lower = code.toLowerCase();
  return `<img
    src="https://flagcdn.com/24x18/${lower}.png"
    alt="${code.toUpperCase()} flag"
    title="${code.toUpperCase()}"
    style="margin-right:4px;vertical-align:middle;"
  >`;
}

function placeholderFlag(count = 3) {
  const grayFlag =
    '<div style="display:inline-block;width:24px;height:18px;background:#555;margin-right:4px;border:1px solid #333;border-radius:2px;vertical-align:middle;"></div>';
  return Array(count).fill(grayFlag).join(" ");
}

/* ------------------------------------------------------------------ */
/*  UI Rendering                                                      */
/* ------------------------------------------------------------------ */

function renderPlaceholders(box) {
  box.innerHTML = `
    <div id="best-country-display"><strong>Best: ${placeholderFlag()}</strong></div>
    <div id="worst-country-display"><strong>Worst: ${placeholderFlag()}</strong></div>
  `;
}

function createBox() {
  const box = document.createElement("div");
  box.id = "best-worst-countries-box";
  box.style = `
    width:100%;
    box-sizing:border-box;
    padding:10px 20px;
    border:2px solid #000;
    border-radius:5px;
    font-size:20px;
    display:flex;
    align-items:center;
    justify-content:center;
    gap:3rem;
    background-color:#1c163a;
  `;
  renderPlaceholders(box);
  return box;
}

function placeBox(anchor) {
  const parent = anchor.parentNode;
  if (!parent) return null;

  let box = document.getElementById("best-worst-countries-box");
  const created = !box;
  if (!box) box = createBox();

  if (box.parentNode !== parent || box.previousElementSibling !== anchor) {
    parent.insertBefore(box, anchor.nextSibling);
  }
  if (created && latestData) updateBox(latestData);
  return box;
}

function showPlaceholders(anchor) {
  latestData = null;
  const box = placeBox(anchor);
  if (!box) return;
  renderPlaceholders(box);
  watchPlacement();
}

function updateBox(data) {
  latestData = data;
  const bestDisplay = document.getElementById("best-country-display");
  const worstDisplay = document.getElementById("worst-country-display");
  if (!bestDisplay || !worstDisplay) return;

  const best =
    data.bestCountries?.map((c) => codeToFlagEmoji(c)).join(" ") || "N/A";
  const worst =
    data.worstCountries?.map((c) => codeToFlagEmoji(c)).join(" ") || "N/A";

  bestDisplay.innerHTML = `<strong>Best: ${best}</strong>`;
  worstDisplay.innerHTML = `<strong>Worst: ${worst}</strong>`;
}

/* ------------------------------------------------------------------ */
/*  Wait for dynamic elements                                         */
/* ------------------------------------------------------------------ */

function waitForElement(selector) {
  return new Promise((resolve) => {
    const el = document.querySelector(selector);
    if (el) return resolve(el);
    const obs = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) {
        obs.disconnect();
        resolve(el);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
}

function reactProperty(node, prefix) {
  if (!node) return null;
  const keys = Object.keys(node);
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].startsWith(prefix)) return node[keys[i]];
  }
  return null;
}

function hasReactFiber(node) {
  return (
    reactProperty(node, "__reactFiber$") !== null ||
    reactProperty(node, "__reactInternalInstance$") !== null
  );
}

function reactRoot(node) {
  let current = node;
  while (current) {
    const container = reactProperty(current, "__reactContainer$");
    if (container?.current?.memoizedState) return container;
    if (container?.stateNode?.current) return container.stateNode;
    current = current.parentNode;
  }
  return null;
}

function insideDehydratedBoundary(node) {
  let fiber =
    reactProperty(node, "__reactFiber$") ||
    reactProperty(node, "__reactInternalInstance$");
  while (fiber) {
    if (fiber.memoizedState?.dehydrated) return true;
    fiber = fiber.return;
  }
  return false;
}

// The profile HTML is server-rendered. Inserting the box before React claims
// those nodes makes hydration fail (minified error #418) and React then
// deletes the box while client-rendering the tree.
function anchorReady(anchor) {
  if (!anchor?.isConnected || !hasReactFiber(anchor)) return false;
  if (insideDehydratedBoundary(anchor)) return false;
  const root = reactRoot(anchor);
  if (!root) return false;
  return root.current?.memoizedState?.isDehydrated !== true;
}

function waitUntilHydrated(generation) {
  const started = performance.now();
  return new Promise((resolve) => {
    const check = () => {
      if (generation !== loadGeneration) {
        resolve();
        return;
      }
      const anchor = document.querySelector(ANCHOR_SELECTOR);
      const timedOut = performance.now() - started > 5000;
      if (timedOut || anchorReady(anchor)) {
        setTimeout(resolve, 0);
        return;
      }
      setTimeout(check, 50);
    };
    check();
  });
}

function watchPlacement() {
  placementObserver?.disconnect();
  placementObserver = new MutationObserver(() => {
    if (!checkURL()) return;
    const anchor = document.querySelector(ANCHOR_SELECTOR);
    const box = document.getElementById("best-worst-countries-box");
    if (box && anchor && box.previousElementSibling === anchor) return;
    if (!anchorReady(anchor)) return;
    placeBox(anchor);
  });
  placementObserver.observe(document.body, { childList: true, subtree: true });
}

function removeBox() {
  placementObserver?.disconnect();
  placementObserver = null;
  latestData = null;
  document.getElementById("best-worst-countries-box")?.remove();
}

/* ------------------------------------------------------------------ */
/*  Main logic                                                        */
/* ------------------------------------------------------------------ */

async function loadProfileData() {
  const generation = ++loadGeneration;

  if (!checkURL()) {
    removeBox();
    return;
  }

  placementObserver?.disconnect();
  placementObserver = null;

  await waitForElement(ANCHOR_SELECTOR);
  if (generation !== loadGeneration || !checkURL()) return;

  await waitUntilHydrated(generation);
  if (generation !== loadGeneration || !checkURL()) return;

  const anchor = document.querySelector(ANCHOR_SELECTOR);
  if (!anchor) return;

  const profileLink = location.pathname.includes("/me/profile")
    ? document.querySelector('[name="copy-link"]')?.value
    : location.href;
  if (!profileLink) return;
  const profileId = profileLink.split("/").pop();

  showPlaceholders(anchor);
  const data = await fetchBestCountries(profileId);
  if (generation !== loadGeneration || !data) return;
  updateBox(data);
}

/* ------------------------------------------------------------------ */
/*  Detect SPA navigation changes (pushState/popstate)                */
/* ------------------------------------------------------------------ */

let lastURL = location.href;

function checkForURLChange() {
  if (location.href !== lastURL) {
    lastURL = location.href;
    loadProfileData(); // URL changed, reload data
  }
}

// Hook history API
const pushState = history.pushState;
history.pushState = function () {
  pushState.apply(this, arguments);
  checkForURLChange();
};
const replaceState = history.replaceState;
history.replaceState = function () {
  replaceState.apply(this, arguments);
  checkForURLChange();
};
window.addEventListener("popstate", checkForURLChange);

// Initial load
loadProfileData();
