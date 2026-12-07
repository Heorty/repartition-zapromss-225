// Configurateur de Zaproms - Trombinoscope Géant
// Repère CAO : Origine (0,0) au centre du panneau. X vers la droite, Z vers le haut.

const STEP_PRESET = {
  useDiagConstraint: true,
  outerHeightInput: 1900.0,
  outerDiagInput: 2250.0,
  boardWidth: 1005.2,
  boardHeight: 1700.0,
  frameBorder: 100.0,
  frameDepth: 30.0,
  boardDepth: 5.0,
  headerTitle: "ZAPROMS",
  footerQuote: "« Unis par la même promo, gravés pour toujours »",
  innerMarginTop: 180.0,
  innerMarginBottom: 80.0,
  innerMarginLeft: 40.0,
  innerMarginRight: 40.0,
  centerWidth: 300.0,
  centerHeight: 200.0,
  centerX: 0.0,
  centerZ: -50.0,
  centerMarginX: 20.0,
  centerMarginZ: 20.0,
  targetCount: 170,
  photoWidth: 50.0,
  photoHeight: 70.0,
  gridCols: 12,
  gridRows: 16,
  gapX: 20.0,
  gapZ: 20.0,
  gridOffsetX: 0.0,
  gridOffsetZ: -90.0,
  lastRowAlign: "sym_center",
  manualOverrides: {} // clé "r,c" -> true (forcé actif) ou false (forcé inactif)
};

// Préréglage selon les cotes du README (194 cm de haut, 225 cm de diagonale)
const README_PRESET = {
  ...STEP_PRESET,
  outerHeightInput: 1940.0,
  outerDiagInput: 2250.0,
  boardWidth: Number((Math.sqrt(2250 * 2250 - 1940 * 1940) - 200).toFixed(1)), // 939.7 mm int (1139.7 mm ext)
  boardHeight: 1740.0,
  frameBorder: 100.0,
  innerMarginTop: 180.0,
  innerMarginBottom: 80.0,
  innerMarginLeft: 40.0,
  innerMarginRight: 40.0,
  gridCols: 12,
  gridRows: 16,
  gapX: 18.0,
  gapZ: 20.0,
  manualOverrides: {}
};

let state = JSON.parse(JSON.stringify(STEP_PRESET));
let centerImageDataUrl = null;

// Paramètres de vue (Pan & Zoom sur le SVG)
let viewState = {
  zoom: 1.0,
  panX: 0,
  panY: 0,
  showDims: true,
  showAxes: true,
  showNumbers: true,
  showExclusion: true,
  showMargins: true,
  mirrorClick: true
};

let lastComputedLayout = null;

// Initialisation DOM
const svgEl = document.getElementById("previewSvg");
const canvasWrapper = document.getElementById("canvasWrapper");
const tooltipEl = document.getElementById("cellTooltip");

const INPUT_IDS = [
  "outerHeightInput", "outerDiagInput",
  "boardWidth", "boardHeight", "frameBorder", "frameDepth", "boardDepth",
  "headerTitle", "footerQuote",
  "innerMarginTop", "innerMarginBottom", "innerMarginLeft", "innerMarginRight",
  "centerWidth", "centerHeight", "centerX", "centerZ", "centerMarginX", "centerMarginZ",
  "targetCount", "photoWidth", "photoHeight", "gridCols", "gridRows",
  "gapX", "gapZ", "gridOffsetX", "gridOffsetZ", "lastRowAlign"
];

function applyDiagonalConstraintFromOuter() {
  if (!state.useDiagConstraint) return;
  const h = Math.max(100, state.outerHeightInput);
  const d = Math.max(h + 10, state.outerDiagInput);
  const outerW = Math.sqrt(Math.max(100, d * d - h * h));
  state.boardWidth = Number(Math.max(50, outerW - 2 * state.frameBorder).toFixed(1));
  state.boardHeight = Number(Math.max(50, h - 2 * state.frameBorder).toFixed(1));
}

function syncOuterFromBoard() {
  const outerW = state.boardWidth + 2 * state.frameBorder;
  const outerH = state.boardHeight + 2 * state.frameBorder;
  state.outerHeightInput = Number(outerH.toFixed(1));
  state.outerDiagInput = Number(Math.sqrt(outerW * outerW + outerH * outerH).toFixed(1));
}

function syncInputsFromState() {
  const chkDiag = document.getElementById("useDiagConstraint");
  if (chkDiag) chkDiag.checked = Boolean(state.useDiagConstraint);

  for (const id of INPUT_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.value = state[id];
  }

  const bwInput = document.getElementById("boardWidth");
  const bhInput = document.getElementById("boardHeight");
  const ohInput = document.getElementById("outerHeightInput");
  const odInput = document.getElementById("outerDiagInput");
  if (bwInput && bhInput && ohInput && odInput) {
    bwInput.readOnly = Boolean(state.useDiagConstraint);
    bhInput.readOnly = Boolean(state.useDiagConstraint);
    bwInput.style.opacity = state.useDiagConstraint ? "0.7" : "1";
    bhInput.style.opacity = state.useDiagConstraint ? "0.7" : "1";
    ohInput.disabled = !state.useDiagConstraint;
    odInput.disabled = !state.useDiagConstraint;
  }

  const parityBadge = document.getElementById("parityBadge");
  if (parityBadge) {
    const isOdd = Math.round(state.targetCount) % 2 !== 0;
    parityBadge.textContent = `${Math.round(state.targetCount)} (${isOdd ? "Impair" : "Pair"})`;
    parityBadge.style.color = isOdd ? "#fbbf24" : "#38bdf8";
  }

  updateResetOverridesBtn();
}

function readStateFromInputs(changedId) {
  const chkDiag = document.getElementById("useDiagConstraint");
  if (chkDiag) state.useDiagConstraint = chkDiag.checked;

  for (const id of INPUT_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.type === "number") {
      const val = parseFloat(el.value);
      if (!Number.isNaN(val)) {
        state[id] = val;
      }
    } else {
      state[id] = el.value;
    }
  }

  if (state.useDiagConstraint) {
    if (changedId === "outerHeightInput" || changedId === "outerDiagInput" || changedId === "frameBorder" || changedId === "useDiagConstraint") {
      applyDiagonalConstraintFromOuter();
    }
  } else if (changedId === "boardWidth" || changedId === "boardHeight" || changedId === "frameBorder") {
    syncOuterFromBoard();
  }

  syncInputsFromState();
}

function updateResetOverridesBtn() {
  const count = Object.keys(state.manualOverrides || {}).length;
  const btn = document.getElementById("btnResetOverrides");
  if (btn) {
    btn.textContent = `Réinitialiser les clics manuels (${count} modification${count > 1 ? "s" : ""})`;
  }
}

