// ==UserScript==
// @name         GeoGuessr Results Select All Players
// @description  Selects all players on the results screen
// @version      1.5
// @author       miraclewhips, JanosGeo
// @match        *://*.geoguessr.com/*
// @icon         https://www.google.com/s2/favicons?domain=geoguessr.com
// @grant        GM_addStyle
// @copyright    2024, miraclewhips (https://github.com/miraclewhips)
// @license      MIT
// ==/UserScript==

/* ############################################################################### */
/* ##### DON'T MODIFY ANYTHING BELOW HERE UNLESS YOU KNOW WHAT YOU ARE DOING ##### */
/* ############################################################################### */

GM_addStyle(`
.mwrsap-button {
	border: 1px solid rgba(255,255,255,0.2);
	display: inline-block;
	padding: 5px 10px;
	border-radius: 0.375rem;
	cursor: pointer;
}
.mwrsap-button:hover,
.mwrsap-button:active {
	border: 1px solid rgba(255,255,255,0.5);
}
`);

function hasClassPrefix(element, prefix) {
  return [...element.classList].some((name) => name.startsWith(prefix));
}

function isSelected(row) {
  return (
    hasClassPrefix(row, "_selected_") ||
    row.className.includes("coordinate-results_selected__")
  );
}

function playerRows(table) {
  const legacy = table.querySelectorAll(
    'div[class^="coordinate-results_row__"],' +
      'div[class*="draggable-coordinate-results_leftCol"] > div[class^="draggable-coordinate-results_rowItem__"]',
  );
  if (legacy.length > 0) return [...legacy];

  const leftColumn = [...table.children].find((element) =>
    hasClassPrefix(element, "_leftCol_"),
  );
  if (leftColumn) {
    return [...leftColumn.children].filter(
      (element) =>
        hasClassPrefix(element, "_rowItem_") &&
        element.querySelector('[class*="_player_"]'),
    );
  }

  return [...table.children].filter(
    (element) =>
      hasClassPrefix(element, "_row_") &&
      !hasClassPrefix(element, "_headerRow_") &&
      element.querySelector('[class*="_player_"]'),
  );
}

function select(enable) {
  const table = document.getElementById("mwrsap");
  if (!table) return;

  for (const row of playerRows(table)) {
    if (isSelected(row) === enable) continue;
    row.click();
  }
}

function selectAll() {
  select(true);
}

function selectNone() {
  select(false);
}

function findResultsTable() {
  const legacy = document.querySelector(
    'div[class^="coordinate-results_table__"],' +
      'div[class^="draggable-coordinate-results_table__"]',
  );
  if (legacy) return legacy;

  for (const table of document.querySelectorAll('[class*="_table_"]')) {
    if (!hasClassPrefix(table, "_table_")) continue;
    if (!table.querySelector('[class*="_player_"]')) continue;
    if (
      table.querySelector('[class*="_headerRow_"]') ||
      table.querySelector('[class*="_leftCol_"]')
    ) {
      return table;
    }
  }

  return null;
}

function findButtonCell(table) {
  const legacy = table.querySelector(
    'div[class*="coordinate-results_headerRow"] > div:first-child,' +
      'div[class*="draggable-coordinate-results_leftCol"] > div:first-child',
  );
  if (legacy) return legacy;

  const headerRow = [...table.children].find((element) =>
    hasClassPrefix(element, "_headerRow_"),
  );
  if (headerRow?.firstElementChild) return headerRow.firstElementChild;

  const leftColumn = [...table.children].find((element) =>
    hasClassPrefix(element, "_leftCol_"),
  );
  if (!leftColumn) return null;

  return (
    [...leftColumn.children].find((element) =>
      hasClassPrefix(element, "_headerSpacer_"),
    ) || leftColumn.firstElementChild
  );
}

function init() {
  const observer = new MutationObserver(() => {
    const path = window.location.pathname;
    if (!path.includes("/results/")) return;

    const table = findResultsTable();
    if (!table || table.querySelector(".mwrsap-button")) return;

    const cell = findButtonCell(table);
    if (!cell) return;

    table.id = "mwrsap";

    const btnOuter = document.createElement("div");

    const btnAll = document.createElement("div");
    btnAll.className = "mwrsap-button";
    btnAll.textContent = "SELECT ALL";
    btnAll.addEventListener("click", selectAll);
    btnOuter.appendChild(btnAll);

    const btnNone = document.createElement("div");
    btnNone.className = "mwrsap-button";
    btnNone.textContent = "DESELECT ALL";
    btnNone.addEventListener("click", selectNone);
    btnOuter.appendChild(btnNone);

    cell.appendChild(btnOuter);
  });

  const start = () => {
    observer.observe(document.querySelector("#__next") || document.body, {
      subtree: true,
      childList: true,
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
}

init();
