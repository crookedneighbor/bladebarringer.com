<!-- Far behind everything: two ranges of mountains, across the whole window -->
<div class="backdrop" aria-hidden="true" data-testid="backdrop">
	<div class="mountains far"></div>
	<div class="mountains"></div>
</div>

<style>
	.backdrop {
		position: absolute;
		inset-block: 0;
		z-index: -1;
		/* Break out of the centered content column to cross the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
		overflow: hidden;
		pointer-events: none;
	}

	/* A 640×64 strip of mountains, repeated across at their own size like the
	   cyclops, below the text. Their feet are sunk behind the grass. */
	.mountains {
		position: absolute;
		inset-inline: 0;
		bottom: calc(var(--spacing) * 8 - 6px);
		height: 64px;
		background: url('/mountains.png') center bottom / 640px 64px repeat-x;
		image-rendering: pixelated;
	}

	/* A farther range behind it: the same strip mirrored and faded to look distant,
	   lifted so its peaks rise between the nearer ones, and shifted so they don't
	   line up */
	.far {
		bottom: calc(var(--spacing) * 8 + 18px);
		background-image: url('/mountains-far.png');
		background-position: calc(50% + 170px) bottom;
	}
</style>
