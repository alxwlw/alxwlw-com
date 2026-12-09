import { Home } from '@/components/home';
import { allPosts } from '@/lib/blog-source';

export default function Page() {
	return <Home posts={allPosts()} />;
}
