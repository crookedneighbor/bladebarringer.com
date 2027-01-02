/** The timeline's measurements, in px */

/** The Now marker at the top of the spine, and the middle of it */
export const NOW_Y = 24;
/** Where the After hours side starts, below a bar that's level with Now */
export const CARDS_TOP = 64;
/** What's shown of something until it's opened: its name, on one line */
export const ROW = 44;
/** A playlist's, with its cover */
export const PLAYLIST_ROW = 56;
export const COVER = 44;
/** Inside a row, before what's in it */
export const ROW_INSET = 14;
/** Narrower than this, a row's dates go under its name, so it's taller */
export const ROW_STACKS = 420;
export const STACKED_ROW = 64;
/** The widest a game's cover gets in its month, and how wide its card is inside to fit a year across */
export const GAME_TILE = 60;
export const GAMES_WIDE = 384;
/** At least this for each month down the spine, so a quiet year still has some space to itself */
export const PER_MONTH = 10;
/** Between two cards on the same side, and two jobs, which are often in the same month */
export const CARD_GAP = 20;
export const JOB_GAP = 12;
/** How far a year's label has to be from the Now marker, and half its own height */
export const NOW_CLEAR = 30;
export const HALF_LABEL = 10;
/** How far below the top of the window a job's card sticks, and the first project's bar */
export const STICK = 24;
export const BAR_STICK = 12;
/** A project's bar, which is its row, and the space between two that are stuck */
export const BAR = ROW;
export const BAR_GAP = 6;
/** Between a project's line and its card, or the line of another going at the same time */
export const LANE = 6;
/** A project or contribution going for at least this many months gets a bar */
export const LONG = 12;
/** Each side of the spine, between it and the cards; the years sit in it */
export const HALF_GUTTER = 48;
/** The Now marker's width, and how far down from its top a card hooks onto the spine */
export const MARKER_WIDTH = 56;
export const CARD_MIDDLE = 29;
/** Narrow, the spine runs down the left with the cards to its right */
export const NARROW_SPINE = MARKER_WIDTH / 2;
export const NARROW_CARDS_LEFT = NARROW_SPINE + HALF_GUTTER;
/** How thick the line is for what's been opened, and the dot where each end of it meets the spine */
export const LIT = 4;
export const LIT_DOT = 16;
/** How far that dot has to be from the middle of a year's label, which would cover it */
export const LIT_CLEAR = HALF_LABEL + LIT_DOT / 2 + 2;
/** How far from the spine it is for what has no line of its own: past the years, short of the projects' lines */
export const LIT_LANE = 24;
/** How long something takes to open or close, in ms */
export const OPENING = 220;
/** From this wide, jobs go left of the spine and open source right; narrower, one column */
export const COLUMNS_FROM = 640;