// Calcul géométrique complet du placement (avec prise en charge des nombres impairs et de la symétrie)
function computeLayout(cfg) {
  const outerWidth = cfg.boardWidth + 2 * cfg.frameBorder;
  const outerHeight = cfg.boardHeight + 2 * cfg.frameBorder;
  const outerDiag = Math.sqrt(outerWidth * outerWidth + outerHeight * outerHeight);

  const stepX = cfg.photoWidth + cfg.gapX;
  const stepZ = cfg.photoHeight + cfg.gapZ;

  const cols = Math.max(1, Math.round(cfg.gridCols));
  const rows = Math.max(1, Math.round(cfg.gridRows));

  const gridSpanX = (cols - 1) * stepX + cfg.photoWidth;
  const gridSpanZ = (rows - 1) * stepZ + cfg.photoHeight;

  const bw = cfg.boardWidth;
  const bh = cfg.boardHeight;
  const mt = Math.max(0, Number(cfg.innerMarginTop) || 0);
  const mb = Math.max(0, Number(cfg.innerMarginBottom) || 0);
  const ml = Math.max(0, Number(cfg.innerMarginLeft) || 0);
  const mr = Math.max(0, Number(cfg.innerMarginRight) || 0);

  // Zone utile pour les photos (dans le repère CAO où Z pointe vers le haut)
  const zoneMinX = -bw / 2 + ml;
  const zoneMaxX = bw / 2 - mr;
  const zoneMinZ = -bh / 2 + mb;
  const zoneMaxZ = bh / 2 - mt;

  // Boîte d'exclusion de la photo centrale (repère CAO: X vers la droite, Z vers le haut)
  const exclMinX = cfg.centerX - cfg.centerWidth / 2 - cfg.centerMarginX;
  const exclMaxX = cfg.centerX + cfg.centerWidth / 2 + cfg.centerMarginX;
  const exclMinZ = cfg.centerZ - cfg.centerHeight / 2 - cfg.centerMarginZ;
  const exclMaxZ = cfg.centerZ + cfg.centerHeight / 2 + cfg.centerMarginZ;

  const cells = [];
  const rowsMeta = [];
  let excludedCount = 0;

  for (let r = 0; r < rows; r++) {
    // r = 0 est la ligne du haut (Z positif)
    const cz = ((rows - 1) / 2 - r) * stepZ + cfg.gridOffsetZ;
    const rowCells = [];
    const rowAvailable = [];

    for (let c = 0; c < cols; c++) {
      const cx = (c - (cols - 1) / 2) * stepX + cfg.gridOffsetX;

      const pMinX = cx - cfg.photoWidth / 2;
      const pMaxX = cx + cfg.photoWidth / 2;
      const pMinZ = cz - cfg.photoHeight / 2;
      const pMaxZ = cz + cfg.photoHeight / 2;

      const overlapsCenter =
        pMaxX > exclMinX + 1e-6 &&
        pMinX < exclMaxX - 1e-6 &&
        pMaxZ > exclMinZ + 1e-6 &&
        pMinZ < exclMaxZ - 1e-6;

      if (overlapsCenter) {
        excludedCount++;
      }

      const cell = {
        r,
        c,
        key: `${r},${c}`,
        cx: Number(cx.toFixed(2)),
        cz: Number(cz.toFixed(2)),
        minX: Number(pMinX.toFixed(2)),
        maxX: Number(pMaxX.toFixed(2)),
        minZ: Number(pMinZ.toFixed(2)),
        maxZ: Number(pMaxZ.toFixed(2)),
        overlapsCenter,
        outOfBoard: false,
        encroachesMargin: false,
        active: false,
        manual: false,
        shiftedOdd: false,
        photoIndex: null
      };

      cells.push(cell);
      rowCells.push(cell);
      if (!overlapsCenter) {
        rowAvailable.push(cell);
      }
    }

    rowsMeta.push({
      r,
      cz,
      allCells: rowCells,
      availableCells: rowAvailable,
      hasCentralCutout: rowAvailable.length < cols,
      targetActiveCount: 0
    });
  }

  const totalAvailable = cells.length - excludedCount;
  const hasManualOverrides = Object.keys(cfg.manualOverrides || {}).length > 0;
  const alignMode = cfg.lastRowAlign || "sym_center";

  // 1. Déterminer combien de photos vont sur chaque ligne (row.targetActiveCount)
  if (alignMode === "full") {
    for (const rm of rowsMeta) {
      rm.targetActiveCount = rm.availableCells.length;
    }
  } else if (alignMode === "sym_top_bottom") {
    // Répartir les places vides entre la première ligne (r=0) et la dernière ligne (r=rows-1)
    let target = Math.min(totalAvailable, Math.max(0, Math.round(cfg.targetCount)));
    // Remplir d'abord les lignes intérieures (r = 1 .. rows-2)
    for (let r = 1; r < rows - 1; r++) {
      const cap = rowsMeta[r].availableCells.length;
      const take = Math.min(target, cap);
      rowsMeta[r].targetActiveCount = take;
      target -= take;
    }
    // Répartir le reste entre la ligne du haut (r=0) et la ligne du bas (r=rows-1)
    if (rows >= 2 && target > 0) {
      const capTop = rowsMeta[0].availableCells.length;
      const capBot = rowsMeta[rows - 1].availableCells.length;
      const topCount = Math.min(capTop, Math.ceil(target / 2));
      const botCount = Math.min(capBot, target - topCount);
      rowsMeta[0].targetActiveCount = topCount;
      rowsMeta[rows - 1].targetActiveCount = botCount;
    } else if (rows === 1) {
      rowsMeta[0].targetActiveCount = Math.min(rowsMeta[0].availableCells.length, target);
    }
  } else {
    // Remplissage du haut vers le bas
    let remaining = Math.max(0, Math.round(cfg.targetCount));
    for (let r = 0; r < rows; r++) {
      const cap = rowsMeta[r].availableCells.length;
      if (remaining <= 0 || cap === 0) {
        rowsMeta[r].targetActiveCount = 0;
        continue;
      }
      const take = Math.min(remaining, cap);
      rowsMeta[r].targetActiveCount = take;
      remaining -= take;
    }

    // Astuce de symétrie : si une ligne coupée par la photo centrale (ex: 3 à gauche + 3 à droite)
    // se retrouve avec un nombre IMPAIR de photos (ex: 5), alors qu'une ligne pleine au-dessus est paire,
    // on emprunte 1 photo à la ligne pleine pour que la ligne coupée soit paire (symétrique G/D autour de la promo)
    // et que l'imparité soit portée par une ligne non coupée (qui peut placer une photo pile en X=0) !
    if (alignMode.startsWith("sym_")) {
      for (let r = 0; r < rows; r++) {
        const rm = rowsMeta[r];
        if (rm.hasCentralCutout && rm.targetActiveCount % 2 !== 0) {
          // Chercher une ligne non coupée qui peut céder ou recevoir 1 photo
          for (let r2 = r - 1; r2 >= 0; r2--) {
            const rm2 = rowsMeta[r2];
            if (!rm2.hasCentralCutout && rm2.targetActiveCount > 1) {
              rm2.targetActiveCount -= 1;
              rm.targetActiveCount += 1;
              break;
            }
          }
        }
      }
    }
  }

  // 2. Activer et positionner les photos ligne par ligne
  let lastRowSummary = "Ligne complète";

  for (const rm of rowsMeta) {
    const k = rm.targetActiveCount;
    const avail = rm.availableCells;
    const cap = avail.length;
    if (k <= 0 || cap === 0) continue;

    if (k === cap) {
      for (const c of avail) c.active = true;
      continue;
    }

    // Ligne partielle (k < cap) : gestion des nombres pairs ET impairs !
    const parityDiffers = (k % 2) !== (cap % 2);
    const canContinuousShift =
      !hasManualOverrides &&
      !rm.hasCentralCutout &&
      (alignMode === "sym_center" || alignMode === "sym_top_bottom" || alignMode === "sym_spread");

    if (canContinuousShift && (alignMode === "sym_center" || alignMode === "sym_top_bottom") && parityDiffers) {
      // CAS IMPAIR SUR GRILLE PAIRE (ou pair sur grille impaire) :
      // On active k cases consécutives et on les recentre exactement autour de gridOffsetX (demi-pas auto) !
      const startIdx = Math.floor((cap - k) / 2);
      for (let i = 0; i < k; i++) {
        const cell = avail[startIdx + i];
        cell.active = true;
        cell.shiftedOdd = true;
        const newCx = (i - (k - 1) / 2) * stepX + cfg.gridOffsetX;
        updateCellX(cell, newCx, cfg.photoWidth);
      }
      lastRowSummary = `${k} photos (demi-pas symétrique)`;
    } else if (canContinuousShift && alignMode === "sym_spread") {
      // Répartition symétrique étirée sur toute la largeur de la ligne
      const startIdx = Math.floor((cap - k) / 2);
      const customStepX = k > 1 ? ((cols - 1) * stepX) / (k - 1) : 0;
      for (let i = 0; i < k; i++) {
        const cell = avail[startIdx + i];
        cell.active = true;
        cell.shiftedOdd = parityDiffers;
        const newCx = k > 1 ? (i - (k - 1) / 2) * customStepX + cfg.gridOffsetX : cfg.gridOffsetX;
        updateCellX(cell, newCx, cfg.photoWidth);
      }
      lastRowSummary = `${k} photos (étirées symétriques)`;
    } else {
      // Sélection sur les colonnes de la grille (avec symétrie aux bords si vide au centre)
      const indices = selectGridRowIndices(cap, k, alignMode);
      for (const idx of indices) {
        avail[idx].active = true;
      }
      lastRowSummary = `${k} photos sur grille`;
    }
  }

  // 3. Application des modifications manuelles (clic sur une case)
  const overrides = cfg.manualOverrides || {};
  for (const cell of cells) {
    if (Object.prototype.hasOwnProperty.call(overrides, cell.key)) {
      cell.active = Boolean(overrides[cell.key]);
      cell.manual = true;
    }
  }

  // 4. Vérification des débordements, numérotation et bornes
  let activeCount = 0;
  let outOfBoundsCount = 0;
  let encroachesMarginCount = 0;
  let overlapCenterActiveCount = 0;
  let minActiveX = Infinity, maxActiveX = -Infinity;
  let minActiveZ = Infinity, maxActiveZ = -Infinity;
  const activeCellsList = [];

  for (const cell of cells) {
    cell.outOfBoard =
      cell.minX < -cfg.boardWidth / 2 - 1e-4 ||
      cell.maxX > cfg.boardWidth / 2 + 1e-4 ||
      cell.minZ < -cfg.boardHeight / 2 - 1e-4 ||
      cell.maxZ > cfg.boardHeight / 2 + 1e-4;

    cell.encroachesMargin =
      cell.minX < zoneMinX - 1e-4 ||
      cell.maxX > zoneMaxX + 1e-4 ||
      cell.minZ < zoneMinZ - 1e-4 ||
      cell.maxZ > zoneMaxZ + 1e-4;

    if (cell.active) {
      activeCount++;
      cell.photoIndex = activeCount;
      activeCellsList.push(cell);
      if (cell.outOfBoard) outOfBoundsCount++;
      if (cell.encroachesMargin) encroachesMarginCount++;
      if (cell.overlapsCenter) overlapCenterActiveCount++;
      if (cell.minX < minActiveX) minActiveX = cell.minX;
      if (cell.maxX > maxActiveX) maxActiveX = cell.maxX;
      if (cell.minZ < minActiveZ) minActiveZ = cell.minZ;
      if (cell.maxZ > maxActiveZ) maxActiveZ = cell.maxZ;
    }
  }

  if (activeCount === 0) {
    minActiveX = cfg.gridOffsetX - gridSpanX / 2;
    maxActiveX = cfg.gridOffsetX + gridSpanX / 2;
    minActiveZ = cfg.gridOffsetZ - gridSpanZ / 2;
    maxActiveZ = cfg.gridOffsetZ + gridSpanZ / 2;
  }

  const marginLeft = minActiveX - (-cfg.boardWidth / 2);
  const marginRight = (cfg.boardWidth / 2) - maxActiveX;
  const marginTop = (cfg.boardHeight / 2) - maxActiveZ;
  const marginBottom = minActiveZ - (-cfg.boardHeight / 2);

  const centerOutOfBoard =
    cfg.centerX - cfg.centerWidth / 2 < -cfg.boardWidth / 2 ||
    cfg.centerX + cfg.centerWidth / 2 > cfg.boardWidth / 2 ||
    cfg.centerZ - cfg.centerHeight / 2 < -cfg.boardHeight / 2 ||
    cfg.centerZ + cfg.centerHeight / 2 > cfg.boardHeight / 2;

  // 5. Contrôle mathématique de la symétrie Gauche/Droite par rapport à X = 0
  const symmetryCheck = evaluateSymmetry(cfg, activeCellsList);

  return {
    outerWidth,
    outerHeight,
    outerDiag,
    zoneMinX,
    zoneMaxX,
    zoneMinZ,
    zoneMaxZ,
    mt,
    mb,
    ml,
    mr,
    stepX,
    stepZ,
    cols,
    rows,
    gridSpanX,
    gridSpanZ,
    exclMinX,
    exclMaxX,
    exclMinZ,
    exclMaxZ,
    cells,
    excludedCount,
    totalAvailable,
    activeCount,
    outOfBoundsCount,
    encroachesMarginCount,
    overlapCenterActiveCount,
    centerOutOfBoard,
    minActiveX,
    maxActiveX,
    minActiveZ,
    maxActiveZ,
    marginLeft,
    marginRight,
    marginTop,
    marginBottom,
    lastRowSummary,
    symmetryCheck
  };
}

