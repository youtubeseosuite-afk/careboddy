// Fil: app/page.tsx
// Status: OPDATERET
// Forsiden med listen over værktøjer. Et nyt værktøj tilføjes i "tools".
// "slug" er adressen og holdes neutral, så navnet kan ændres uden døde links.
// Et værktøj får først et link, når "ready" er sat til true.

import Link from "next/link";

type Tool = {
  slug: string;
  name: string;
  description: string;
  ready: boolean;
};

const tools: Tool[] = [
  {
    slug: "procedurehjaelper",
    name: "Careboddy",
    description:
      "Stil et spørgsmål og få et kort svar ud fra din arbejdsplads' egne procedurer. Kilden vises altid.",
    ready: false,
  },
];

function ToolContent({ tool }: { tool: Tool }) {
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-2xl font-bold">{tool.name}</span>
        {!tool.ready && (
          <span className="rounded bg-notice px-2 py-0.5 text-base font-medium">
            Under udvikling
          </span>
        )}
      </span>
      <span className="mt-2 block text-muted">{tool.description}</span>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <h1 className="max-w-xl text-4xl leading-tight font-bold text-balance sm:text-5xl">
        Hvad har du brug for hjælp til?
      </h1>
      <ul className="mt-10 space-y-4">
        {tools.map((tool) => (
          <li key={tool.slug}>
            {tool.ready ? (
              <Link
                href={`/${tool.slug}`}
                className="block rounded-lg border border-line bg-white p-6 hover:border-brand"
              >
                <ToolContent tool={tool} />
              </Link>
            ) : (
              <div className="rounded-lg border border-line bg-white p-6">
                <ToolContent tool={tool} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
