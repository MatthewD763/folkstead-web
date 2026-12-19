// Every word a player reads on the page around the game, in one place. They
// were worded with the owner and agreed on November 30, 2026; those of the
// two boxes were drafted on December 18 and kept by the owner that day
// (150, 161). Change the text between the quotes and nothing
// else, and only at the owner's word. In anything a player reads the game is
// Folkstead, people are folks, and a stretch is a road. {name} stands for the
// player's name: typed into the box on the welcome, or carried by the link.
window.FOLKSTEAD_WORDS = {
  // The welcome's heading.
  title: 'Folkstead',

  // The greeting, shown only when a name is known as the page opens: from
  // the link, or kept on the device from an earlier visit.
  hello: 'Hello, {name}.',

  // The welcome's paragraphs, one per line here. In the second, stars are
  // promised for a week, which holds on every
  // device, since an iPhone or iPad may forget them after a week away.
  welcome: [
    'A small puzzle with no clock. Guide your folks home: some become the bridge so the rest can cross.',
    'This is an early test, and you are one of the first to play. There are thirty boards. Stop whenever you like: your stars are kept on this device for at least a week, so the same link brings you back to them.',
    'Play with a finger or a mouse, whichever suits you.'
  ],

  // Above the box for a name on the welcome. The box may be left empty,
  // and a name in the link is already in it.
  nameAsk: 'Your name, if you like. It need not be your real one.',

  // The line saying that the test records play, while the box for a name
  // is empty.
  record: 'This test records how each board went, to help us improve the game. No email, nothing personal.',

  // The same line when the box holds a name, which is then recorded too,
  // so the line says so. Since December 18 "under the name above": it was
  // "under the name in your link", which no longer fits a name that was
  // typed.
  recordNamed: 'This test records how each board went, under the name above, {name}, to help us improve the game. No email, nothing else personal.',

  // The welcome's button, and what it says while the game is still loading.
  play: 'Play',
  loading: 'Loading...',

  // The small tab at the edge of the game that opens the questions.
  tab: 'Done?',

  // The three questions, each answered by one press. A choice's place in
  // its list is what the record keeps beside its words, so add new choices at
  // the end of a list rather than between others.
  questions: [
    {
      ask: 'Why are you stopping?',
      choices: ['Out of time', 'Got stuck', 'Got bored', 'It ran badly', 'I finished']
    },
    {
      ask: 'If Folkstead were gone tomorrow, would you mind?',
      choices: ['A lot', 'A little', 'No']
    },
    {
      ask: 'What do you mostly play?',
      choices: ['Phone puzzles', 'Other phone games', 'Computer or console games', 'Not much']
    }
  ],

  // The button that closes the questions before they are all answered.
  back: 'Back to the game',

  // The last card, after the third answer. It is an ending: the thanks,
  // the line saying the player is done and may leave, and the quiet button for
  // one who would rather go on. (Until this, the last card's only button led
  // back to the game, and the user, trying it, could not see how to leave.)
  thanks: 'Thank you. That helps a great deal.',

  // On the last card, between the thanks and the line below: what stands
  // above the box to write in, its button, and the line shown once what
  // was written has been sent.
  sayAsk: 'Anything else you would like to tell us?',
  saySend: 'Send',
  said: 'Sent. Thank you.',

  // The same line while the words are on their way, and when they could not
  // be sent, as with no network: "Sent" is said only once the sheet has
  // answered. Both kept by the owner on December 18 (161).
  saying: 'Sending...',
  saidNot: 'Not sent yet. Keep this page open: it will go when you are back online.',

  leave: 'That is all. You can close this page now: your stars are kept on this device for at least a week, and the same link brings you back to them.',
  keep: 'Keep playing',

  // The small label before the build's date and number, under Play.
  build: 'Test build'
};