function updateCellX(cell, newCx, photoWidth) {
  cell.cx = Number(newCx.toFixed(2));
  cell.minX = Number((newCx - photoWidth / 2).toFixed(2));
  cell.maxX = Number((newCx + photoWidth / 2).toFixed(2));
}

function selectGridRowIndices(totalSlots, countToPlace, alignMode) {
  const indices = [];
  if (countToPlace >= totalSlots) {
    for (let i = 0; i < totalSlots; i++) indices.push(i);
    return indices;
  }
  if (alignMode === "sym_gap_center") {
    // Partage moitié à gauche, moitié à droite (laisse le centre vide)
    const leftCount = Math.ceil(countToPlace / 2);
    const rightCount = Math.floor(countToPlace / 2);
    for (let i = 0; i < leftCount; i++) indices.push(i);
    for (let i = totalSlots - rightCount; i < totalSlots; i++) indices.push(i);
  } else {
    // Centré sur les cases de la grille
    const start = Math.floor((totalSlots - countToPlace) / 2);
    for (let i = 0; i < countToPlace; i++) {
      indices.push(start + i);
    }
  }
  return indices;
}

function evaluateSymmetry(cfg, activeCells) {
  if (Math.abs(cfg.centerX) > 0.1) {
    return { symmetric: false, reason: `Photo promo décalée (X=${cfg.centerX} mm)` };
  }
  if (Math.abs(cfg.gridOffsetX) > 0.1) {
    return { symmetric: false, reason: `Grille décalée (X=${cfg.gridOffsetX} mm)` };
  }
  let unsymCount = 0;
  for (const a of activeCells) {
    const hasMirror = activeCells.some(
      (b) => Math.abs(b.cz - a.cz) < 0.2 && Math.abs(b.cx - (-a.cx)) < 0.2
    );
    if (!hasMirror) unsymCount++;
  }
  if (unsymCount > 0) {
    return { symmetric: false, reason: `${unsymCount} photo(s) sans symétrique G/D` };
  }
  return { symmetric: true, reason: "100% Symétrique ✓" };
}

