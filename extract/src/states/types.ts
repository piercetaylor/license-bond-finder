export type Fetch = (url: string) => Promise<string>;

/** One statute section as it reads on the government page. */
export type Section = { section: string; caption: string; body: string };

/** Result of scanning one unit: sections that may hold a bond, or why one failed. */
export type Scanned = Section | { section: string; error: string };

/** How to read one state's statutes site. */
export type Adapter = {
	/** Lowercase postal code; also the source file prefix. */
	state: string;
	/** File name prefix, e.g. `mo-rsmo`. */
	prefix: string;
	/** How the code is cited, e.g. `RSMo`. */
	cite: string;
	sectionUrl(section: string): string;
	/** The section a saved source URL points to, if it is this adapter's site. */
	sectionOf(url: string): string | null;
	chapters(fetchText: Fetch): Promise<string[]>;
	/** Sections in a chapter that may hold a bond. A cheap pre-filter; capture filters again. */
	scanChapter(fetchText: Fetch, chapter: string): Promise<Scanned[]>;
	fetchSection(fetchText: Fetch, section: string): Promise<Section>;
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Match `<base>?<param>=<value>` exactly and return the value. */
export function paramOf(url: string, base: string, param: string): string | null {
	const m = new RegExp(`^${escape(base)}\\?${param}=([^&#]+)$`).exec(url);
	return m ? m[1]! : null;
}
