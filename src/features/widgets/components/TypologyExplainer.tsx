import { getScaleProfiles, type ProfileScheme } from '@/data/scheme';

interface TypologyExplainerProps {
  scheme: ProfileScheme;
}

/**
 * Body of the "What are typologies?" panel: the legacy Sievers et al. (2021)
 * explainer for legacy datasets, the dataset's profiles otherwise.
 */
export function TypologyExplainer({ scheme }: TypologyExplainerProps) {
  return scheme.source === 'legacy' ? (
    <LegacyExplainer scheme={scheme} />
  ) : (
    <ProfileExplainer scheme={scheme} />
  );
}

function LegacyExplainer({ scheme }: TypologyExplainerProps) {
  const [broad, detailed] = scheme.scales;
  const profiles = getScaleProfiles(scheme, broad);

  return (
    <>
      <p className="pt-3">
        Typologies group coastal wetland grid cells by shared ecological
        characteristics — including habitat condition, species profiles, and
        cumulative pressures from land, marine, and climate sources. All
        indicator values in MBCAM are interpreted relative to other cells in the
        same typology, not as global absolutes.
      </p>

      {detailed !== undefined && (
        <div className="space-y-1 border-t border-gray-100 pt-3">
          <p className="font-medium text-gray-700">Two scales are available:</p>
          <ul className="space-y-0.5 pl-3">
            <li>{`· Scale of ${broad} — broad global patterns`}</li>
            <li>{`· Scale of ${detailed} — finer regional distinctions`}</li>
          </ul>
        </div>
      )}

      <div className="space-y-2 border-t border-gray-100 pt-3">
        <p className="font-medium text-gray-700">
          {`${broad}-Typology descriptions (Sievers et al. 2021):`}
        </p>
        <ul className="space-y-2">
          {profiles.map((profile) => (
            <li key={profile.id} className="flex items-start gap-2">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10 mt-0.5"
                style={{ backgroundColor: profile.color }}
              />
              <span>
                <span className="font-medium">
                  {`${scheme.term} `}
                  {profile.id}
                </span>
                {' — '}
                {profile.description}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {detailed !== undefined && (
        <p className="border-t border-gray-100 pt-3">
          {`For the ${detailed}-typology scale, full typology descriptions are available in the source paper.`}
        </p>
      )}

      <div className="bg-amber-50 border border-amber-100 rounded-md p-2.5 italic text-gray-600">
        Note: The current typologies were derived from a model encompassing
        mangroves, saltmarsh, and seagrass ecosystems globally. MBCAM currently
        displays mangrove indicators only. A mangrove-specific typology analysis
        is planned for a future release.
      </div>

      {scheme.citation && (
        <p>
          Source: Sievers et al. (2021) <em>Ecological Indicators</em>{' '}
          131:108141
          <br />
          <a
            href={scheme.citation.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0f6e56] hover:text-[#085041] underline break-all"
          >
            {scheme.citation.url}
          </a>
        </p>
      )}
    </>
  );
}

function ProfileExplainer({ scheme }: TypologyExplainerProps) {
  const profiles = getScaleProfiles(scheme, scheme.scales[0]);

  return (
    <>
      <p className="pt-3">
        Condition profiles group mangrove grid cells with similar indicator
        patterns. Indicator values are interpreted relative to other cells in
        the same profile, not as global absolutes.
      </p>
      <ul className="space-y-2 border-t border-gray-100 pt-3">
        {profiles.map((profile) => (
          <li key={profile.id} className="flex items-start gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10 mt-0.5"
              style={{ backgroundColor: profile.color }}
            />
            <span>
              <span className="font-medium">
                {profile.label}
                {profile.name && ` — ${profile.name}`}
              </span>
              {profile.shortDescription && `: ${profile.shortDescription}`}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