// Mise à jour des statistiques et de la bannière de diagnostic
function updateStatsUI(layout) {
  const fmt = (n) => Number(n).toFixed(1);
  const isOdd = layout.activeCount % 2 !== 0;

  const symEl = document.getElementById("statSymmetry");
  if (symEl) {
    symEl.textContent = layout.symmetryCheck.reason;
    symEl.style.color = layout.symmetryCheck.symmetric ? "var(--success)" : "var(--warning)";
  }

  document.getElementById("statOuterSize").textContent = `${fmt(layout.outerWidth)} × ${fmt(layout.outerHeight)} mm`;
  document.getElementById("statOuterDiag").textContent = `${fmt(layout.outerDiag)} mm (${(layout.outerDiag / 10).toFixed(1)} cm)`;
  document.getElementById("statInnerSize").textContent = `${fmt(state.boardWidth)} × ${fmt(state.boardHeight)} mm`;
  document.getElementById("statGridStep").textContent = `${fmt(layout.stepX)} × ${fmt(layout.stepZ)} mm`;
  document.getElementById("statAvailable").textContent = `${layout.totalAvailable} places (${layout.excludedCount} exclues)`;
  document.getElementById("statPlaced").textContent = `${layout.activeCount} / ${state.targetCount} (${isOdd ? "Impair" : "Pair"})`;
  document.getElementById("statLastRowInfo").textContent = layout.lastRowSummary;
  document.getElementById("statMarginsLR").textContent = `${fmt(layout.marginLeft)} / ${fmt(layout.marginRight)} mm`;
  document.getElementById("statMarginsTB").textContent = `${fmt(layout.marginTop)} / ${fmt(layout.marginBottom)} mm`;

  const banner = document.getElementById("statusBanner");
  banner.className = "status-banner";

  if (layout.outOfBoundsCount > 0 || layout.centerOutOfBoard) {
    banner.classList.add("status-err");
    banner.textContent = layout.centerOutOfBoard
      ? "Attention : La photo centrale dépasse du cadre intérieur !"
      : `Attention : ${layout.outOfBoundsCount} petite(s) photo(s) dépassent du cadre intérieur ! Réduisez l'écart ou la largeur des photos.`;
  } else if (layout.encroachesMarginCount > 0) {
    banner.classList.add("status-warn");
    banner.textContent = `Information : ${layout.encroachesMarginCount} photo(s) empiètent sur les marges de réservation définies (Haut, Bas, Gauche ou Droite). Ajustez le décalage de grille ou réduisez les marges.`;
  } else if (layout.overlapCenterActiveCount > 0) {
    banner.classList.add("status-warn");
    banner.textContent = `Attention : ${layout.overlapCenterActiveCount} case(s) forcée(s) manuellement chevauchent la zone centrale.`;
  } else if (layout.activeCount < state.targetCount) {
    banner.classList.add("status-warn");
    const manquent = state.targetCount - layout.activeCount;
    banner.textContent = `Capacité insuffisante : ${layout.activeCount} photos placées sur ${state.targetCount} (il manque ${manquent} place${manquent > 1 ? "s" : ""}). Cliquez sur "✨ Auto-Grille" ou ajoutez une ligne.`;
  } else if (!layout.symmetryCheck.symmetric) {
    banner.classList.add("status-warn");
    banner.textContent = `Asymétrie détectée : ${layout.symmetryCheck.reason}. Passez en mode "Symétrique centré" pour corriger.`;
  } else {
    banner.classList.add("status-ok");
    banner.textContent = `Configuration valide & 100% symétrique : ${layout.activeCount} petites photos (${isOdd ? "nombre impair" : "nombre pair"}) + 1 photo centrale.`;
  }
}

