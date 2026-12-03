import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'What we collect · Productivity Wrapped' };

export default function PrivacyPage() {
  return (
    <main className="flex-1 px-6 sm:px-16 py-12 max-w-3xl w-full mx-auto space-y-8 text-lg leading-relaxed">
      <h1 className="text-4xl sm:text-6xl font-black">What we collect</h1>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">We read only public data</h2>
        <p>From GitHub, DEV, Medium, npm, Hacker News, Codeforces and (if switched on) LeetCode, for 1 January 2026 to today: dated public activity such as contributions, pull requests, reviews, issues, repositories, releases, posts, comments and solved problems, with their titles and links.</p>
        <p>We never collect or show email addresses, phone numbers, locations, employers or follower lists. Commit messages and author emails are dropped as soon as they are read. We do not scrape web pages, search engines, or guess your other accounts.</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">How long it stays</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Source responses are cached for 6 hours and deleted within a day.</li>
          <li>An unclaimed Wrapped is private to the browser that made it (signed cookie), never indexed, and deleted after 24 hours.</li>
          <li>A claimed Wrapped stays until you delete it. It is public only if you publish it.</li>
          <li>The twin pool holds only people who claimed, opted in and confirmed they are 18+. Leave at any time.</li>
          <li>Rate limiting stores a salted hash of your IP address for up to a day.</li>
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Narrative model</h2>
        <p>If the server has a language model configured, it receives only fact names (like &ldquo;busiest month&rdquo;), never your handle, titles or numbers. The app fills in the real values itself. Without a model, it uses built-in templates.</p>
      </section>
      <p><Link href="/remove" className="underline">Delete your data and block lookups of your handle</Link></p>
    </main>
  );
}
