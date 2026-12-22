(function () {
  const STORE = "illuminaten_einladung_v1";
  const FINALE = "illuminaten_finale_v1";

  const CLUES = {
    1: {
      word: "EYE",
      answers: ["eye", "the eye", "an eye", "auge", "das auge"],
      hint: "It sits in the middle of a face. And it can blink.",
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
      word: "ESCAPE ROOM",
      answers: [
        "escape room",
        "escaperoom",
        "escape-room",
        "an escape room",
        "escape",
        "live escape",
        "live escape game",
        "exit game",
      ],
      hint: "Not a cinema. You are inside the room, and the door opens only after the puzzles are solved.",
    },
    4: {
      word: "INGOLSTADT",
      answers: ["ingolstadt"],
      hint: "Not Munich, and not Regensburg. The city lies on the Danube.",
    },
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

    if (!clue) {
      const keep = document.getElementById("keep-piece");
      if (keep) {
        keep.addEventListener("click", function () {
          store.kept5 = true;
          writeStore(store);
          const note = document.getElementById("kept-note");
          if (note) note.hidden = false;
          keep.hidden = true;
        });
        if (store.kept5) {
          const note = document.getElementById("kept-note");
          if (note) note.hidden = false;
          keep.hidden = true;
        }
      }
      return;
    }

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
    const tray = document.getElementById("tray");
    const board = document.getElementById("board");
    const slots = document.getElementById("slots");
    const done = document.getElementById("puzzle-done");
    const status = document.getElementById("board-status");
    if (!tray || !board || !slots || tray.dataset.ready) return;
    tray.dataset.ready = "1";

    const store = readStore();
    const placed = store.placed || {};
    let selected = null;

    const order = [3, 1, 5, 2, 4];
    order.forEach(function (n) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.piece = String(n);
      btn.setAttribute("aria-label", "Puzzle piece");
      const img = document.createElement("img");
      img.src = "assets/puzzle-piece-" + n + ".png";
      img.alt = "";
      btn.appendChild(img);
      tray.appendChild(btn);
    });

    function render() {
      const used = {};
      Object.keys(placed).forEach(function (slot) {
        used[placed[slot]] = true;
      });
      tray.querySelectorAll("button").forEach(function (btn) {
        const n = Number(btn.dataset.piece);
        btn.classList.toggle("used", Boolean(used[n]));
        btn.classList.toggle("selected", selected === n);
        btn.disabled = Boolean(used[n]);
      });
      board.querySelectorAll("img[data-piece]").forEach(function (img) {
        const n = Number(img.dataset.piece);
        const slot = Object.keys(placed).find(function (key) {
          return Number(placed[key]) === n;
        });
        img.hidden = !slot;
      });
      slots.querySelectorAll("button").forEach(function (btn) {
        btn.classList.toggle("filled", Boolean(placed[btn.dataset.slot]));
      });
      const complete = [1, 2, 3, 4, 5].every(function (n) {
        return Number(placed[n]) === n;
      });
      if (complete) {
        store.placed = placed;
        store.puzzleOk = true;
        writeStore(store);
        localStorage.setItem(FINALE, "open");
        if (done) done.hidden = false;
        if (status) status.textContent = "The picture is whole. The eye looks back.";
      } else if (status) {
        const count = Object.keys(placed).length;
        status.textContent = count
          ? count + " of 5 pieces are in place."
          : "Choose a piece, then tap its place.";
      }
    }

    tray.addEventListener("click", function (event) {
      const btn = event.target.closest("button");
      if (!btn || btn.disabled) return;
      selected = Number(btn.dataset.piece);
      render();
    });

    slots.addEventListener("click", function (event) {
      const btn = event.target.closest("button");
      if (!btn || !selected) {
        if (status && !selected) status.textContent = "Tap a piece below first.";
        return;
      }
      const slot = Number(btn.dataset.slot);
      if (placed[slot]) return;
      if (selected !== slot) {
        selected = null;
        render();
        if (status) status.textContent = "That piece does not belong in this place.";
        return;
      }
      placed[slot] = selected;
      store.placed = placed;
      writeStore(store);
      selected = null;
      render();
    });

    if (store.puzzleOk) {
      [1, 2, 3, 4, 5].forEach(function (n) {
        placed[n] = n;
      });
    }
    render();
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