// Rendu SVG (Aperçu interactif ET export SVG propre)
function renderSVG(layout, forExport = false) {
  const pad = 190;
  const totalW = layout.outerWidth + pad * 2;
  const totalH = layout.outerHeight + pad * 2;

  const vbX = -totalW / 2 + (forExport ? 0 : viewState.panX);
  const vbY = -totalH / 2 + (forExport ? 0 : viewState.panY);
  const vbW = totalW / (forExport ? 1 : viewState.zoom);
  const vbH = totalH / (forExport ? 1 : viewState.zoom);

  const parts = [];

  parts.push(`
    <defs>
      <marker id="arrowStart" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 10 1 L 2 5 L 10 9 z" fill="#38bdf8" />
      </marker>
      <marker id="arrowEnd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
      </marker>
      <marker id="arrowWarnStart" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 10 1 L 2 5 L 10 9 z" fill="#fbbf24" />
      </marker>
      <marker id="arrowWarnEnd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#fbbf24" />
      </marker>
      <linearGradient id="frameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#475569" />
        <stop offset="100%" stop-color="#334155" />
      </linearGradient>
      <linearGradient id="promoGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#0284c7" />
        <stop offset="100%" stop-color="#1e3a8a" />
      </linearGradient>
    </defs>
  `);

  if (forExport) {
    parts.push(`<rect x="${-totalW / 2}" y="${-totalH / 2}" width="${totalW}" height="${totalH}" fill="#0f172a" />`);
  }

  // 1. Cadre extérieur
  const ow = layout.outerWidth;
  const oh = layout.outerHeight;
  const bw = state.boardWidth;
  const bh = state.boardHeight;
  const fb = state.frameBorder;

  if (fb > 0) {
    parts.push(`<rect x="${-ow / 2}" y="${-oh / 2}" width="${ow}" height="${fb}" fill="url(#frameGrad)" stroke="#64748b" stroke-width="2" />`);
    parts.push(`<rect x="${-ow / 2}" y="${bh / 2}" width="${ow}" height="${fb}" fill="url(#frameGrad)" stroke="#64748b" stroke-width="2" />`);
    parts.push(`<rect x="${-ow / 2}" y="${-oh / 2}" width="${fb}" height="${oh}" fill="url(#frameGrad)" stroke="#64748b" stroke-width="2" />`);
    parts.push(`<rect x="${bw / 2}" y="${-oh / 2}" width="${fb}" height="${oh}" fill="url(#frameGrad)" stroke="#64748b" stroke-width="2" />`);
  }

  // 2. Panneau de fond intérieur
  parts.push(`
    <rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}"
          fill="#111827" stroke="#94a3b8" stroke-width="2.5" />
  `);

  // 2b. Zones de réservation des marges intérieures (Titre haut, Slogan bas, marges G/D)
  if (viewState.showMargins) {
    const { mt, mb, ml, mr, zoneMinX, zoneMaxX, zoneMinZ, zoneMaxZ } = layout;

    // Bandeau supérieur (Titre)
    if (mt > 0) {
      parts.push(`
        <rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${mt}"
              fill="rgba(56, 189, 248, 0.05)" stroke="rgba(56, 189, 248, 0.35)"
              stroke-width="1.5" stroke-dasharray="6,4" pointer-events="none" />
        <text x="0" y="${-bh / 2 + 18}" text-anchor="middle" fill="#38bdf8"
              font-size="13" font-weight="600" letter-spacing="1" opacity="0.75" pointer-events="none">
          ZONE BANDEAU / TITRE &amp; CITATION (${Math.round(mt)} mm)
        </text>
      `);
    }

    // Marge inférieure
    if (mb > 0) {
      parts.push(`
        <rect x="${-bw / 2}" y="${bh / 2 - mb}" width="${bw}" height="${mb}"
              fill="rgba(167, 139, 250, 0.05)" stroke="rgba(167, 139, 250, 0.35)"
              stroke-width="1.5" stroke-dasharray="6,4" pointer-events="none" />
        <text x="0" y="${bh / 2 - mb + 18}" text-anchor="middle" fill="#a78bfa"
              font-size="13" font-weight="600" letter-spacing="1" opacity="0.75" pointer-events="none">
          MARGE BAS (${Math.round(mb)} mm)
        </text>
      `);
    }

    // Marges latérales (Gauche / Droite)
    if (ml > 0) {
      parts.push(`
        <rect x="${-bw / 2}" y="${-bh / 2 + mt}" width="${ml}" height="${Math.max(0, bh - mt - mb)}"
              fill="rgba(148, 163, 184, 0.03)" stroke="rgba(148, 163, 184, 0.2)"
              stroke-width="1" stroke-dasharray="4,4" pointer-events="none" />
      `);
    }
    if (mr > 0) {
      parts.push(`
        <rect x="${bw / 2 - mr}" y="${-bh / 2 + mt}" width="${mr}" height="${Math.max(0, bh - mt - mb)}"
              fill="rgba(148, 163, 184, 0.03)" stroke="rgba(148, 163, 184, 0.2)"
              stroke-width="1" stroke-dasharray="4,4" pointer-events="none" />
      `);
    }
  }

  // 3. Axes CAO (0,0) et axe de symétrie vertical
  if (viewState.showAxes) {
    parts.push(`
      <g opacity="0.45" pointer-events="none">
        <line x1="${-bw / 2}" y1="0" x2="${bw / 2}" y2="0" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="10,8" />
        <line x1="0" y1="${-oh / 2}" x2="0" y2="${oh / 2}" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="12,6" />
        <circle cx="0" cy="0" r="6" fill="none" stroke="#38bdf8" stroke-width="2" />
        <text x="10" y="-10" fill="#38bdf8" font-size="18" font-family="monospace">Axe Symétrie (0,0)</text>
      </g>
    `);
  }

  // 4. Texte d'en-tête (Bandeau supérieur) et citation juste en dessous
  const hasHeaderTitle = Boolean(state.headerTitle && state.headerTitle.trim() !== "");
  const hasQuote = Boolean(state.footerQuote && state.footerQuote.trim() !== "");
  if (hasHeaderTitle || hasQuote) {
    const topMargin = Math.max(layout.mt, layout.marginTop);
    if (hasHeaderTitle) {
      const titleY = hasQuote ? -bh / 2 + topMargin * 0.38 : -bh / 2 + topMargin / 2 + 5;
      const fontSize = hasQuote
        ? Math.min(72, Math.max(24, topMargin * 0.34))
        : Math.min(80, Math.max(24, topMargin * 0.42));
      parts.push(`
        <text x="0" y="${titleY}" text-anchor="middle" dominant-baseline="middle"
              fill="rgba(248, 250, 252, 0.85)" font-size="${fontSize}" font-weight="800"
              letter-spacing="6" pointer-events="none">${escapeXml(state.headerTitle)}</text>
      `);
    }

    if (hasQuote) {
      const quoteY = hasHeaderTitle ? -bh / 2 + topMargin * 0.76 : -bh / 2 + topMargin / 2 + 3;
      const quoteSize = hasHeaderTitle
        ? Math.min(32, Math.max(14, topMargin * 0.14))
        : Math.min(36, Math.max(16, topMargin * 0.22));
      parts.push(`
        <text x="0" y="${quoteY}" text-anchor="middle" dominant-baseline="middle"
              fill="rgba(186, 230, 253, 0.85)" font-size="${quoteSize}" font-style="italic"
              font-weight="500" letter-spacing="1" pointer-events="none">${escapeXml(state.footerQuote)}</text>
      `);
    }
  }

  // 5. Zone d'exclusion autour de la photo centrale
  const exclW = layout.exclMaxX - layout.exclMinX;
  const exclH = layout.exclMaxZ - layout.exclMinZ;
  const exclSvgX = layout.exclMinX;
  const exclSvgY = -layout.exclMaxZ;

  if (viewState.showExclusion && (state.centerMarginX > 0 || state.centerMarginZ > 0)) {
    parts.push(`
      <rect x="${exclSvgX}" y="${exclSvgY}" width="${exclW}" height="${exclH}"
            fill="rgba(245, 158, 11, 0.06)" stroke="#f59e0b" stroke-width="1.5"
            stroke-dasharray="8,6" rx="4" pointer-events="none" />
    `);
  }

  // 6. Petites photos d'identité
  for (const cell of layout.cells) {
    const x = cell.cx - state.photoWidth / 2;
    const y = -cell.cz - state.photoHeight / 2;

    if (cell.active) {
      let fill = "#1e293b";
      let stroke = "#38bdf8";
      if (cell.outOfBoard) {
        fill = "rgba(239, 68, 68, 0.35)";
        stroke = "#ef4444";
      } else if (cell.overlapsCenter) {
        fill = "rgba(245, 158, 11, 0.35)";
        stroke = "#f59e0b";
      } else if (cell.encroachesMargin) {
        fill = "rgba(245, 158, 11, 0.22)";
        stroke = "#f59e0b";
      } else if (cell.manual) {
        stroke = "#22c55e";
      } else if (cell.shiftedOdd) {
        // Mise en évidence subtile des lignes recentrées d'un demi-pas (nombre impair)
        stroke = "#a78bfa";
      }

      const headR = Math.min(state.photoWidth, state.photoHeight) * 0.16;
      const shoulderW = state.photoWidth * 0.56;

      parts.push(`
        <g class="grid-cell" data-key="${cell.key}" data-cx="${cell.cx}" data-cz="${cell.cz}"
           data-idx="${cell.photoIndex}" data-r="${cell.r + 1}" data-c="${cell.c + 1}"
           style="cursor: pointer;">
          <rect x="${x}" y="${y}" width="${state.photoWidth}" height="${state.photoHeight}"
                fill="${fill}" stroke="${stroke}" stroke-width="${cell.manual || cell.shiftedOdd ? 2.2 : 1.6}" rx="2" />
          <circle cx="${cell.cx}" cy="${-cell.cz - state.photoHeight * 0.08}" r="${headR}"
                  fill="rgba(148, 163, 184, 0.22)" pointer-events="none" />
          <path d="M ${cell.cx - shoulderW / 2} ${-cell.cz + state.photoHeight * 0.36}
                   Q ${cell.cx} ${-cell.cz + state.photoHeight * 0.08}
                     ${cell.cx + shoulderW / 2} ${-cell.cz + state.photoHeight * 0.36} Z"
                fill="rgba(148, 163, 184, 0.22)" pointer-events="none" />
          ${
            viewState.showNumbers
              ? `<text x="${cell.cx}" y="${-cell.cz + 4}" text-anchor="middle"
                       fill="#e2e8f0" font-size="${Math.min(16, state.photoWidth * 0.3)}"
                       font-weight="600" pointer-events="none">${cell.photoIndex}</text>`
              : ""
          }
        </g>
      `);
    } else if (!cell.shiftedOdd) {
      // Emplacement inactif (affiché uniquement si la ligne n'est pas en mode demi-pas décalé)
      const anyShiftedInRow = layout.cells.some((c) => c.r === cell.r && c.shiftedOdd);
      if (!anyShiftedInRow) {
        const ghostStroke = cell.overlapsCenter ? "rgba(245, 158, 11, 0.14)" : "rgba(148, 163, 184, 0.20)";
        parts.push(`
          <g class="grid-cell" data-key="${cell.key}" data-cx="${cell.cx}" data-cz="${cell.cz}"
             data-idx="Inactif" data-r="${cell.r + 1}" data-c="${cell.c + 1}"
             style="cursor: pointer;">
            <rect x="${x}" y="${y}" width="${state.photoWidth}" height="${state.photoHeight}"
                  fill="rgba(15, 23, 42, 0.22)" stroke="${ghostStroke}"
                  stroke-width="1" stroke-dasharray="4,4" rx="2" />
          </g>
        `);
      }
    }
  }

  // 7. Photo Centrale de Promotion
  const cxSvg = state.centerX - state.centerWidth / 2;
  const cySvg = -state.centerZ - state.centerHeight / 2;

  parts.push(`
    <g id="centerPromoGroup" style="cursor: move;">
      <rect x="${cxSvg}" y="${cySvg}" width="${state.centerWidth}" height="${state.centerHeight}"
            fill="url(#promoGrad)" stroke="${layout.centerOutOfBoard ? "#ef4444" : "#f8fafc"}"
            stroke-width="3" rx="4" />
      ${
        centerImageDataUrl
          ? `<image href="${centerImageDataUrl}" x="${cxSvg}" y="${cySvg}"
                    width="${state.centerWidth}" height="${state.centerHeight}"
                    preserveAspectRatio="xMidYMid slice" />`
          : ""
      }
      <text x="${state.centerX}" y="${-state.centerZ - 12}" text-anchor="middle"
            fill="#ffffff" font-size="22" font-weight="700" pointer-events="none">
        PHOTO DE PROMO
      </text>
      <text x="${state.centerX}" y="${-state.centerZ + 18}" text-anchor="middle"
            fill="#bae6fd" font-size="16" font-family="monospace" pointer-events="none">
        ${state.centerWidth} × ${state.centerHeight} mm (X:${state.centerX}, Z:${state.centerZ})
      </text>
    </g>
  `);

  // 8. Cotations (Dimensions en mm + Diagonale)
  if (viewState.showDims) {
    parts.push(drawDimensionLine(
      -bw / 2, -oh / 2 - 35,
      bw / 2, -oh / 2 - 35,
      `Fond int. : ${Number(state.boardWidth.toFixed(1))} mm`
    ));
    if (fb > 0) {
      parts.push(drawDimensionLine(
        -ow / 2, -oh / 2 - 90,
        ow / 2, -oh / 2 - 90,
        `Largeur hors-tout : ${Number(ow.toFixed(1))} mm (Diag: ${Number(layout.outerDiag.toFixed(0))} mm)`
      ));
    }
    parts.push(drawDimensionLine(
      -ow / 2 - 40, -bh / 2,
      -ow / 2 - 40, bh / 2,
      `Fond int. : ${Number(state.boardHeight.toFixed(1))} mm`,
      true
    ));
    if (fb > 0) {
      parts.push(drawDimensionLine(
        -ow / 2 - 95, -oh / 2,
        -ow / 2 - 95, oh / 2,
        `Hauteur hors-tout : ${Number(oh.toFixed(1))} mm`,
        true
      ));
    }
    if (layout.marginTop > 15) {
      parts.push(drawDimensionLine(
        bw / 2 + fb + 35, -bh / 2,
        bw / 2 + fb + 35, -layout.maxActiveZ,
        `Marge Haut : ${Number(layout.marginTop.toFixed(1))} mm`,
        true,
        "#fbbf24"
      ));
    }
    if (layout.marginBottom > 15) {
      parts.push(drawDimensionLine(
        bw / 2 + fb + 35, -layout.minActiveZ,
        bw / 2 + fb + 35, bh / 2,
        `Marge Bas : ${Number(layout.marginBottom.toFixed(1))} mm`,
        true,
        "#fbbf24"
      ));
    }
  }

  const viewBoxAttr = `${vbX} ${vbY} ${vbW} ${vbH}`;
  if (!forExport) {
    svgEl.setAttribute("viewBox", viewBoxAttr);
    svgEl.innerHTML = parts.join("\n");
    attachSvgInteractions();
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-totalW / 2} ${-totalH / 2} ${totalW} ${totalH}" width="${totalW}mm" height="${totalH}mm">
${parts.join("\n")}
</svg>`;
}

function drawDimensionLine(x1, y1, x2, y2, label, vertical = false, color = "#38bdf8") {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const mStart = color === "#fbbf24" ? "url(#arrowWarnStart)" : "url(#arrowStart)";
  const mEnd = color === "#fbbf24" ? "url(#arrowWarnEnd)" : "url(#arrowEnd)";

  const transform = vertical ? `transform="rotate(-90 ${mx} ${my})"` : "";
  return `
    <g pointer-events="none">
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="${color}" stroke-width="2"
            marker-start="${mStart}" marker-end="${mEnd}" />
      <text x="${mx}" y="${my - 10}" text-anchor="middle"
            fill="${color}" font-size="22" font-weight="600"
            font-family="sans-serif" ${transform}>${escapeXml(label)}</text>
    </g>
  `;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Interactions sur le SVG (clic sur une case avec option miroir symétrique, survol, drag photo centrale)
let isDraggingCenter = false;
let isPanning = false;
let dragStartMouse = { x: 0, y: 0 };
let dragStartValue = { x: 0, y: 0 };

function attachSvgInteractions() {
  const cellGroups = svgEl.querySelectorAll(".grid-cell");
  cellGroups.forEach((g) => {
    g.addEventListener("mouseenter", () => {
      const idx = g.getAttribute("data-idx");
      const r = g.getAttribute("data-r");
      const c = g.getAttribute("data-c");
      const cx = g.getAttribute("data-cx");
      const cz = g.getAttribute("data-cz");
      tooltipEl.textContent = `Photo #${idx} | Ligne ${r}, Col ${c} | Centre CAO : X = ${cx} mm, Z = ${cz} mm | Format : ${state.photoWidth}×${state.photoHeight} mm`;
    });

    g.addEventListener("click", (e) => {
      e.stopPropagation();
      const key = g.getAttribute("data-key");
      const cell = lastComputedLayout.cells.find((item) => item.key === key);
      if (!cell) return;
      const newVal = !cell.active;
      state.manualOverrides[key] = newVal;

      // Si le clic symétrique (miroir G/D) est activé, on bascule aussi la case symétrique
      if (viewState.mirrorClick) {
        const mirrorCol = lastComputedLayout.cols - 1 - cell.c;
        const mirrorKey = `${cell.r},${mirrorCol}`;
        state.manualOverrides[mirrorKey] = newVal;
      }

      updateResetOverridesBtn();
      refreshAll();
    });
  });

  const centerGroup = document.getElementById("centerPromoGroup");
  if (centerGroup) {
    centerGroup.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      isDraggingCenter = true;
      dragStartMouse = { x: e.clientX, y: e.clientY };
      dragStartValue = { x: state.centerX, y: state.centerZ };
    });
  }
}

