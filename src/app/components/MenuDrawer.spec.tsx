import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LEGACY_MANIFEST,
  renderWithQueryClient,
  stubContextStore,
} from '@/data/appCopy/__fixtures__/contextStore';
import { datasetClient } from '@/data/store/datasetClient';
import { MenuDrawer } from './MenuDrawer';

describe('MenuDrawer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    datasetClient.resetManifest();
  });

  describe('legacy dataset (no context_path)', () => {
    it('renders the Terminology panel unchanged', () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="methods" />,
      );

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });

    it('renders the How to Use panel unchanged', () => {
      stubContextStore({ manifest: LEGACY_MANIFEST });
      renderWithQueryClient(
        <MenuDrawer isOpen onClose={() => {}} activeItem="help" />,
      );

      expect(screen.getByRole('dialog')).toMatchSnapshot();
    });
  });
});
