export interface PlaytestObservationPrompt {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
}

export const TRY_PAGE_URL = 'https://studytree.org/try';
export const TRY_CONTACT_EMAIL = 'contact@studytree.org';
export const TRY_VOICEMAIL_DISPLAY = '+1 (813) 773-3339';
export const TRY_VOICEMAIL_TEL_HREF = 'tel:+18137733339';
export const TRY_VOICEMAIL_NOTE =
  'Voicemail available anytime; live calls are not answered on Tuesdays and Thursdays.';

export const TRY_MAILTO_HREF =
  `mailto:${TRY_CONTACT_EMAIL}?subject=` +
  encodeURIComponent('StudyTree Parent Playtest') +
  '&body=' +
  encodeURIComponent(
    "Hi Kris,\n\nWho referred me (if anyone):\nMy child's age range:\nVolunteer ($0) or ~$35 thank-you (preferred method):\nWhat we noticed on Subitizing:\nTopic/grade we would love next (if older):\n",
  );

export const TRY_OBSERVATION_PROMPTS: readonly PlaytestObservationPrompt[] = Object.freeze([
  {
    id: 'flash-window-pacing',
    title: 'Flash window pacing',
    detail:
      'Did the 1,200 ms warm-up flash stepping toward 600 ms feel comfortable, too fast, or too slow?',
  },
  {
    id: 'pre-reader-independence',
    title: 'Pre-reader independence',
    detail:
      'Did an adult have to read the prompt bar aloud after Round 1 for a young child to continue?',
  },
  {
    id: 'peek-and-steady-nudge',
    title: 'Peek Again & Steady view nudge',
    detail: 'Did the floating Steady view prompt after repeated peeks help or distract?',
  },
  {
    id: 'session-length-frame-split',
    title: 'Session length & frame split',
    detail:
      'Did 8 rounds mixing five-frames (1 to 5) and ten-frames (6 to 8) hold focus, or should they split into two shorter lessons?',
  },
  {
    id: 'friction-and-next-topic',
    title: 'Friction & next custom topic',
    detail:
      'Where did anyone hesitate or mis-tap, and if your child is older, what exact topic would help them most in 1 to 2 months?',
  },
]);