function screenDeltaToMm(dxPx, dyPx) {
  const vb = svgEl.viewBox.baseVal;
  const rect = svgEl.getBoundingClientRect();
  const scaleX = vb.width / Math.max(1, rect.width);
  const scaleY = vb.height / Math.max(1, rect.height);
  return {
    dX: dxPx * scaleX,
    dY: dyPx * scaleY
  };
}

canvasWrapper.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || isDraggingCenter) return;
  isPanning = true;
  dragStartMouse = { x: e.clientX, y: e.clientY };
  dragStartValue = { x: viewState.panX, y: viewState.panY };
});

window.addEventListener("mousemove", (e) => {
  if (isDraggingCenter) {
    const { dX, dY } = screenDeltaToMm(
      e.clientX - dragStartMouse.x,
      e.clientY - dragStartMouse.y
    );
    let nextX = Math.round((dragStartValue.x + dX) / 5) * 5;
    // Aimantation douce sur X = 0 pour faciliter la symétrie
    if (Math.abs(nextX) <= 10) nextX = 0;
    state.centerX = nextX;
    state.centerZ = Math.round((dragStartValue.y - dY) / 5) * 5;
    document.getElementById("centerX").value = state.centerX;
    document.getElementById("centerZ").value = state.centerZ;
    refreshAll();
  } else if (isPanning) {
    const { dX, dY } = screenDeltaToMm(
      e.clientX - dragStartMouse.x,
      e.clientY - dragStartMouse.y
    );
    viewState.panX = dragStartValue.x - dX;
    viewState.panY = dragStartValue.y - dY;
    refreshAll();
  }
});

window.addEventListener("mouseup", () => {
  isDraggingCenter = false;
  isPanning = false;
});

canvasWrapper.addEventListener("wheel", (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  setZoom(viewState.zoom * factor);
}, { passive: false });

function setZoom(newZoom) {
  viewState.zoom = Math.min(6.0, Math.max(0.3, newZoom));
  document.getElementById("zoomLabel").textContent = `${Math.round(viewState.zoom * 100)}%`;
  refreshAll();
}

