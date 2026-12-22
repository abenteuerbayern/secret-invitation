(function () {
  const STORE = "illuminaten_einladung_v3";
  const FINALE = "illuminaten_finale_v3";
  const SNAP = 28;

  const CLUES = {
    1: {
      word: "SECRET",
      answers: ["secret", "a secret", "the secret", "secrets"],
      hint: "It is something you are not meant to know yet. The word starts with S.",
    },
    2: {
      word: "ILLUMINATI",
      answers: [
        "illuminati",
        "the illuminati",
        "illuminaten",
        "die illuminaten",
        "illuminatenorden",
      ],
      hint: "The name starts with I. The order was banned in Bavaria in the 18th century.",
    },
    3: {
      word: "DOOR",
      answers: ["door", "the door", "a door", "doors"],
      hint: "It has a handle. It stays shut until someone opens it.",
    },
    4: {
      word: "INGOLSTADT",
      answers: ["ingolstadt"],
      hint: "Mary Shelley's student went to university in this Bavarian city on the Danube.",
    },
  };

  const NEIGHBORS = {
    1: [2, 3, 4],
    2: [1, 4, 5],
    3: [1, 4],
    4: [1, 2, 3, 5],
    5: [2, 4],
  };

  function normalize(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function readStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE) || "{}");
    } catch (err) {
      return {};
    }
  }

  function writeStore(data) {
    localStorage.setItem(STORE, JSON.stringify(data));
  }

  function setFeedback(el, text, kind) {
    if (!el) return;
    el.textContent = text;
    el.className = "feedback" + (kind ? " " + kind : "");
  }

  function initPerson() {
    const person = Number(document.body.dataset.person || 0);
    const clue = CLUES[person];
    const form = document.getElementById("answer-form");
    if (!person) return;

    const store = readStore();
    const solvedBox = document.getElementById("solved");
    const wordEl = document.getElementById("codeword");

    function showSolved() {
      if (solvedBox) solvedBox.hidden = false;
      if (wordEl && clue) wordEl.textContent = clue.word;
      if (form) form.hidden = true;
    }

    if (!clue) return;

    if (store["solved" + person]) showSolved();

    if (!form) return;
    const input = document.getElementById("answer");
    const feedback = document.getElementById("feedback");
    let misses = Number(store["misses" + person] || 0);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const guess = normalize(input.value);
      if (!guess) {
        setFeedback(feedback, "Write an answer first.", "bad");
        return;
      }
      const ok = clue.answers.some(function (answer) {
        return normalize(answer) === guess;
      });
      if (ok) {
        store["solved" + person] = true;
        writeStore(store);
        setFeedback(feedback, "That word is yours.", "good");
        showSolved();
        return;
      }
      misses += 1;
      store["misses" + person] = misses;
      writeStore(store);
      if (misses >= 2) {
        setFeedback(feedback, "Not yet. Hint: " + clue.hint, "bad");
      } else {
        setFeedback(feedback, "Not yet. Read the clue once more.", "bad");
      }
    });
  }

  function wordsMatch(values) {
    return [1, 2, 3, 4].every(function (n) {
      const guess = normalize(values[n - 1]);
      return CLUES[n].answers.some(function (answer) {
        return normalize(answer) === guess;
      });
    });
  }

  function initTogether() {
    const form = document.getElementById("words-form");
    const puzzle = document.getElementById("puzzle-stage");
    const feedback = document.getElementById("feedback");
    if (!form || !puzzle) return;

    const store = readStore();
    if (store.wordsOk) {
      form.hidden = true;
      puzzle.hidden = false;
      setupBoard();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const values = [1, 2, 3, 4].map(function (n) {
        return document.getElementById("word-" + n).value;
      });
      if (wordsMatch(values)) {
        store.wordsOk = true;
        writeStore(store);
        form.hidden = true;
        puzzle.hidden = false;
        setFeedback(feedback, "", "");
        setupBoard();
        puzzle.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        setFeedback(feedback, "Those four words do not fit yet. Put them in trail order.", "bad");
      }
    });
  }

  function setupBoard() {
    const table = document.getElementById("jigsaw");
    const board = document.getElementById("board");
    const tray = document.getElementById("tray");
    const done = document.getElementById("puzzle-done");
    const status = document.getElementById("board-status");
    if (!table || !board || !tray || table.dataset.ready) return;
    table.dataset.ready = "1";

    fetch("assets/puzzle-layout.json")
      .then(function (res) {
        if (!res.ok) throw new Error("layout");
        return res.json();
      })
      .then(function (layout) {
        startJigsaw(layout, table, board, tray, done, status);
      })
      .catch(function () {
        if (status) status.textContent = "The pieces could not be laid out. Reload the page.";
      });
  }

  function startJigsaw(layout, table, board, tray, done, status) {
    const store = readStore();
    const saved = store.jigsaw || {};
    const pieces = layout.pieces.map(function (spec) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "jigsaw-piece";
      el.dataset.piece = String(spec.id);
      el.setAttribute("aria-label", "Puzzle piece " + spec.id);
      const img = document.createElement("img");
      img.src = spec.src;
      img.alt = "";
      img.draggable = false;
      el.appendChild(img);
      table.appendChild(el);
      const prior = saved[spec.id] || {};
      return {
        id: spec.id,
        spec: spec,
        el: el,
        x: 0,
        y: 0,
        locked: Boolean(prior.locked),
        moved: Boolean(prior.moved),
        nx: typeof prior.nx === "number" ? prior.nx : null,
        ny: typeof prior.ny === "number" ? prior.ny : null,
        group: spec.id,
      };
    });

    if (store.puzzleOk) {
      pieces.forEach(function (piece) {
        piece.locked = true;
        piece.moved = true;
      });
    }

    let drag = null;

    function byId(id) {
      return pieces.find(function (piece) {
        return piece.id === id;
      });
    }

    function groupOf(id) {
      const root = byId(id).group;
      return pieces.filter(function (piece) {
        return piece.group === root;
      });
    }

    function metrics() {
      const tableBox = table.getBoundingClientRect();
      const boardBox = board.getBoundingClientRect();
      return {
        scale: boardBox.width / layout.boardWidth,
        boardLeft: boardBox.left - tableBox.left,
        boardTop: boardBox.top - tableBox.top,
        boardWidth: boardBox.width,
        boardHeight: boardBox.height,
        tableWidth: tableBox.width,
        tableHeight: Math.max(tableBox.height, 1),
      };
    }

    function homeOf(piece, m) {
      return {
        x: m.boardLeft + piece.spec.x * m.scale,
        y: m.boardTop + piece.spec.y * m.scale,
      };
    }

    function trayScale(m) {
      const tallest = Math.max.apply(null, pieces.map(function (piece) {
        return piece.spec.h;
      }));
      return Math.min(m.scale, 128 / tallest);
    }

    function pieceScale(piece, m) {
      return piece.locked || piece.moved ? m.scale : trayScale(m);
    }

    function placeEl(piece, m) {
      const scale = pieceScale(piece, m);
      piece.el.style.width = piece.spec.w * scale + "px";
      piece.el.style.height = piece.spec.h * scale + "px";
      piece.el.style.transform = "translate(" + piece.x + "px, " + piece.y + "px)";
      piece.el.classList.toggle("locked", piece.locked);
      piece.el.classList.toggle("dragging", Boolean(drag && drag.ids.indexOf(piece.id) !== -1));
      piece.el.style.zIndex = piece.locked ? "2" : drag && drag.ids.indexOf(piece.id) !== -1 ? "8" : "4";
    }

    function save() {
      const m = metrics();
      const next = {};
      pieces.forEach(function (piece) {
        next[piece.id] = {
          nx: piece.x / m.tableWidth,
          ny: piece.y / m.tableHeight,
          locked: piece.locked,
          moved: piece.moved,
        };
      });
      store.jigsaw = next;
      writeStore(store);
    }

    function finishIfReady() {
      const complete = pieces.every(function (piece) {
        return piece.locked;
      });
      if (complete) {
        store.puzzleOk = true;
        writeStore(store);
        localStorage.setItem(FINALE, "open");
        if (done) done.hidden = false;
        if (status) status.textContent = "The picture is whole. The eye looks back.";
      } else if (status) {
        const count = pieces.filter(function (piece) {
          return piece.locked;
        }).length;
        status.textContent = count
          ? count + " of 5 pieces have clicked in."
          : "Drag a piece. If it fits, it clicks into place.";
      }
    }

    function layoutTray(m) {
      const loose = pieces.filter(function (piece) {
        return !piece.locked && !piece.moved;
      });
      const order = [4, 1, 5, 2, 3];
      loose.sort(function (a, b) {
        return order.indexOf(a.id) - order.indexOf(b.id);
      });
      const trayTop = m.boardTop + m.boardHeight + 16;
      const gap = 10;
      const scale = trayScale(m);
      let x = 8;
      let y = trayTop;
      let rowH = 0;
      const maxW = m.tableWidth - 8;
      loose.forEach(function (piece) {
        const w = piece.spec.w * scale;
        const h = piece.spec.h * scale;
        if (x > 8 && x + w > maxW) {
          x = 8;
          y += rowH + gap;
          rowH = 0;
        }
        piece.x = x;
        piece.y = y;
        x += w + gap;
        rowH = Math.max(rowH, h);
      });
      const trayHeight = loose.length ? Math.max(150, y + rowH - trayTop + 18) : 0;
      tray.hidden = loose.length === 0;
      tray.style.top = trayTop + "px";
      tray.style.height = trayHeight + "px";
      table.style.height = (loose.length ? trayTop + trayHeight : m.boardTop + m.boardHeight) + "px";
    }

    function rebuildGroups() {
      pieces.forEach(function (piece) {
        piece.group = piece.id;
      });
      const m = metrics();
      pieces.forEach(function (a) {
        NEIGHBORS[a.id].forEach(function (otherId) {
          if (otherId < a.id) return;
          const b = byId(otherId);
          if (fitsTogether(a, b, m)) joinGroups(a.group, b.group);
        });
      });
    }

    function fitsTogether(a, b, m) {
      const wantX = (b.spec.x - a.spec.x) * m.scale;
      const wantY = (b.spec.y - a.spec.y) * m.scale;
      return Math.hypot(b.x - a.x - wantX, b.y - a.y - wantY) <= SNAP;
    }

    function joinGroups(keep, drop) {
      if (keep === drop) return;
      pieces.forEach(function (piece) {
        if (piece.group === drop) piece.group = keep;
      });
    }

    function shiftGroup(groupId, dx, dy) {
      pieces.forEach(function (piece) {
        if (piece.group !== groupId) return;
        piece.x += dx;
        piece.y += dy;
      });
    }

    function render() {
      const m = metrics();
      pieces.forEach(function (piece) {
        if (piece.locked) {
          const home = homeOf(piece, m);
          piece.x = home.x;
          piece.y = home.y;
        }
        placeEl(piece, m);
      });
      finishIfReady();
    }

    function restoreOrTray() {
      layoutTray(metrics());
      const m = metrics();
      pieces.forEach(function (piece) {
        if (piece.locked) {
          const home = homeOf(piece, m);
          piece.x = home.x;
          piece.y = home.y;
          return;
        }
        if (piece.moved && piece.nx !== null && piece.ny !== null) {
          piece.x = piece.nx * m.tableWidth;
          piece.y = piece.ny * m.tableHeight;
        }
      });
      rebuildGroups();
      render();
    }

    function trySnap(movingIds) {
      const m = metrics();
      const moving = movingIds.map(byId);
      const root = moving[0].group;

      moving.forEach(function (piece) {
        const home = homeOf(piece, m);
        if (Math.hypot(piece.x - home.x, piece.y - home.y) <= SNAP) {
          shiftGroup(root, home.x - piece.x, home.y - piece.y);
          groupOf(root).forEach(function (member) {
            member.locked = true;
            member.moved = true;
          });
        }
      });

      if (moving[0].locked) return true;

      let joined = false;
      moving.forEach(function (piece) {
        NEIGHBORS[piece.id].forEach(function (otherId) {
          const other = byId(otherId);
          if (other.group === piece.group) return;
          if (!fitsTogether(piece, other, m)) return;
          const wantX = (other.spec.x - piece.spec.x) * m.scale;
          const wantY = (other.spec.y - piece.spec.y) * m.scale;
          if (other.locked) {
            shiftGroup(piece.group, other.x - wantX - piece.x, other.y - wantY - piece.y);
            groupOf(piece.group).forEach(function (member) {
              member.locked = true;
              member.moved = true;
            });
          } else {
            shiftGroup(piece.group, other.x - wantX - piece.x, other.y - wantY - piece.y);
            joinGroups(other.group, piece.group);
          }
          joined = true;
        });
      });
      return joined;
    }

    pieces.forEach(function (piece) {
      piece.el.addEventListener("pointerdown", function (event) {
        if (piece.locked || drag) return;
        event.preventDefault();
        try {
          piece.el.setPointerCapture(event.pointerId);
        } catch (err) {
          /* Some browsers reject capture for a pointer that is already gone. */
        }
        if (!piece.moved) {
          const m = metrics();
          const box = piece.el.getBoundingClientRect();
          const relX = box.width ? (event.clientX - box.left) / box.width : 0.5;
          const relY = box.height ? (event.clientY - box.top) / box.height : 0.5;
          const tableBox = table.getBoundingClientRect();
          piece.moved = true;
          piece.x = event.clientX - tableBox.left - relX * piece.spec.w * m.scale;
          piece.y = event.clientY - tableBox.top - relY * piece.spec.h * m.scale;
        }
        const members = groupOf(piece.id);
        drag = {
          ids: members.map(function (member) {
            return member.id;
          }),
          pointer: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          origins: members.map(function (member) {
            return { id: member.id, x: member.x, y: member.y };
          }),
        };
        members.forEach(function (member) {
          member.moved = true;
        });
        render();
      });

      piece.el.addEventListener("pointermove", function (event) {
        if (!drag || drag.pointer !== event.pointerId) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        drag.origins.forEach(function (origin) {
          const member = byId(origin.id);
          member.x = origin.x + dx;
          member.y = origin.y + dy;
        });
        const m = metrics();
        drag.ids.forEach(function (id) {
          placeEl(byId(id), m);
        });
      });

      function endDrag(event) {
        if (!drag || drag.pointer !== event.pointerId) return;
        const ids = drag.ids;
        drag = null;
        const snapped = trySnap(ids);
        render();
        save();
        if (status && !store.puzzleOk) {
          status.textContent = snapped
            ? "That piece clicked in."
            : "Not yet. Move it until the edges meet.";
        }
        if (store.puzzleOk) finishIfReady();
      }

      piece.el.addEventListener("pointerup", endDrag);
      piece.el.addEventListener("pointercancel", endDrag);
    });

    window.addEventListener("resize", function () {
      if (drag) return;
      restoreOrTray();
    });

    restoreOrTray();
  }

  function initReveal() {
    const locked = document.getElementById("locked");
    const open = document.getElementById("revealed");
    if (!locked || !open) return;
    const unlocked = localStorage.getItem(FINALE) === "open";
    locked.hidden = unlocked;
    open.hidden = !unlocked;
    if (unlocked) {
      const ticket = document.getElementById("ticket");
      if (ticket && !ticket.getAttribute("src")) {
        ticket.setAttribute("src", "assets/ticket-preview.jpg");
      }
    }
  }

  function initHost() {
    const reset = document.getElementById("reset-progress");
    if (!reset) return;
    reset.addEventListener("click", function () {
      localStorage.removeItem(STORE);
      localStorage.removeItem(FINALE);
      localStorage.removeItem("illuminaten_einladung_v2");
      localStorage.removeItem("illuminaten_finale_v2");
      const note = document.getElementById("reset-note");
      if (note) note.hidden = false;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.dataset.page;
    if (page === "person") initPerson();
    if (page === "together") initTogether();
    if (page === "reveal") initReveal();
    if (page === "host") initHost();
  });
})();
