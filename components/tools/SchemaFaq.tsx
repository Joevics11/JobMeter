// components/tools/SchemaFaq.tsx
// Renders the visible "Frequently asked questions" section directly from the
// page's own JSON-LD. Google requires FAQPage markup to match content that is
// actually visible on the page; many tool pages declared FAQ Q&As in their
// schema but never showed them. Rendering from the same data guarantees the
// two can never disagree. Server component, no client JS.

interface SchemaNode {
  '@type'?: string;
  '@graph'?: SchemaNode[];
  mainEntity?: Array<{
    name?: string;
    acceptedAnswer?: { text?: string };
  }>;
}

export default function SchemaFaq({
  jsonLd,
  heading = 'Frequently asked questions',
  only,
}: {
  jsonLd: SchemaNode | SchemaNode[];
  heading?: string;
  /** Render just these questions (by exact name) — for pages that already show the rest. */
  only?: string[];
}) {
  const nodes = Array.isArray(jsonLd) ? jsonLd : jsonLd['@graph'] ?? [jsonLd];
  const faq = nodes.find((node) => node['@type'] === 'FAQPage');
  const items = (faq?.mainEntity ?? []).filter(
    (q) => q.name && q.acceptedAnswer?.text && (!only || only.includes(q.name))
  );
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="faq-heading" className="mt-10">
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-6 md:p-8">
        <h2 id="faq-heading" className="text-2xl font-bold text-gray-900 dark:text-white mb-5">
          {heading}
        </h2>
        <div className="space-y-5">
          {items.map((q) => (
            <div key={q.name}>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{q.name}</h3>
              <p className="text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">{q.acceptedAnswer!.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