// Auto-Grille : Trouve la meilleure grille symétrique pour le nombre de photos (pair ou impair)
// en tenant compte des marges intérieures (Titre, Slogan, marges latérales)
function autoFitGrid() {
  const target = Math.max(1, Math.round(state.targetCount));
  const mt = Math.max(0, Number(state.innerMarginTop) || 0);
  const mb = Math.max(0, Number(state.innerMarginBottom) || 0);
  const ml = Math.max(0, Number(state.innerMarginLeft) || 0);
  const mr = Math.max(0, Number(state.innerMarginRight) || 0);

  const usableW = state.boardWidth - ml - mr;
  const usableH = state.boardHeight - mt - mb;

  let bestCandidate = null;

  for (let cols = 4; cols <= 35; cols++) {
    const maxGapX = (usableW - cols * state.photoWidth) / Math.max(1, cols - 1);
    if (maxGapX < 4) continue;
    const gapX = Math.min(35, Math.max(6, Math.round(maxGapX)));

    for (let rows = 4; rows <= 45; rows++) {
      const maxGapZ = (usableH - rows * state.photoHeight) / Math.max(1, rows - 1);
      if (maxGapZ < 4) continue;
      const gapZ = Math.min(35, Math.max(6, Math.round(maxGapZ)));

      // Centrage vertical de la grille dans la zone disponible entre marge haut et marge bas
      // Le centre de la zone disponible est à: Z_center = ( (bh/2 - mt) + (-bh/2 + mb) ) / 2 = (mb - mt) / 2
      const idealOffsetZ = (mb - mt) / 2;

      const candidateCfg = {
        ...state,
        centerX: 0,
        gridOffsetX: 0,
        gridOffsetZ: Math.round(idealOffsetZ),
        gridCols: cols,
        gridRows: rows,
        gapX,
        gapZ,
        manualOverrides: {}
      };
      const sim = computeLayout(candidateCfg);
      if (sim.totalAvailable >= target && sim.outOfBoundsCount === 0 && sim.encroachesMarginCount === 0 && sim.symmetryCheck.symmetric) {
        const leftover = sim.totalAvailable - target;
        const aspectDiff = Math.abs(gapX - gapZ);
        // Privilégier le moins de places vides possible et un écart X/Z équilibré
        const score = leftover * 12 + aspectDiff;
        if (!bestCandidate || score < bestCandidate.score) {
          bestCandidate = { cols, rows, gapX, gapZ, gridOffsetZ: Math.round(idealOffsetZ), score };
        }
      }
    }
  }

  if (bestCandidate) {
    state.centerX = 0;
    state.gridOffsetX = 0;
    state.gridOffsetZ = bestCandidate.gridOffsetZ;
    state.gridCols = bestCandidate.cols;
    state.gridRows = bestCandidate.rows;
    state.gapX = bestCandidate.gapX;
    state.gapZ = bestCandidate.gapZ;
    state.manualOverrides = {};
    syncInputsFromState();
    refreshAll();
  } else {
    alert("Impossible de faire rentrer ce nombre de photos avec ces marges et dimensions. Essayez de réduire la taille des photos ou les marges.");
  }
}

// Exports : JSON, CSV, SVG, et STEP 3D (ISO-10303-21)
function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportCSV() {
  const layout = lastComputedLayout;
  const lines = [
    "ID;Type;Ligne;Colonne;Centre_X_mm;Centre_Z_mm;Largeur_mm;Hauteur_mm;Min_X_mm;Max_X_mm;Min_Z_mm;Max_Z_mm"
  ];

  lines.push(
    `FOND;Support_Interieur;0;0;0;0;${state.boardWidth};${state.boardHeight};${-state.boardWidth / 2};${state.boardWidth / 2};${-state.boardHeight / 2};${state.boardHeight / 2}`
  );
  lines.push(
    `PROMO;Photo_Centrale;0;0;${state.centerX};${state.centerZ};${state.centerWidth};${state.centerHeight};${state.centerX - state.centerWidth / 2};${state.centerX + state.centerWidth / 2};${state.centerZ - state.centerHeight / 2};${state.centerZ + state.centerHeight / 2}`
  );

  for (const cell of layout.cells) {
    if (!cell.active) continue;
    lines.push(
      `PHOTO_${cell.photoIndex};Petite_Photo;${cell.r + 1};${cell.c + 1};${cell.cx};${cell.cz};${state.photoWidth};${state.photoHeight};${cell.minX};${cell.maxX};${cell.minZ};${cell.maxZ}`
    );
  }

  downloadBlob(lines.join("\r\n"), "positions_zaproms.csv", "text/csv;charset=utf-8");
}

function exportSTEP() {
  const layout = lastComputedLayout;
  const boxes = [];

  boxes.push({
    name: "Fond_Interieur",
    x0: -state.boardWidth / 2, x1: state.boardWidth / 2,
    y0: -state.boardDepth, y1: 0,
    z0: -state.boardHeight / 2, z1: state.boardHeight / 2
  });

  const ow = layout.outerWidth;
  const oh = layout.outerHeight;
  const bw = state.boardWidth;
  const bh = state.boardHeight;
  const fb = state.frameBorder;
  const fd = state.frameDepth;

  if (fb > 0) {
    boxes.push({ name: "Cadre_Bas", x0: -ow / 2, x1: ow / 2, y0: -fd, y1: 0, z0: -oh / 2, z1: -bh / 2 });
    boxes.push({ name: "Cadre_Haut", x0: -ow / 2, x1: ow / 2, y0: -fd, y1: 0, z0: bh / 2, z1: oh / 2 });
    boxes.push({ name: "Cadre_Droit", x0: bw / 2, x1: ow / 2, y0: -fd, y1: 0, z0: -oh / 2, z1: oh / 2 });
    boxes.push({ name: "Cadre_Gauche", x0: -ow / 2, x1: -bw / 2, y0: -fd, y1: 0, z0: -oh / 2, z1: oh / 2 });
  }

  const py0 = -(state.boardDepth + 1.0);
  const py1 = -state.boardDepth;

  boxes.push({
    name: "Photo_Promo_Centrale",
    x0: state.centerX - state.centerWidth / 2,
    x1: state.centerX + state.centerWidth / 2,
    y0: py0,
    y1: py1,
    z0: state.centerZ - state.centerHeight / 2,
    z1: state.centerZ + state.centerHeight / 2
  });

  for (const cell of layout.cells) {
    if (!cell.active) continue;
    boxes.push({
      name: `Photo_${cell.photoIndex}`,
      x0: cell.minX,
      x1: cell.maxX,
      y0: py0,
      y1: py1,
      z0: cell.minZ,
      z1: cell.maxZ
    });
  }

  const stepContent = buildStepFileFromBoxes(boxes);
  downloadBlob(stepContent, "zaproms_config.step", "application/step");
}

