import { useState, useEffect } from 'react';
import { X, ExternalLink, Mail } from 'lucide-react';
import {
  MENU_CONTENT,
  REFERENCES,
  TERMINOLOGY,
  PARTNERS,
  type MenuItemKey,
} from '@/app/content/menuContent';
import { CopyStatusLine } from '@/components/shared/CopyStatusLine';
import { copyStatusText } from '@/data/appCopy/copyStatus';
import {
  toParagraphs,
  type CopySection,
} from '@/data/appCopy/parseMarkdownSections';
import { useContextCopy } from '@/data/hooks/useContextCopy';
import { CONTEXT_COPY_FILES } from '@/data/loaders/loadContextCopy';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeItem: MenuItemKey | null;
}

export function MenuDrawer({ isOpen, onClose, activeItem }: MenuDrawerProps) {
  const [localItem, setLocalItem] = useState(activeItem);

  // Update localItem when activeItem changes to non-null
  // This is needed to preserve content during exit animation
  useEffect(() => {
    if (activeItem) {
      setLocalItem(activeItem); // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, [activeItem]);

  // Only return null if it's never been opened
  if (!isOpen && !localItem) return null;

  const content = localItem ? MENU_CONTENT[localItem] : null;

  const renderAbout = () => (
    <div className="px-6 py-6 space-y-6">
      <p className="text-base font-medium text-gray-800 leading-relaxed">
        {MENU_CONTENT.about.lead}
      </p>

      {MENU_CONTENT.about.body.split('\n\n').map((paragraph, index) => (
        <p key={index} className="text-sm text-gray-600 leading-relaxed">
          {paragraph}
        </p>
      ))}

      <div>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mt-2 mb-4">
          Research Partners
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {PARTNERS.map((partner) => (
            <div
              key={`${partner.name}-${partner.region}`}
              className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3"
            >
              <div className="text-xs font-semibold text-gray-800 leading-snug">
                {partner.name}
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5">
                {partner.region}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderHelp = () => <HelpSections />;

  const renderMethods = () => (
    <div className="px-6 py-6 space-y-8">
      {/* Terminology Section */}
      <div>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">
          Terminology
        </h3>
        <TerminologyList />
      </div>

      <div className="border-t border-gray-100" />

      {/* References Section */}
      <div>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">
          References
        </h3>
        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
          Please cite Sievers et al. (in review) Ecological Indicators if you
          use outputs from this app.
        </p>
        <div className="space-y-3">
          {REFERENCES.map((ref) => (
            <div key={ref.id} className="flex gap-3 items-baseline">
              <span className="text-xs text-gray-300 font-mono shrink-0 w-5 text-right">
                [{ref.id}]
              </span>
              <span className="text-xs text-gray-600 leading-relaxed">
                {ref.citation}
                {ref.url && (
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 inline-flex items-center text-[#0a5c47] hover:text-[#0f6e56]"
                  >
                    <ExternalLink size={10} />
                  </a>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderContact = () => (
    <div className="px-6 py-6">
      <p className="text-sm text-gray-600 leading-relaxed mb-6">
        {MENU_CONTENT.contact.body}
      </p>

      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 p-5 flex items-center gap-4">
        <Mail size={20} className="text-gray-300" />
        <div>
          <div className="text-sm font-medium text-gray-400">
            Contact details coming soon
          </div>
          <div className="text-xs text-gray-400 mt-0.5">
            This section will be updated with direct contact information for the
            MBCAM team.
          </div>
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (localItem) {
      case 'about':
        return renderAbout();
      case 'help':
        return renderHelp();
      case 'methods':
        return renderMethods();
      case 'contact':
        return renderContact();
      default:
        return null;
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-drawer-title"
        className={`fixed inset-y-0 right-0 z-50 flex flex-col w-full sm:w-[480px] bg-white shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="bg-[#0a5c47] px-6 py-5 flex items-center justify-between shrink-0">
          <h2
            id="menu-drawer-title"
            className="text-white text-base font-semibold tracking-wide"
          >
            {content?.title}
          </h2>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors"
            aria-label="Close drawer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">{renderContent()}</div>
      </div>
    </>
  );
}

interface HelpSection {
  heading: string | null;
  body: string;
}

function helpFromSection(section: CopySection): HelpSection {
  return { heading: section.heading, body: section.body };
}

/**
 * "How to Use MBCAM" sections. Old and new copy never mix: a bundle dataset
 * renders only the written sections of `app/how-it-works.md` (or one status
 * line), a legacy dataset renders `MENU_CONTENT.help.sections`, and nothing
 * renders until the dataset kind is known.
 */
function HelpSections() {
  const copy = useContextCopy(CONTEXT_COPY_FILES.howItWorks);
  const status = copyStatusText(copy);
  const sections: readonly HelpSection[] =
    copy.kind === 'legacy'
      ? MENU_CONTENT.help.sections
      : copy.kind === 'bundle'
        ? copy.sections.map(helpFromSection)
        : [];

  return (
    <div className="px-6 py-6 space-y-5">
      {status && <CopyStatusLine text={status} />}
      {sections.map((section, index) => (
        <div key={index}>
          {section.heading && (
            <h3 className="text-sm font-semibold text-gray-800 mb-2">
              {section.heading}
            </h3>
          )}
          {toParagraphs(section.body).map((paragraph, i) => (
            <p key={i} className="text-sm text-gray-600 leading-relaxed">
              {paragraph}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

interface GlossaryTerm {
  term: string;
  definition: string;
}

function termFromSection(section: CopySection): GlossaryTerm {
  return { term: section.heading, definition: section.body };
}

/**
 * Terminology list. Old and new copy never mix: a bundle dataset renders only
 * the written `## Term` entries of `app/glossary.md` (or one status line), a
 * legacy dataset renders `TERMINOLOGY`, and nothing renders until the dataset
 * kind is known.
 */
function TerminologyList() {
  const copy = useContextCopy(CONTEXT_COPY_FILES.glossary);
  const status = copyStatusText(copy);
  const terms: readonly GlossaryTerm[] =
    copy.kind === 'legacy'
      ? TERMINOLOGY
      : copy.kind === 'bundle'
        ? copy.sections.map(termFromSection)
        : [];

  return (
    <div className="space-y-4">
      {status && <CopyStatusLine text={status} />}
      {terms.map((item, index) => (
        <div key={index} className="border-l-2 border-[#0a5c47] pl-4">
          <div className="text-sm font-semibold text-gray-800">{item.term}</div>
          {toParagraphs(item.definition).map((paragraph, i) => (
            <div
              key={i}
              className="text-sm text-gray-500 mt-0.5 leading-relaxed"
            >
              {paragraph}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
