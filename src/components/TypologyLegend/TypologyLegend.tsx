import { getScaleProfiles, type ProfileScheme } from '@/data/scheme';

interface TypologyLegendProps {
  scheme: ProfileScheme;
  currentScale: number;
  activeClusterId?: number;
}

export function TypologyLegend({
  scheme,
  currentScale,
  activeClusterId,
}: TypologyLegendProps) {
  const profiles = getScaleProfiles(scheme, currentScale);
  const hasNames = profiles.some((profile) => profile.name);

  // Unnamed scale with a source (legacy 18): point to the source instead.
  if (!hasNames && scheme.citation) {
    return (
      <p className="text-xs text-gray-400 italic leading-relaxed">
        {`${currentScale}-${scheme.term.toLowerCase()} descriptions are available in the source paper ·`}{' '}
        <a
          href={scheme.citation.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0f6e56] hover:text-[#085041] underline"
        >
          {scheme.citation.label}
        </a>
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {profiles.map((profile) => {
        const isActive = profile.id === activeClusterId;
        const description = profile.description ?? profile.shortDescription;

        return (
          <div
            key={profile.id}
            className={`relative group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors cursor-help ${
              isActive ? 'bg-gray-50 ring-1 ring-gray-200' : 'hover:bg-gray-50'
            }`}
          >
            <div
              className="w-3 h-3 rounded-sm shrink-0 border border-black/10"
              style={{ backgroundColor: profile.color }}
            />
            <span
              className={`text-xs leading-snug ${
                isActive ? 'font-semibold text-gray-900' : 'text-gray-600'
              }`}
            >
              {profile.label}
              {profile.name && ` — ${profile.name}`}
            </span>
            {profile.name && (
              <div
                role="tooltip"
                className="absolute left-0 top-full mt-1 z-50 w-64 p-2 bg-gray-900 text-white text-[10px] leading-relaxed rounded shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-normal"
              >
                <p className="font-semibold">
                  {`${scheme.term} `}
                  {profile.id} — {profile.name}
                </p>
                {description && (
                  <p className="mt-0.5 text-white/80">{description}</p>
                )}
              </div>
            )}
          </div>
        );
      })}
      {scheme.legendNote && (
        <p className="text-[10px] text-gray-400 pt-1 leading-relaxed border-t border-gray-100">
          {scheme.legendNote}
        </p>
      )}
    </div>
  );
}
