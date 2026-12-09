/** A shell prompt line: `$ <command>`. The sign is decoration, so a screen reader reads the command only. */
export function Prompt({ command }: { command: string }) {
	return (
		<p className="site-prompt">
			<span className="site-prompt-sign" aria-hidden="true">
				$
			</span>{' '}
			{command}
		</p>
	);
}
