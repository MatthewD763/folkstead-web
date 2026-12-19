// The page around Folkstead's web build (November 27, 2026): who is playing,
// the play record sent on to the sheet, the welcome, and the three questions.
// Since December 18 the welcome has a box for a name, which may be left empty,
// and the last card of the questions a box to write in.
//
// It is loaded in the engine's own page, in the head, after words.js and
// config.js. It runs before the body exists, so that window.folksteadLine is
// there before the engine starts; the welcome, the tab and the questions are
// built once the body has been read. No libraries, no build step, and no
// network call but the record's. Every use of the device's storage may fail
// (a private window, blocked site data), and the page works without it.
(function () {
  'use strict';

  var words = window.FOLKSTEAD_WORDS || {};
  var config = window.FOLKSTEAD_CONFIG || {};
  var PREFIX = 'folkstead.';
  var NAME_MAX = 24;
  // The most a player can write in the box on the last card: far below what
  // one line of the record, or one cell of the sheet, can hold.
  var SAID_MAX = 2000;
  // The build this page came with, written into the page as it is built
  // (November 27): shown small on the welcome, so that a tester's picture says
  // which build they had, and used to fetch the game's files afresh.
  var BUILD = typeof window.FOLKSTEAD_BUILD === 'string' ? window.FOLKSTEAD_BUILD : '';
  var BUILD_TOKEN = BUILD.replace(/[^0-9A-Za-z]+/g, '-').replace(/^-+|-+$/g, '');

  // A browser may keep an old copy of the game's two large files by name. With
  // the build added to their addresses, a new build is always fetched afresh.
  if (BUILD_TOKEN && typeof window.fetch === 'function') {
    var plainFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        if (typeof input === 'string' && /(^|\/)index\.(pck|wasm)$/.test(input)) {
          input = input + '?v=' + BUILD_TOKEN;
        }
      } catch (error) {
        // The address goes as it came.
      }
      return plainFetch.call(this, input, init);
    };
  }
  // One send stays well under what the sheet takes (200,000 characters, 400
  // lines), a beacon under the 64 KB a browser allows, and a single line that
  // is longer still is kept only as its type and number.
  var SEND_CHARACTERS = 150000;
  var SEND_LINES = 300;
  var BEACON_CHARACTERS = 60000;
  var LINE_CHARACTERS = 40000;
  // One quick double tap must not answer two questions, nor close what it has
  // just opened, nor reach the game under a card that has just gone: a press
  // this soon after the page changes what it shows is ignored or absorbed.
  var GUARD_MS = 400;

  var startedAt = clock();

  function clock() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
  }

  // Seconds since the page opened, to a tenth.
  function since() {
    return Math.round((clock() - startedAt) / 100) / 10;
  }

  function pad(number) {
    return (number < 10 ? '0' : '') + number;
  }

  // The local time, written as the game writes its own: 2026-11-27T18:05:09.
  function stamp() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function word(key) {
    var text = words[key];
    return typeof text === 'string' ? text : '';
  }

  function fill(text, name) {
    return String(text || '').split('{name}').join(name);
  }

  // --- The device's storage, which may be blocked --------------------------

  function load(key) {
    try {
      return window.localStorage.getItem(PREFIX + key);
    } catch (error) {
      return null;
    }
  }

  function save(key, value) {
    try {
      window.localStorage.setItem(PREFIX + key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  // --- Who is playing -------------------------------------------------------

  function randomHex(length) {
    var bytes = new Uint8Array(Math.ceil(length / 2));
    var text = '';
    var i;
    try {
      window.crypto.getRandomValues(bytes);
    } catch (error) {
      for (i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    for (i = 0; i < bytes.length; i++) {
      text += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return text.slice(0, length);
  }

  // Letters, digits, spaces, hyphens and apostrophes only, at most 24 of them.
  function cleanName(raw) {
    if (raw === null || raw === undefined) {
      return '';
    }
    var text = String(raw);
    try {
      text = text.normalize('NFC');
    } catch (error) {
      // An old browser keeps the name as it came.
    }
    text = text.replace(/\s+/g, ' ');
    try {
      text = text.replace(new RegExp("[^\\p{L}\\p{M}\\p{N} '\\u2019-]", 'gu'), '');
    } catch (error) {
      text = text.replace(/[^A-Za-z0-9À-ɏ '’-]/g, '');
    }
    text = text.replace(/ {2,}/g, ' ').replace(/^ +| +$/g, '');
    var characters = Array.from ? Array.from(text) : text.split('');
    return characters.slice(0, NAME_MAX).join('').replace(/ +$/, '');
  }

  function nameInLink() {
    var search = String(window.location.search || '');
    try {
      return new URLSearchParams(search).get('n');
    } catch (error) {
      var found = /[?&]n=([^&#]*)/.exec(search);
      if (!found) {
        return null;
      }
      try {
        return decodeURIComponent(found[1].replace(/\+/g, ' '));
      } catch (error2) {
        return null;
      }
    }
  }

  // A coarse description of the device, never the browser's whole description
  // of itself: such as "iPhone, touch, 390x844".
  function describe() {
    var agent = String(navigator.userAgent || '');
    var touchPoints = navigator.maxTouchPoints || 0;
    var device = 'other';
    if (/iPhone|iPod/.test(agent)) {
      device = 'iPhone';
    } else if (/iPad/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1)) {
      device = 'iPad';
    } else if (/Android/.test(agent)) {
      device = 'Android';
    } else if (/Windows/.test(agent)) {
      device = 'Windows';
    } else if (/Macintosh|Mac OS X/.test(agent)) {
      device = 'Mac';
    }
    var coarse = false;
    try {
      coarse = window.matchMedia('(pointer: coarse)').matches;
    } catch (error) {
      coarse = touchPoints > 0;
    }
    var root = document.documentElement || {};
    var width = Math.round(window.innerWidth || root.clientWidth || 0);
    var height = Math.round(window.innerHeight || root.clientHeight || 0);
    return device + ', ' + (coarse ? 'touch' : 'mouse') + ', ' + width + 'x' + height;
  }

  var who = { name: '', mark: '', visit: randomHex(8), where: describe() };
  // Whether this page's own writing of its name failed, as on a device whose
  // storage can be read but is full: then the name it holds is the only true
  // copy, and what the device has is an older one.
  var nameUnsaved = false;
  (function () {
    var given = cleanName(nameInLink());
    if (given) {
      who.name = given;
      nameUnsaved = !save('name', given);
    } else {
      who.name = cleanName(load('name'));
    }
    var mark = load('mark');
    if (!/^[0-9a-f]{16}$/.test(mark || '')) {
      mark = randomHex(16);
      save('mark', mark);
    }
    who.mark = mark;
  }());

  // The mark and the name are written once, as the page opens, and that one
  // write can be lost: on November 30 a new iPhone's first page had one mark
  // and its second page another, though the count of lines ran on, so the
  // first visit looked like another player's. With every line the page now
  // looks again. A mark that is not there is written again; one that is
  // there is taken, so that two pages open at once end under the same one.
  // The name likewise (December 18): gone from the device, it is written
  // again; but changed by another page of this browser, it is taken as it
  // stands there, an emptied one too. Until then this page wrote its own
  // name back, and a name a player had taken out returned on the next visit.
  // Not when this page's own writing of its name failed, though: that write
  // is tried again with every line, and until it holds, the page's name
  // stands over the device's.
  function keepWho() {
    var kept = load('mark');
    if (/^[0-9a-f]{16}$/.test(kept || '')) {
      who.mark = kept;
    } else {
      save('mark', who.mark);
    }
    if (nameUnsaved) {
      nameUnsaved = !save('name', who.name);
    }
    var name = load('name');
    if (name === null || name === undefined) {
      if (who.name) {
        save('name', who.name);
      }
    } else if (!nameUnsaved && cleanName(name) !== who.name) {
      who.name = cleanName(name);
      followName();
    }
  }

  // How the page was come to, as the browser says: "navigate", "reload" or
  // "back_forward"; and "fresh" when it is the page a newer build moved to.
  // In the record since November 30, when pages on three devices were seen to
  // open several times within seconds and nothing said why.
  function entered() {
    var how = '';
    try {
      var entries = window.performance.getEntriesByType('navigation');
      how = entries && entries[0] && entries[0].type ? String(entries[0].type) : '';
    } catch (error) {
      how = '';
    }
    if (!how) {
      try {
        how = ['navigate', 'reload', 'back_forward'][window.performance.navigation.type] || '';
      } catch (error2) {
        how = '';
      }
    }
    if (/[?&]b=/.test(String(window.location.search || ''))) {
      how += (how ? ', ' : '') + 'fresh';
    }
    return how;
  }

  // --- Lines and the outbox -------------------------------------------------

  // A number that only goes up for this browser, kept across visits. Read
  // again before each use, so that two open tabs do not give out the same one.
  var seq = 0;
  function nextSeq() {
    var kept = parseInt(load('seq'), 10);
    if (kept > seq) {
      seq = kept;
    }
    seq += 1;
    save('seq', String(seq));
    return seq;
  }

  // The lines waiting to be sent. The stored copy is read again each time, as
  // another tab may have changed it; this page's own copy is the only one
  // once storing has failed.
  var box = [];
  var boxStored = true;

  function readBox() {
    if (boxStored) {
      var text = load('outbox');
      if (text) {
        try {
          var list = JSON.parse(text);
          if (Array.isArray(list)) {
            box = list;
          }
        } catch (error) {
          // A damaged copy is left; this page's own stands.
        }
      }
    }
    return box;
  }

  // Past the most that may wait, the oldest lines are dropped: but not what a
  // player wrote on the last card, which goes only when nothing else is left
  // to drop. Those words are worth more than any other line, and the line
  // under Send takes their leaving the outbox to mean the sheet has them.
  function writeBox(list) {
    var most = Math.max(1, parseInt(config.outboxMax, 10) || 300);
    if (list.length > most) {
      var over = list.length - most;
      var kept = [];
      for (var i = 0; i < list.length; i++) {
        var written = list[i] && list[i].type === 'page' && list[i].event === 'said';
        if (over > 0 && !written) {
          over -= 1;
        } else {
          kept.push(list[i]);
        }
      }
      list = kept.length > most ? kept.slice(kept.length - most) : kept;
    }
    box = list;
    boxStored = save('outbox', JSON.stringify(list));
  }

  function keyOf(line) {
    return line.visit + ':' + line.seq;
  }

  // Every line made in this page load, for the page's own check.
  var made = [];

  // A page nobody has seen yet keeps its lines to itself (November 30). On an
  // iPhone the page opened twice within three seconds, each time as a fresh
  // visit, and the first never led anywhere. The likeliest cause, not proved:
  // while an address is being typed, Safari loads the page it expects out of
  // sight, the whole of it, game and all, and then loads it again when Go is
  // pressed. Such a page made a visit of its own in the record, with three
  // lines and nobody behind them. Now a page that opens out of sight records
  // and sends nothing until it is first seen; if it never is, it leaves no
  // trace. Its open line says how it opened, so the record will show whether
  // this is the cause.
  function visibility() {
    try {
      return String(document.visibilityState || '');
    } catch (error) {
      return '';
    }
  }
  var seenAtOpen = visibility();
  var everSeen = seenAtOpen !== 'hidden' && seenAtOpen !== 'prerender';
  var unseen = [];

  function firstSeen() {
    if (everSeen) {
      return;
    }
    everSeen = true;
    var kept = unseen;
    unseen = [];
    for (var i = 0; i < kept.length; i++) {
      add(kept[i]);
    }
  }

  // The 3D trial stands at an address of its own, and the record must tell
  // its plays from the game's (December 19). The game says so on the lines
  // of a try and as it opens, but the page's own lines said nothing, and
  // the oldest lines are dropped from a full outbox: a visit to the trial
  // whose marked lines never arrived was counted as a visit to the game.
  // Now every line made at the trial's address says so, by the same test of
  // the address as the game's own (`_ready` in game_view.gd).
  var look = '';
  try {
    if ((new URLSearchParams(String(window.location.search || ''))).get('look') === '3d' ||
        String(window.location.pathname || '').indexOf('/3d/') >= 0) {
      look = '3d';
    }
  } catch (error) {
    // An address that cannot be read is the game's.
  }

  function add(line) {
    if (look) {
      line.look = look;
    }
    if (!everSeen) {
      // Kept as it was made, with its own time; numbered once it is seen.
      if (unseen.length < 500) {
        unseen.push(line);
      }
      return line;
    }
    keepWho();
    line.seq = nextSeq();
    line.visit = who.visit;
    var length = JSON.stringify(line).length;
    if (length > LINE_CHARACTERS) {
      line = { type: line.type, seq: line.seq, visit: line.visit, cut: length };
      if (look) {
        line.look = look;
      }
    }
    var list = readBox().slice();
    list.push(line);
    writeBox(list);
    if (made.length < 2000) {
      made.push(line);
    }
    return line;
  }

  // --- Sending --------------------------------------------------------------

  // A page served on this computer keeps its lines on this computer, sheet
  // or no sheet (November 30, when the sheet got its address): the checks,
  // and a try of a build before it goes up, must never add rows to the real
  // record. `sheetFromHere` is for the one test that means to reach it.
  function address() {
    var host = String(window.location.hostname || '');
    if ((host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1') && !config.sheetFromHere) {
      return String(config.local || '/record');
    }
    if (config.record) {
      return String(config.record);
    }
    return '';
  }

  function envelope(lines) {
    return JSON.stringify({
      v: 1, name: who.name, mark: who.mark, visit: who.visit, where: who.where,
      page: window.location.host, lines: lines
    });
  }

  // As many lines as fit, the oldest first, or the newest for a beacon.
  function batch(list, characters, newest) {
    var order = newest ? list.slice().reverse() : list;
    var chosen = [];
    var size = 300;
    for (var i = 0; i < order.length && chosen.length < SEND_LINES; i++) {
      var length = JSON.stringify(order[i]).length + 1;
      if (chosen.length > 0 && size + length > characters) {
        break;
      }
      chosen.push(order[i]);
      size += length;
    }
    return newest ? chosen.reverse() : chosen;
  }

  var sending = false;
  var again = false;
  var lastReply = '';
  var confirmed = 0;

  // A line is sent only so often in one visit without an answer that can be
  // read (November 30, from the second review). A send that fails or gets no
  // answer in time may still have reached the sheet: the sheet may have added
  // the rows and its answer been lost, or been slow, or not been the page's
  // to read. Until now every waiting line was then sent again every minute
  // for as long as the page stayed open, each time adding the same rows. Now
  // a line that has gone this many times without an answer is held back for
  // the rest of the visit, and waits on the device for a later one; a new
  // line is still sent, with tries of its own. An answer that is read and
  // says no ("refused", "busy") added no rows, so it uses up no tries. And a
  // line goes by beacon once in a visit, not each time the page is hidden.
  var TRIES = Math.max(1, parseInt(config.sendTries, 10) || 3);
  var tried = {};
  var beaconed = {};

  function heldBack(line) {
    return (tried[keyOf(line)] || 0) >= TRIES;
  }

  // Nothing is sent, by a send or by beacon, until the page knows it is
  // staying (November 30). A page that finds a newer build moves on to it
  // within a second, and until now it had already sent everything that
  // waited, which the page it moved to then sent again: an iPad and an
  // iPhone with old lines waiting sent each of them three to five times as
  // they opened. The page is settled once build.txt has been read and names
  // no newer build, or Play has been pressed, or four seconds have passed, so
  // that a build.txt that never answers cannot hold the record back.
  var settled = !BUILD || typeof window.fetch !== 'function';
  var leaving = false;

  function settle() {
    if (settled || leaving) {
      return;
    }
    settled = true;
    if (readBox().length > 0) {
      send();
    }
  }
  setTimeout(settle, 4000);

  function sendable(list) {
    return list.filter(function (line) {
      return !heldBack(line);
    });
  }

  function send() {
    var url = address();
    if (!url || !settled || leaving || !everSeen) {
      return;
    }
    if (sending) {
      again = true;
      return;
    }
    var waiting = sendable(readBox());
    var chosen = batch(waiting, SEND_CHARACTERS, false);
    if (chosen.length === 0) {
      return;
    }
    var partial = chosen.length < waiting.length;
    sending = true;
    again = false;
    var finished = false;
    // Whether the send ended with no answer read: it failed, or none came in
    // time. Set false once an answer has been read, whatever it says.
    var unread = true;
    var controller = null;
    try {
      controller = new AbortController();
    } catch (error) {
      controller = null;
    }
    var timer = setTimeout(function () {
      if (controller) {
        try {
          controller.abort();
        } catch (error) {
          // Nothing more to stop.
        }
      }
      finish('no answer');
    }, Math.max(5, parseFloat(config.sendTimeoutSeconds) || 20) * 1000);

    function finish(text) {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      sending = false;
      lastReply = String(text === null || text === undefined ? '' : text).slice(0, 100);
      var i;
      if (!/^ok/.test(lastReply.replace(/^\s+/, ''))) {
        // The lines wait for the next send. With no answer read, they may
        // have arrived all the same, and each has used up one of its tries.
        if (unread) {
          for (i = 0; i < chosen.length; i++) {
            tried[keyOf(chosen[i])] = (tried[keyOf(chosen[i])] || 0) + 1;
          }
        }
        again = false;
        saidAnswered(false);
        return;
      }
      var sent = {};
      for (i = 0; i < chosen.length; i++) {
        sent[keyOf(chosen[i])] = true;
        delete tried[keyOf(chosen[i])];
        delete beaconed[keyOf(chosen[i])];
      }
      writeBox(readBox().filter(function (line) {
        return !sent[keyOf(line)];
      }));
      confirmed += chosen.length;
      saidAnswered(true);
      if ((again || partial) && sendable(readBox()).length > 0) {
        again = false;
        setTimeout(send, 0);
      }
    }

    try {
      var options = {
        method: 'POST', body: envelope(chosen), credentials: 'omit',
        cache: 'no-store', redirect: 'follow'
      };
      if (controller) {
        options.signal = controller.signal;
      }
      window.fetch(url, options).then(function (response) {
        return response.text().then(function (text) {
          unread = false;
          return response.ok ? text : 'refused ' + response.status;
        });
      }).then(finish, function () {
        finish('failed');
      });
    } catch (error) {
      finish('failed');
    }
  }

  // When the page is hidden or closed, what waits goes by beacon. Those lines
  // stay waiting until a later send is answered "ok": the sheet may then have
  // a line twice, and its seq tells it. A line goes by beacon once in a visit
  // (November 30): a beacon has no answer, so a line that never gets its "ok"
  // went again each time the page was hidden.
  function beacon() {
    var url = address();
    if (!url || !navigator.sendBeacon || !settled || leaving || !everSeen) {
      return false;
    }
    var chosen = batch(readBox().filter(function (line) {
      return !beaconed[keyOf(line)];
    }), BEACON_CHARACTERS, true);
    if (chosen.length === 0) {
      return false;
    }
    var queued = false;
    try {
      queued = navigator.sendBeacon(url, envelope(chosen));
    } catch (error) {
      queued = false;
    }
    if (queued) {
      for (var i = 0; i < chosen.length; i++) {
        beaconed[keyOf(chosen[i])] = true;
      }
    }
    return queued;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      beacon();
      return;
    }
    // Seen for the first time: its lines are now part of the record.
    firstSeen();
    if (readBox().length > 0) {
      send();
    }
  });
  window.addEventListener('pagehide', beacon);
  // A page that is pressed is a page that is seen, whatever the browser says
  // of it: should one call itself hidden while somebody plays, their record
  // must not be lost for it.
  ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function () {
      if (!everSeen) {
        firstSeen();
        if (readBox().length > 0) {
          send();
        }
      }
    }, { capture: true, passive: true });
  });
  window.addEventListener('online', function () {
    // Back on the network: the sends that failed while it was away most
    // likely never left the device, so every line has its tries again.
    tried = {};
    if (readBox().length > 0) {
      send();
    }
  });
  setInterval(function () {
    saidCheck();
    if (readBox().length > 0) {
      send();
    }
  }, Math.max(5, parseFloat(config.retrySeconds) || 60) * 1000);

  // A line of the page's own, of type "page", sent at once.
  function note(event, details, quiet) {
    var line = { type: 'page', event: event, at: stamp(), seconds: since() };
    if (details) {
      for (var key in details) {
        if (Object.prototype.hasOwnProperty.call(details, key)) {
          line[key] = details[key];
        }
      }
    }
    add(line);
    if (!quiet) {
      send();
    }
    return line;
  }

  // --- Lines from the game --------------------------------------------------

  var heard = false;

  // The game hands each line of its play record here, as JSON text.
  window.folksteadLine = function (text) {
    var line = null;
    if (typeof text === 'string') {
      try {
        line = JSON.parse(text);
      } catch (error) {
        line = null;
      }
    } else if (text && typeof text === 'object') {
      try {
        line = JSON.parse(JSON.stringify(text));
      } catch (error) {
        line = null;
      }
    }
    if (!line || typeof line !== 'object' || Array.isArray(line)) {
      line = { type: 'unreadable', text: String(text).slice(0, 300) };
    }
    var now = false;
    if (!heard) {
      // The first line says the game is up: how long it took to load. Being a
      // page line it is sent at once, together with the game's first line.
      heard = true;
      now = true;
      note('ready', null, true);
      gameReady();
    }
    add(line);
    var type = String(line.type || '');
    // A try's beginning goes at once (November 30): it is the only line a try
    // leaves when the player gives up on it by closing the page.
    if (now || type === 'began' || type === 'board' || type === 'more' || type === 'closed') {
      send();
    }
    if (type === 'more' && config.askAtTheEnd !== false) {
      openPanel('more');
    }
  };

  note('open', { build: BUILD, how: entered(), seen: seenAtOpen });

  // --- The name box (December 18) ---------------------------------------------
  // On the welcome a player may type a name, or leave the box empty; it need
  // not be a real one. A name in the link, or one kept on the device from an
  // earlier visit, is already in the box and can be changed or taken out. The
  // name is cleaned as a name in a link is, and taken when Play is pressed or
  // the box is left, not letter by letter: a send made in the middle of the
  // typing must not carry half a name.

  function nameInBox() {
    return ui.name ? cleanName(ui.name.value) : who.name;
  }

  // Once the box has been pressed or typed in, the page stays as it is: a
  // newer build must not take it away with a name half typed.
  var nameTouched = false;
  // And while it holds letters the player typed that have not been taken
  // yet, the box is the player's: it does not follow the device then. A box
  // only pressed, or whose name has been taken, does.
  var nameEdited = false;

  // A box nobody has touched on this page shows the name as it now stands,
  // so that Play on a page left open does not bring back a name that was
  // taken out on another.
  function followName() {
    if (ui && ui.name && shown && shown.welcome && !nameEdited && ui.name.value !== who.name) {
      ui.name.value = who.name;
      showName();
    }
  }

  // The greeting and the record's line always say what Play would record.
  function showName() {
    var name = nameInBox();
    if (ui.record) {
      ui.record.textContent = fill(name ? word('recordNamed') : word('record'), name);
    }
    if (ui.hello) {
      // Kept in its place when there is no name, so that nothing on the card
      // moves under the finger.
      if (name) {
        ui.hello.textContent = fill(word('hello'), name);
      }
      ui.hello.style.visibility = name ? '' : 'hidden';
    }
  }

  // An empty box is kept as no name, so that a name taken out stays out. The
  // change is a line of its own: the lines sent before it went under the old
  // name, or under none.
  function takeName() {
    if (!ui.name) {
      return;
    }
    if (!nameEdited && !nameUnsaved) {
      // Nobody has typed in the box here: the name is whatever the device
      // holds by now, and the box is brought into step with it.
      var kept = load('name');
      if (kept !== null && kept !== undefined && cleanName(kept) !== who.name) {
        who.name = cleanName(kept);
      }
      followName();
    }
    var name = nameInBox();
    var same = name === who.name;
    var held = load('name');
    // What was typed is taken now, whatever comes of it below.
    nameEdited = false;
    if (same && (nameUnsaved || held === null || held === undefined || cleanName(held) === name)) {
      return;
    }
    // Also when this page already went by that name but the device holds
    // another by now: what the player typed here is written again.
    who.name = name;
    nameUnsaved = !save('name', name);
    if (!same) {
      note('name', { name: name }, true);
    }
  }

  // What is written on the last card: line ends made alike, nothing a sheet
  // could not show, no empty edges, and no longer than the box allows.
  function cleanSaid(raw) {
    var text = String(raw === null || raw === undefined ? '' : raw);
    text = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
    text = text.replace(/^\s+|\s+$/g, '');
    var characters = Array.from ? Array.from(text) : text.split('');
    return characters.slice(0, SAID_MAX).join('').replace(/\s+$/, '');
  }

  // On a phone the screen is moved to show a box while its keyboard is up,
  // and is not always moved back: the game must never be left out of place.
  function settleView() {
    try {
      window.scrollTo(0, 0);
    } catch (error) {
      // The view stays as it is.
    }
  }

  // --- What the player sees -------------------------------------------------

  var ui = {};
  var built = false;
  var shown = { welcome: true, panel: false };
  var played = false;
  var waitingToPlay = false;
  var ready = false;
  var failed = false;
  var step = 0;
  var changedAt = -1e9;
  var pendingPanel = '';
  var statusSeen = false;
  var watcher = null;

  function questions() {
    return Array.isArray(words.questions) ? words.questions : [];
  }

  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text !== null && text !== undefined) {
      element.textContent = text;
    }
    return element;
  }

  function makeButton(className, text) {
    var element = make('button', className, text);
    element.type = 'button';
    return element;
  }

  function focusQuietly(element) {
    if (!element) {
      return;
    }
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      try {
        element.focus();
      } catch (error2) {
        // Nothing to focus.
      }
    }
  }

  function canvas() {
    return document.getElementById('canvas');
  }

  // The game's canvas takes the keys again.
  function focusGame() {
    var element = canvas();
    if (!element) {
      return;
    }
    if (!element.hasAttribute('tabindex')) {
      element.setAttribute('tabindex', '0');
    }
    focusQuietly(element);
  }

  function changed() {
    changedAt = clock();
  }

  function tooSoon() {
    return clock() - changedAt < GUARD_MS;
  }

  function showLayer(layer) {
    if (layer.fsTimer) {
      clearTimeout(layer.fsTimer);
      layer.fsTimer = null;
    }
    layer.classList.remove('fs-leaving');
    layer.removeAttribute('aria-hidden');
    layer.hidden = false;
  }

  // A card fades as it goes, and goes on taking presses while it fades.
  function hideLayer(layer) {
    layer.classList.add('fs-leaving');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.fsTimer) {
      clearTimeout(layer.fsTimer);
    }
    layer.fsTimer = setTimeout(function () {
      layer.fsTimer = null;
      layer.hidden = true;
      layer.classList.remove('fs-leaving');
    }, GUARD_MS);
  }

  // A press that starts on the page's own parts never reaches the game. Ends
  // of presses (mouseup, touchend) still pass, so that a drag begun in the
  // game always ends there.
  function shield(element) {
    var types = ['mousedown', 'pointerdown', 'touchstart', 'wheel', 'contextmenu', 'dblclick', 'keydown', 'keyup', 'keypress'];
    types.forEach(function (type) {
      element.addEventListener(type, function (event) {
        event.stopPropagation();
      }, { passive: true });
    });
  }

  function buildWelcome() {
    var layer = make('div', 'fs-layer fs-welcome');
    layer.id = 'fs-welcome';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-labelledby', 'fs-title');
    var scroll = make('div', 'fs-scroll');
    var card = make('div', 'fs-card');
    var title = make('h1', 'fs-title', word('title'));
    title.id = 'fs-title';
    card.appendChild(title);
    if (who.name) {
      var hello = make('p', 'fs-hello', fill(word('hello'), who.name));
      hello.id = 'fs-hello';
      card.appendChild(hello);
      ui.hello = hello;
    }
    var paragraphs = Array.isArray(words.welcome) ? words.welcome : [word('welcome')];
    paragraphs.forEach(function (text) {
      if (text) {
        card.appendChild(make('p', 'fs-text', text));
      }
    });
    // The name box (December 18): empty for a new player, and never asked
    // for. Its letters are 16 pixels or more, or an iPhone would zoom in on it.
    var field = make('div', 'fs-field');
    var nameAsk = make('label', 'fs-label', word('nameAsk'));
    nameAsk.id = 'fs-name-ask';
    nameAsk.setAttribute('for', 'fs-name');
    var nameBox = make('input', 'fs-input');
    nameBox.id = 'fs-name';
    nameBox.type = 'text';
    nameBox.name = 'fs-nick';
    nameBox.value = who.name;
    nameBox.maxLength = NAME_MAX;
    nameBox.setAttribute('autocomplete', 'off');
    nameBox.setAttribute('autocapitalize', 'words');
    nameBox.setAttribute('autocorrect', 'off');
    nameBox.setAttribute('spellcheck', 'false');
    nameBox.setAttribute('enterkeyhint', 'done');
    nameBox.addEventListener('input', function () {
      nameTouched = true;
      nameEdited = true;
      showName();
    });
    nameBox.addEventListener('focus', function () {
      nameTouched = true;
    });
    nameBox.addEventListener('change', function () {
      takeName();
      // The box then shows the name as it is kept.
      if (nameBox.value !== who.name) {
        nameBox.value = who.name;
      }
      showName();
    });
    nameBox.addEventListener('keydown', function (event) {
      // Enter ends the typing and moves on to Play; it does not press it.
      // Not the Enter that confirms a letter being put together, as when
      // typing Japanese or Chinese: that one belongs to the keyboard.
      if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) {
        event.preventDefault();
        takeName();
        focusQuietly(ui.play);
      }
    });
    field.appendChild(nameAsk);
    field.appendChild(nameBox);
    card.appendChild(field);
    ui.name = nameBox;
    var record = make('p', 'fs-note', fill(who.name ? word('recordNamed') : word('record'), who.name));
    record.id = 'fs-record';
    card.appendChild(record);
    ui.record = record;
    var play = makeButton('fs-button fs-main', word('play'));
    play.id = 'fs-play';
    play.setAttribute('aria-live', 'polite');
    play.addEventListener('click', pressPlay);
    card.appendChild(play);
    var bar = make('div', 'fs-bar');
    bar.hidden = true;
    var barFill = make('div', 'fs-bar-fill');
    bar.appendChild(barFill);
    card.appendChild(bar);
    if (BUILD) {
      // Which build this is, small, for a tester's picture to show.
      var label = make('p', 'fs-build', (word('build') ? word('build') + ' ' : '') + BUILD);
      label.id = 'fs-build';
      card.appendChild(label);
    }
    scroll.appendChild(card);
    layer.appendChild(scroll);
    shield(layer);
    ui.welcome = layer;
    ui.play = play;
    ui.bar = bar;
    ui.barFill = barFill;
    return layer;
  }

  function buildTab() {
    var tab = makeButton('fs-tab', word('tab'));
    tab.id = 'fs-tab';
    tab.hidden = true;
    tab.setAttribute('aria-haspopup', 'dialog');
    tab.addEventListener('click', function () {
      if (!tooSoon()) {
        openPanel('tab');
      }
    });
    shield(tab);
    ui.tab = tab;
    return tab;
  }

  function buildPanel() {
    var layer = make('div', 'fs-layer fs-panel');
    layer.id = 'fs-panel';
    layer.hidden = true;
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    var scroll = make('div', 'fs-scroll');
    var card = make('div', 'fs-card');
    ui.steps = [];
    ui.dots = [];
    questions().forEach(function (question, index) {
      var part = make('div', 'fs-step');
      part.hidden = true;
      part.setAttribute('data-step', String(index + 1));
      var ask = make('h2', 'fs-ask', question.ask || '');
      ask.id = 'fs-ask-' + (index + 1);
      part.appendChild(ask);
      var choices = make('div', 'fs-choices');
      (question.choices || []).forEach(function (choice, place) {
        var button = makeButton('fs-button fs-choice', choice);
        button.setAttribute('data-q', String(index + 1));
        button.setAttribute('data-a', String(place + 1));
        button.addEventListener('click', function () {
          answer(index, place);
        });
        choices.appendChild(button);
      });
      part.appendChild(choices);
      card.appendChild(part);
      ui.steps.push(part);
    });
    var thanks = make('div', 'fs-step fs-thanks');
    thanks.hidden = true;
    thanks.id = 'fs-thanks';
    var thanked = make('p', 'fs-text', word('thanks'));
    thanked.id = 'fs-thanked';
    thanks.appendChild(thanked);
    // A box to write in (December 18), for whatever the three presses could
    // not say. Nobody has to: the card ends the same with it left empty.
    var sayField = make('div', 'fs-field');
    var sayAsk = make('label', 'fs-label', word('sayAsk'));
    sayAsk.id = 'fs-say-ask';
    sayAsk.setAttribute('for', 'fs-say');
    var say = make('textarea', 'fs-input fs-say');
    say.id = 'fs-say';
    say.name = 'fs-say';
    say.rows = 3;
    say.maxLength = SAID_MAX;
    say.setAttribute('autocomplete', 'off');
    say.setAttribute('enterkeyhint', 'enter');
    var saySend = makeButton('fs-button fs-send', word('saySend'));
    saySend.id = 'fs-send';
    saySend.addEventListener('click', tell);
    var said = make('p', 'fs-said', '');
    said.id = 'fs-said';
    said.hidden = true;
    said.setAttribute('role', 'status');
    say.addEventListener('input', function () {
      // Writing again: the line saying it was sent has had its say.
      saidShown = false;
      showSaid();
    });
    sayField.appendChild(sayAsk);
    sayField.appendChild(say);
    sayField.appendChild(saySend);
    sayField.appendChild(said);
    thanks.appendChild(sayField);
    ui.say = say;
    ui.said = said;
    var leave = make('p', 'fs-text', word('leave'));
    leave.id = 'fs-leave';
    thanks.appendChild(leave);
    card.appendChild(thanks);
    ui.steps.push(thanks);
    var dots = make('div', 'fs-dots');
    dots.setAttribute('aria-hidden', 'true');
    questions().forEach(function () {
      var dot = make('span', 'fs-dot');
      dots.appendChild(dot);
      ui.dots.push(dot);
    });
    card.appendChild(dots);
    ui.dotsRow = dots;
    var back = makeButton('fs-button fs-quiet', word('back'));
    back.id = 'fs-back';
    back.addEventListener('click', function () {
      if (!tooSoon()) {
        closePanel();
      }
    });
    card.appendChild(back);
    scroll.appendChild(card);
    layer.appendChild(scroll);
    // A press beside the card closes it, as beside the game's own menu.
    // Not beside the last card, though: that one is an ending, and a stray
    // press must not throw the player back into the game.
    scroll.addEventListener('click', function (event) {
      if (event.target === scroll && !tooSoon() && step < questions().length) {
        closePanel();
      }
    });
    layer.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        closePanel();
      }
    });
    shield(layer);
    ui.panel = layer;
    ui.back = back;
    return layer;
  }

  function showStep(index) {
    step = index;
    changed();
    for (var i = 0; i < ui.steps.length; i++) {
      ui.steps[i].hidden = i !== index;
    }
    var thanking = index >= questions().length;
    for (var j = 0; j < ui.dots.length; j++) {
      ui.dots[j].className = 'fs-dot' + (j === index ? ' fs-on' : (j < index ? ' fs-done' : ''));
    }
    ui.dotsRow.hidden = thanking;
    // The last card is an ending: it says the player may leave, and going on
    // playing is the quiet choice there, not the main one.
    ui.back.className = 'fs-button fs-quiet';
    ui.back.textContent = word(thanking ? 'keep' : 'back');
    // And it covers the game, as the welcome does, so that it reads as the end.
    if (thanking) {
      ui.panel.classList.add('fs-ended');
    } else {
      ui.panel.classList.remove('fs-ended');
    }
    if (thanking) {
      ui.panel.removeAttribute('aria-labelledby');
      ui.panel.setAttribute('aria-label', word('thanks'));
      // Not the box to write in: on a phone that would bring up its keyboard
      // unasked. Nor does the box take a press this soon, so that a double
      // tap on the last answer cannot do so either.
      focusQuietly(ui.back);
      saidShown = false;
      showSaid();
      ui.say.style.pointerEvents = 'none';
      setTimeout(function () {
        ui.say.style.pointerEvents = '';
      }, GUARD_MS);
    } else {
      ui.panel.removeAttribute('aria-label');
      ui.panel.setAttribute('aria-labelledby', 'fs-ask-' + (index + 1));
      focusQuietly(ui.steps[index].querySelector('button'));
    }
  }

  function answer(index, place) {
    if (!shown.panel || index !== step || tooSoon()) {
      return;
    }
    var question = questions()[index] || {};
    var choices = question.choices || [];
    note('answer', { q: index + 1, a: place + 1, words: String(choices[place] || '') });
    showStep(index + 1);
  }

  // What the line under Send says (December 18, from the first Codex review):
  // "sent" only once the sheet has answered for those words. Until then it
  // says they are on their way, and when a send has failed, that they are not
  // sent yet. Before, it said "sent" the moment Send was pressed, also with no
  // network, when the words might never arrive.
  var saidWaiting = {};
  var saidLate = false;
  var saidShown = false;

  function saidStillWaiting() {
    for (var key in saidWaiting) {
      if (Object.prototype.hasOwnProperty.call(saidWaiting, key)) {
        return true;
      }
    }
    return false;
  }

  function showSaid() {
    if (!ui.said) {
      return;
    }
    var waiting = saidStillWaiting();
    ui.said.hidden = !saidShown;
    ui.said.textContent = word(waiting ? (saidLate ? 'saidNot' : 'saying') : 'said');
    ui.said.className = waiting ? 'fs-said fs-said-wait' : 'fs-said';
  }

  // Words are sent once they have left the outbox, which they do only when
  // the sheet has taken them, whichever page of this browser sent them: the
  // outbox is the browser's, so another page open at the same time may be
  // the one whose send was answered.
  function saidCheck() {
    if (!saidStillWaiting()) {
      return;
    }
    var waits = {};
    var list = readBox();
    for (var i = 0; i < list.length; i++) {
      waits[keyOf(list[i])] = true;
    }
    var gone = false;
    for (var key in saidWaiting) {
      if (Object.prototype.hasOwnProperty.call(saidWaiting, key) && !waits[key]) {
        delete saidWaiting[key];
        gone = true;
      }
    }
    if (gone) {
      if (!saidStillWaiting()) {
        saidLate = false;
      }
      showSaid();
    }
  }

  // A send of this page has ended. Without the sheet's ok, whatever words
  // still wait are not sent yet: also those that were to go with the next
  // send, which now waits for the minute's turn.
  function saidAnswered(ok) {
    if (!saidStillWaiting()) {
      return;
    }
    if (ok) {
      saidCheck();
    } else {
      saidLate = true;
      showSaid();
    }
  }
  // Another page of this browser has changed what the device holds.
  window.addEventListener('storage', saidCheck);

  // Send, on the last card: what is written goes into the record as a line of
  // its own, at once, and the box is empty again for anything more.
  function tell() {
    if (!shown.panel || step < questions().length || tooSoon()) {
      return;
    }
    var text = cleanSaid(ui.say.value);
    if (!text) {
      // Nothing written: nothing is sent, and the box is where to write.
      focusQuietly(ui.say);
      return;
    }
    // Recorded first and sent after, so that the line is known by its
    // number before any answer to it can come.
    var line = note('said', { text: text }, true);
    saidWaiting[keyOf(line)] = true;
    saidLate = !address();
    saidShown = true;
    ui.say.value = '';
    showSaid();
    send();
    // A second press of the same double tap finds nothing to do.
    changed();
  }

  function openPanel(by) {
    if (!built || shown.welcome) {
      pendingPanel = by;
      return;
    }
    if (shown.panel) {
      return;
    }
    shown.panel = true;
    note('panel', { by: by });
    showLayer(ui.panel);
    ui.tab.hidden = true;
    showStep(0);
  }

  function closePanel() {
    if (!shown.panel) {
      return;
    }
    shown.panel = false;
    changed();
    hideLayer(ui.panel);
    ui.tab.hidden = false;
    focusGame();
    settleView();
  }

  function enterGame() {
    if (!shown.welcome) {
      return;
    }
    // The name as it stands now: it may have been typed while the game loaded.
    takeName();
    shown.welcome = false;
    waitingToPlay = false;
    changed();
    hideLayer(ui.welcome);
    ui.tab.hidden = false;
    focusGame();
    settleView();
    if (pendingPanel) {
      var by = pendingPanel;
      pendingPanel = '';
      openPanel(by);
    }
  }

  function pressPlay() {
    if (!shown.welcome || waitingToPlay) {
      return;
    }
    takeName();
    if (!played) {
      played = true;
      // Once Play has been pressed the page never moves to a newer build.
      settle();
      note('play', { loaded: ready });
    }
    if (ready || failed) {
      enterGame();
      return;
    }
    waitingToPlay = true;
    ui.play.textContent = word('loading');
    ui.play.setAttribute('aria-busy', 'true');
    ui.play.className = 'fs-button fs-main fs-waiting';
    ui.bar.hidden = false;
  }

  function gameReady() {
    if (ready) {
      return;
    }
    ready = true;
    if (!built) {
      return;
    }
    if (waitingToPlay) {
      enterGame();
    } else if (shown.welcome && document.activeElement === canvas()) {
      // The engine takes the focus as it starts; the welcome keeps it.
      focusQuietly(ui.play);
    }
  }

  // The engine's own page shows its progress, and an error if it cannot run,
  // in an element of its own (#status), which it removes once the game runs.
  function watchEngine() {
    var status = document.getElementById('status');
    if (status) {
      statusSeen = true;
    } else if (statusSeen && !ready) {
      gameReady();
    }
    var notice = document.getElementById('status-notice');
    if (!failed && notice && notice.style.display === 'block') {
      failed = true;
      note('fail', { text: String(notice.textContent || '').replace(/\s+/g, ' ').slice(0, 300) });
      if (waitingToPlay) {
        enterGame();
      }
    }
    var progress = document.getElementById('status-progress');
    if (waitingToPlay && ui.bar) {
      var value = progress ? parseFloat(progress.getAttribute('value')) : NaN;
      var most = progress ? parseFloat(progress.getAttribute('max')) : NaN;
      if (value > 0 && most > 0) {
        ui.bar.className = 'fs-bar';
        ui.barFill.style.width = Math.min(100, Math.round(100 * value / most)) + '%';
      } else {
        ui.bar.className = 'fs-bar fs-unknown';
        ui.barFill.style.width = '';
      }
    }
    if ((ready || failed) && !shown.welcome && watcher) {
      clearInterval(watcher);
      watcher = null;
    }
  }

  function build() {
    if (built || !document.body) {
      return;
    }
    document.body.appendChild(buildWelcome());
    document.body.appendChild(buildTab());
    document.body.appendChild(buildPanel());
    built = true;
    focusQuietly(ui.play);
    watchEngine();
    watcher = setInterval(watchEngine, 200);
    if (debugOn) {
      debugBox = make('pre', 'fs-debug');
      debugBox.id = 'fs-debug';
      document.body.appendChild(debugBox);
      debugShow();
      setInterval(debugShow, 1000);
    }
    checkFresh();
    if (ready) {
      ready = false;
      gameReady();
    }
  }

  // Is this page the newest build? Asked once as it opens, while the welcome
  // is still up (November 27): a browser, a phone's above all, may show a copy
  // it kept, and that old copy then gives way to the new one. It reloads at
  // most once for each build, and never once Play has been pressed, or the
  // box for a name has been pressed or typed in.
  function checkFresh() {
    if (!BUILD || typeof window.fetch !== 'function') {
      return;
    }
    try {
      window.fetch('build.txt?x=' + randomHex(8), { cache: 'no-store', credentials: 'omit' }).then(function (response) {
        return response.ok ? response.text() : '';
      }).then(function (text) {
        var newest = String(text || '').replace(/\s+/g, ' ').replace(/^ | $/g, '');
        if (!newest || newest.length > 80 || newest === BUILD || !shown.welcome || played || nameTouched) {
          settle();
          return;
        }
        var token = newest.replace(/[^0-9A-Za-z]+/g, '-');
        var tried = '';
        try {
          tried = window.sessionStorage.getItem(PREFIX + 'fresh') || '';
          if (tried === token) {
            settle();
            return;
          }
          window.sessionStorage.setItem(PREFIX + 'fresh', token);
        } catch (error) {
          // With nowhere to note that it was tried, it is not tried at all.
          settle();
          return;
        }
        // This page is going: it sends nothing more, by a send or by beacon,
        // and the page it moves to sends what waits.
        leaving = true;
        var url = new URL(window.location.href);
        url.searchParams.set('b', token);
        window.location.replace(url.toString());
      }).catch(function () {
        // No answer: the page stays as it is.
        settle();
      });
    } catch (error) {
      // The page stays as it is.
      settle();
    }
  }

  // --- A look inside, for finding a fault (November 27) ----------------------
  // With ?debug=1 in the address, a small box at the top shows what the page
  // and the game hear when the screen is pressed, for a picture to be sent
  // back. It takes no presses itself. Made when no tap reached the game on the
  // user's iPhone and nothing here could show why.
  var debugOn = /[?&]debug(=1|=true)?(&|$)/.test(String(window.location.search || ''));
  var debugBox = null;
  var debugLines = [];
  var debugAlive = '';

  function describeElement(element) {
    if (!element || !element.tagName) {
      return 'none';
    }
    var name = String(element.tagName).toLowerCase() + (element.id ? '#' + element.id : '');
    if (!element.id && typeof element.className === 'string' && element.className) {
      name += '.' + element.className.split(' ')[0];
    }
    return name;
  }

  function debugShow() {
    if (!debugBox) {
      return;
    }
    var element = canvas();
    var rect = element ? element.getBoundingClientRect() : null;
    var head = [
      'build ' + (BUILD || 'none') + ' | ' + who.where,
      'game ' + (ready ? 'up' : 'not up') + (debugAlive ? ' | ' + debugAlive : ''),
      'welcome ' + (shown.welcome ? 'up' : 'gone') + ', questions ' + (shown.panel ? 'up' : 'gone') + ' | keys go to ' + describeElement(document.activeElement),
      'canvas ' + (rect ? 'at ' + Math.round(rect.left) + ',' + Math.round(rect.top) + ' size ' + Math.round(rect.width) + 'x' + Math.round(rect.height) + ' drawn ' + element.width + 'x' + element.height : 'none'),
      // The record's road (November 30), for the first test of the sheet.
      'record ' + (address() ? 'sent on' : 'kept here: no sheet yet') + ' | waiting ' + readBox().length + ', held back ' + readBox().filter(heldBack).length +
        ', answered ok ' + confirmed + (lastReply ? ' | last answer: ' + lastReply.slice(0, 40) : '')
    ];
    debugBox.textContent = head.concat(debugLines).join('\n');
  }

  function debugNote(text) {
    if (!debugOn) {
      return;
    }
    debugLines.push(since().toFixed(1) + ' ' + text);
    if (debugLines.length > 14) {
      debugLines.shift();
    }
    debugShow();
  }

  if (debugOn) {
    // The game looks for this as it starts, and then says what it hears.
    window.FOLKSTEAD_DEBUG = true;
    window.folksteadDebug = function (text) {
      text = String(text);
      if (text.indexOf('alive') === 0) {
        debugAlive = text;
        debugShow();
      } else {
        debugNote('GAME ' + text);
      }
    };
    ['touchstart', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click'].forEach(function (type) {
      window.addEventListener(type, function (event) {
        var touch = event.changedTouches && event.changedTouches[0];
        var point = touch || event;
        var top = null;
        try {
          top = document.elementFromPoint(point.clientX, point.clientY);
        } catch (error) {
          top = null;
        }
        var id = touch ? ' finger=' + touch.identifier : (event.pointerId !== undefined ? ' pointer=' + event.pointerId : '');
        debugNote(type + id + ' on ' + describeElement(event.target) + ', topmost ' + describeElement(top));
      }, { capture: true, passive: true });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }

  // For the page's own check (tools/check-web-page.ps1). Copies only: nothing
  // here changes what the page does.
  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  window.FolksteadPage = {
    who: function () {
      return copy(who);
    },
    waiting: function () {
      return copy(readBox());
    },
    lines: function () {
      return copy(made);
    },
    state: function () {
      return {
        address: address(), sending: sending, lastReply: lastReply, confirmed: confirmed,
        held: readBox().filter(heldBack).length, tries: TRIES, settled: settled, leaving: leaving,
        everSeen: everSeen, unseen: unseen.length,
        stored: boxStored, ready: ready, played: played, failed: failed,
        welcome: shown.welcome, panel: shown.panel, step: step
      };
    },
    send: send,
    beacon: beacon
  };
}());
