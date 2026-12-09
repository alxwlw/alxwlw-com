import { ButtonLink } from '@/components/button-link';

/** What an unknown address shows: the heading, one line and the way home. */
export function NotFoundPage() {
	return (
		<section className="site-page-head site-notfound">
			<h1>404</h1>
			<p>No such file or directory.</p>
			<div className="site-cta">
				<ButtonLink href="/" variant="ghost">
					cd ~
				</ButtonLink>
			</div>
		</section>
	);
}
