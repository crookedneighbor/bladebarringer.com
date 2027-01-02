/** The timeline's measurements, in px */

/** The Now marker at the top of the spine, and the middle of it */
export const NOW_Y = 24;
/** The jam games come first, below the Now marker, a row each, newest first */
export const GAMES_TOP = 64;
export const GAME_ROW = 40;
/** How far a game's icon can wander out from the column's edge, so they zig-zag down */
export const GAME_WANDER = 36;
export const GAME_ICON = 22;
/** A contribution's line, between the cards */
export const CONTRIBUTION_ROW = 40;
/** A playlist's, with its cover */
export const PLAYLIST_ROW = 56;
export const COVER = 44;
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
/** A project's bar, and the space between two that are stuck */
export const BAR = 44;
export const BAR_GAP = 6;
/** Between a project's line and its card, or the line of another going at the same time */
export const LANE = 8;
/** How near a project's bar gets to where it started before it drops there, leaving time to read it */
export const NEAR = 300;
/** A project going for at least this many months gets a bar */
export const LONG = 12;
/** Each side of the spine, between it and the cards; the years sit in it */
export const HALF_GUTTER = 48;
/** The Now marker's width, and how far down from its top a card hooks onto the spine */
export const MARKER_WIDTH = 56;
export const CARD_MIDDLE = 29;
/** Narrow, the spine runs down the left with the cards to its right */
export const NARROW_SPINE = MARKER_WIDTH / 2;
export const NARROW_CARDS_LEFT = NARROW_SPINE + HALF_GUTTER;
/** How far from the spine a lit line's label can get to its card, to be clear of its outline */
export const LABEL_REACH = 38;
/** How far into a card's column its finishing line runs */
export const LINE_INSET = 32;
/** From this wide, jobs go left of the spine and open source right; narrower, one column */
export const COLUMNS_FROM = 640;

/** How long a project takes to drop to where it started, in ms */
export const DROP = 350;
