// ==UserScript==
// @name         GeoGuessr Hide Score
// @description  Hides your score and guesses while playing the game and only shows it at the end. Toggle it with the eye button in the header.
// @version      2.3
// @author       JanosGeo, miraclewhips
// @match        *://*.geoguessr.com/*
// @icon         https://www.google.com/s2/favicons?domain=geoguessr.com
// @grant        GM_addStyle
// @copyright    2026, miraclewhips (https://github.com/miraclewhips)
// @license      MIT
// ==/UserScript==

const STORAGE_KEY = "mwhsHideScore";

GM_addStyle(`
	body.mwhs-should-hide-scores [data-qa="rounds-status"],
	body.mwhs-should-hide-scores [data-qa="score"],
	body.mwhs-should-hide-scores [data-qa="standard-round-result"] [class*="_mainContent_"],
	body.mwhs-should-hide-scores div[class^="status_section__"][data-qa="score"],
	body.mwhs-should-hide-scores div[class^="rounds-status_panel__"][data-qa="rounds-status"],
	body.mwhs-should-hide-scores div[class^="round-result_distanceIndicatorWrapper__"],
	body.mwhs-should-hide-scores div[class^="round-result_pointsIndicatorWrapper__"],
	body.mwhs-should-hide-scores div[class^="current-standings_container__"],
	body.mwhs-should-hide-scores div[id^="streak-score-panel-summary-"],
	body.mwhs-should-hide-scores div[class^="game-bottom-bar_main__"],
	body.mwhs-should-hide-scores div[id^="streak-counter-panel-"] {
		display: none !important;
	}

	body.mwhs-should-hide-scores [data-qa="result-view-top"],
	body.mwhs-should-hide-scores div[class^="result-layout_root__"] {
		background-color: #000 !important;
	}

	body.mwhs-should-hide-scores [data-qa="result-view-top"] > *,
	body.mwhs-should-hide-scores div[class^="coordinate-result-map_map__"] {
		visibility: hidden !important;
	}

	body.mwhs-should-hide-scores [data-qa="result-view-top"]:after,
	body.mwhs-should-hide-scores div[class^="result-layout_root__"]:after {
		content: "results hidden";
		visibility: visible;
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		color: #555;
		font-style: italic;
		z-index: 5;
	}

	#mwhsHeaderToggle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		align-self: center;
		flex: 0 0 auto;
		width: 2.5rem;
		height: 2.5rem;
		margin-inline: 0.25rem;
		padding: 0;
		border: 1px solid rgba(255, 255, 255, 0.35);
		border-radius: 0.5rem;
		background: rgba(0, 0, 0, 0.35);
		cursor: pointer;
	}

	#mwhsHeaderToggle img {
		width: 15px;
		height: 15px;
		filter: brightness(0) invert(1);
		opacity: 1;
	}

	#mwhsHeaderToggle[data-enabled="true"] img {
		opacity: 0.4;
	}
`);

if (localStorage.getItem(STORAGE_KEY) == null) {
  localStorage.setItem(STORAGE_KEY, "enabled");
}

const isHideScoreEnabled = () =>
  localStorage.getItem(STORAGE_KEY) === "enabled";

const updateHideState = () => {
  const gameRoot = document.querySelector(
    `[data-layout-theme="in-game"], div[class^="in-game_root__"]`,
  );
  const finalResults = document.querySelector(
    `[data-qa="final-result-score"], div[class^="result-overlay_overlay__"], div[class^="result-overlay-2025_overlay__"]`,
  );
  document.body.classList.toggle(
    "mwhs-should-hide-scores",
    isHideScoreEnabled() && !!gameRoot && !finalResults,
  );
};

const syncToggleButton = () => {
  const button = document.querySelector("#mwhsHeaderToggle");
  if (!button) return;
  const hiding = isHideScoreEnabled();
  const label = hiding
    ? "Hiding scores between rounds"
    : "Showing scores between rounds";
  button.dataset.enabled = hiding ? "true" : "false";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", hiding ? "false" : "true");
};

const headerToggle = () => `
<button id="mwhsHeaderToggle" type="button">
  <img src="https://www.svgrepo.com/show/149753/scoreboard.svg" alt="">
</button>
`;

const findHeaderSlot = () => {
  const desktopHeader = document.querySelector(
    "[class*=_desktopSectionRight_]",
  );
  if (desktopHeader) return desktopHeader;

  const partyHeader = document.querySelector("[class*=party-header_right__]");
  if (document.querySelector("[class*=party-header_root__]") && partyHeader) {
    return partyHeader;
  }
  return null;
};

const insertHeaderGui = (header) => {
  header.insertAdjacentHTML("afterbegin", headerToggle());
  const button = document.querySelector("#mwhsHeaderToggle");
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    localStorage.setItem(
      STORAGE_KEY,
      isHideScoreEnabled() ? "disabled" : "enabled",
    );
    syncToggleButton();
    updateHideState();
  });
  syncToggleButton();
};

const queueGui = () => {
  if (document.querySelector("#mwhsHeaderToggle")) return;
  const header = findHeaderSlot();
  if (!header) return;
  insertHeaderGui(header);
};

const init = () => {
  const observer = new MutationObserver(() => {
    updateHideState();
    queueGui();
  });

  observer.observe(document.body, { subtree: true, childList: true });
  updateHideState();
  queueGui();
};

init();
