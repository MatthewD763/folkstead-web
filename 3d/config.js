// The page's settings. Nothing here is read by a player.
window.FOLKSTEAD_CONFIG = {
  // The sheet's receiving address: the Apps Script web app's address, ending
  // in /exec (see sheet/Code.gs). The owner's sheet, since November 30, 2026.
  // With it empty, a page served from anywhere but this computer keeps its
  // lines waiting on the device and sends nothing.
  record: 'https://script.google.com/macros/s/AKfycbx_yCs-Z69kMb1YIL1XOaE0YQBLygz-IicWtLOxn8QyP7Qe7jPr6kLdLrKfD7l3yj7DuQ/exec',

  // A page served from 127.0.0.1 or localhost never sends to the sheet: its
  // lines go here, on the same server, so that the checks and a try of a
  // build on this computer add nothing to the real record.
  local: '/record',

  // Lines still waiting are tried again this often, in seconds.
  retrySeconds: 60,

  // At most this many lines wait on the device; past it the oldest are dropped.
  outboxMax: 300,

  // A send that has had no answer after this many seconds is given up, and
  // its lines wait for the next one.
  sendTimeoutSeconds: 20,

  // A line is sent at most this many times in one visit without an answer
  // that can be read; then it waits on the device for a later visit.
  sendTries: 3,

  // Whether the questions open by themselves when the game's last board has
  // been finished and its closing card answered (a line of type "more").
  askAtTheEnd: true
};
