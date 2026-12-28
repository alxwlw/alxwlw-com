export type TerminalLine = { kind: 'command' | 'comment' | 'output'; text: string };

/**
 * A long flag stays whole when a command wraps: a browser may otherwise break the line between its two
 * hyphens or after the first word of its name.
 */
function wholeFlags(text: string) {
	return text.split(/(--[\w-]+)/).map((part, index) =>
		// The odd parts are the flags the split captured; the text never changes, so the index is a stable key.
		index % 2 === 1 ? (
			<span key={index} className="site-term-flag">
				{part}
			</span>
		) : (
			part
		),
	);
}

/**
 * A terminal window. A `command` line is shown after a `$` in the fill colour (the text is
 * the command without the sign), a `comment` is dimmed and shown as written, an `output`
 * line is plain. `label` is the accessible name of the block. `variant="card"` sets it in the
 * picture area of a card: smaller type, no radius of its own.
 */
export function TerminalBlock({
	lines,
	label,
	variant = 'window',
}: {
	lines: readonly TerminalLine[];
	label: string;
	variant?: 'window' | 'card';
}) {
	return (
		<div
			className={variant === 'card' ? 'site-term site-term-card' : 'site-term'}
			role="group"
			aria-label={label}
		>
			<pre>
				{lines.map((line, index) => (
					// The lines are a fixed list that never reorders, so the index is a stable key.
					<span key={index} data-kind={line.kind}>
						{line.kind === 'command' ? (
							<>
								<span className="site-term-command-sign">$</span> {wholeFlags(line.text)}
							</>
						) : line.kind === 'comment' ? (
							<span className="site-term-comment">{line.text}</span>
						) : (
							line.text
						)}
						{'\n'}
					</span>
				))}
			</pre>
		</div>
	);
}