function buildStepFileFromBoxes(boxes) {
  let id = 10;
  const lines = [];
  const add = (expr) => {
    const cur = id++;
    lines.push(`#${cur}=${expr};`);
    return cur;
  };

  const appCtx = add("APPLICATION_CONTEXT('automotive_design')");
  add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2009,#${appCtx})`);
  const prodCtx = add(`PRODUCT_CONTEXT('',#${appCtx},'mechanical')`);
  const product = add(`PRODUCT('zaproms_config','zaproms_config','',(#${prodCtx}))`);
  const pdf = add(`PRODUCT_DEFINITION_FORMATION('',$,#${product})`);
  const pdCtx = add(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appCtx},'design')`);
  const prodDef = add(`PRODUCT_DEFINITION('design','',#${pdf},#${pdCtx})`);
  const pds = add(`PRODUCT_DEFINITION_SHAPE('',$,#${prodDef})`);

  const lenUnit = add("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))");
  const angUnit = add("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))");
  const solidAngUnit = add("(NAMED_UNIT(*)SOLID_ANGLE_UNIT()SI_UNIT($,.STERADIAN.))");
  const uncert = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.01),#${lenUnit},'distance_accuracy_value','confusion accuracy')`);
  const geomCtx = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${uncert}))GLOBAL_UNIT_ASSIGNED_CONTEXT((#${lenUnit},#${angUnit},#${solidAngUnit}))REPRESENTATION_CONTEXT('','3D'))`);

  const originPt = add("CARTESIAN_POINT('',(0.,0.,0.))");
  const dirX = add("DIRECTION('',(1.,0.,0.))");
  const dirY = add("DIRECTION('',(0.,1.,0.))");
  const dirZ = add("DIRECTION('',(0.,0.,1.))");
  const dirNX = add("DIRECTION('',(-1.,0.,0.))");
  const dirNY = add("DIRECTION('',(0.,-1.,0.))");
  const dirNZ = add("DIRECTION('',(0.,0.,-1.))");
  const rootAxis = add(`AXIS2_PLACEMENT_3D('',#${originPt},#${dirZ},#${dirX})`);

  const solidIds = [rootAxis];

  for (const b of boxes) {
    const f = (n) => Number(n).toFixed(3);
    const v000 = add(`CARTESIAN_POINT('',(${f(b.x0)},${f(b.y0)},${f(b.z0)}))`);
    const v100 = add(`CARTESIAN_POINT('',(${f(b.x1)},${f(b.y0)},${f(b.z0)}))`);
    const v110 = add(`CARTESIAN_POINT('',(${f(b.x1)},${f(b.y1)},${f(b.z0)}))`);
    const v010 = add(`CARTESIAN_POINT('',(${f(b.x0)},${f(b.y1)},${f(b.z0)}))`);
    const v001 = add(`CARTESIAN_POINT('',(${f(b.x0)},${f(b.y0)},${f(b.z1)}))`);
    const v101 = add(`CARTESIAN_POINT('',(${f(b.x1)},${f(b.y0)},${f(b.z1)}))`);
    const v111 = add(`CARTESIAN_POINT('',(${f(b.x1)},${f(b.y1)},${f(b.z1)}))`);
    const v011 = add(`CARTESIAN_POINT('',(${f(b.x0)},${f(b.y1)},${f(b.z1)}))`);

    const makeFace = (pts, normDir, refDir) => {
      const poly = add(`POLY_LOOP('',(${pts.map((p) => `#${p}`).join(",")}))`);
      const bound = add(`FACE_OUTER_BOUND('',#${poly},.T.)`);
      const ax = add(`AXIS2_PLACEMENT_3D('',#${pts[0]},#${normDir},#${refDir})`);
      const pl = add(`PLANE('',#${ax})`);
      return add(`ADVANCED_FACE('',(#${bound}),#${pl},.T.)`);
    };

    const fBot = makeFace([v000, v010, v110, v100], dirNZ, dirX);
    const fTop = makeFace([v001, v101, v111, v011], dirZ, dirX);
    const fFront = makeFace([v000, v100, v101, v001], dirNY, dirX);
    const fBack = makeFace([v110, v010, v011, v111], dirY, dirNX);
    const fLeft = makeFace([v010, v000, v001, v011], dirNX, dirNY);
    const fRight = makeFace([v100, v110, v111, v101], dirX, dirY);

    const shell = add(`CLOSED_SHELL('',(#${fBot},#${fTop},#${fFront},#${fBack},#${fLeft},#${fRight}))`);
    const brep = add(`MANIFOLD_SOLID_BREP('${b.name}',#${shell})`);
    solidIds.push(brep);
  }

  const shapeRep = add(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${solidIds.map((s) => `#${s}`).join(",")}),#${geomCtx})`);
  add(`SHAPE_DEFINITION_REPRESENTATION(#${pds},#${shapeRep})`);

  return `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Trombinoscope Geant Zaproms'),'2;1');
FILE_NAME('zaproms_config.step','${new Date().toISOString()}',(''),(''),'Zaproms Configurator','','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 3 1 1 }'));
ENDSEC;
DATA;
${lines.join("\n")}
ENDSEC;
END-ISO-10303-21;
`;
}

// Rafraîchissement global
function refreshAll() {
  lastComputedLayout = computeLayout(state);
  updateStatsUI(lastComputedLayout);
  renderSVG(lastComputedLayout, false);
}

// Branchement des événements UI
for (const id of INPUT_IDS) {
  const el = document.getElementById(id);
  if (!el) continue;
  el.addEventListener("input", () => {
    readStateFromInputs(id);
    refreshAll();
  });
}

document.getElementById("useDiagConstraint").addEventListener("change", () => {
  readStateFromInputs("useDiagConstraint");
  refreshAll();
});

document.getElementById("btnCountMinus").addEventListener("click", () => {
  state.targetCount = Math.max(1, Math.round(state.targetCount) - 1);
  syncInputsFromState();
  refreshAll();
});

document.getElementById("btnCountPlus").addEventListener("click", () => {
  state.targetCount = Math.round(state.targetCount) + 1;
  syncInputsFromState();
  refreshAll();
});

document.getElementById("btnPresetStep").addEventListener("click", () => {
  state = JSON.parse(JSON.stringify(STEP_PRESET));
  syncInputsFromState();
  refreshAll();
});

document.getElementById("btnPresetReadme").addEventListener("click", () => {
  state = JSON.parse(JSON.stringify(README_PRESET));
  applyDiagonalConstraintFromOuter();
  syncInputsFromState();
  refreshAll();
});

document.getElementById("btnCenterPromo").addEventListener("click", () => {
  state.centerX = 0;
  state.gridOffsetX = 0;
  syncInputsFromState();
  refreshAll();
});

const btnCenterMargins = document.getElementById("btnCenterMargins");
if (btnCenterMargins) {
  btnCenterMargins.addEventListener("click", () => {
    // Équilibrer les marges latérales à la moyenne
    const avgSide = Math.round(((Number(state.innerMarginLeft) || 0) + (Number(state.innerMarginRight) || 0)) / 2);
    state.innerMarginLeft = avgSide;
    state.innerMarginRight = avgSide;
    syncInputsFromState();
    refreshAll();
  });
}

document.getElementById("btnAutoFit").addEventListener("click", autoFitGrid);

document.getElementById("btnResetOverrides").addEventListener("click", () => {
  state.manualOverrides = {};
  updateResetOverridesBtn();
  refreshAll();
});

document.getElementById("chkMirrorClick").addEventListener("change", (e) => {
  viewState.mirrorClick = e.target.checked;
});

const chkShowMarginGuides = document.getElementById("chkShowMarginGuides");
if (chkShowMarginGuides) {
  chkShowMarginGuides.addEventListener("change", (e) => {
    viewState.showMargins = e.target.checked;
    const toolbarChk = document.getElementById("chkShowMarginsToolbar");
    if (toolbarChk) toolbarChk.checked = e.target.checked;
    refreshAll();
  });
}

const chkShowMarginsToolbar = document.getElementById("chkShowMarginsToolbar");
if (chkShowMarginsToolbar) {
  chkShowMarginsToolbar.addEventListener("change", (e) => {
    viewState.showMargins = e.target.checked;
    if (chkShowMarginGuides) chkShowMarginGuides.checked = e.target.checked;
    refreshAll();
  });
}

document.getElementById("chkShowDims").addEventListener("change", (e) => {
  viewState.showDims = e.target.checked;
  refreshAll();
});
document.getElementById("chkShowAxes").addEventListener("change", (e) => {
  viewState.showAxes = e.target.checked;
  refreshAll();
});
document.getElementById("chkShowNumbers").addEventListener("change", (e) => {
  viewState.showNumbers = e.target.checked;
  refreshAll();
});
document.getElementById("chkShowExclusion").addEventListener("change", (e) => {
  viewState.showExclusion = e.target.checked;
  refreshAll();
});

document.getElementById("btnZoomIn").addEventListener("click", () => setZoom(viewState.zoom * 1.2));
document.getElementById("btnZoomOut").addEventListener("click", () => setZoom(viewState.zoom / 1.2));
document.getElementById("btnZoomFit").addEventListener("click", () => {
  viewState.zoom = 1.0;
  viewState.panX = 0;
  viewState.panY = 0;
  document.getElementById("zoomLabel").textContent = "100%";
  refreshAll();
});

document.getElementById("inputCenterImg").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    centerImageDataUrl = reader.result;
    refreshAll();
  };
  reader.readAsDataURL(file);
});

document.getElementById("btnSaveJson").addEventListener("click", () => {
  const payload = JSON.stringify(state, null, 2);
  downloadBlob(payload, "configuration_zaproms.json", "application/json");
});

document.getElementById("btnLoadJson").addEventListener("click", () => {
  document.getElementById("inputJsonFile").click();
});

document.getElementById("inputJsonFile").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      state = { ...JSON.parse(JSON.stringify(STEP_PRESET)), ...parsed };
      if (!state.manualOverrides) state.manualOverrides = {};
      syncInputsFromState();
      refreshAll();
    } catch (err) {
      alert("Fichier JSON invalide : " + err.message);
    }
  };
  reader.readAsText(file);
});

document.getElementById("btnExportCsv").addEventListener("click", exportCSV);
document.getElementById("btnExportSvg").addEventListener("click", () => {
  const svgString = renderSVG(lastComputedLayout, true);
  downloadBlob(svgString, "plan_zaproms.svg", "image/svg+xml;charset=utf-8");
});
document.getElementById("btnExportStep").addEventListener("click", exportSTEP);

// Démarrage initial
syncInputsFromState();
refreshAll();
