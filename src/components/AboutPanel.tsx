import * as React from 'react';
import {
  WADA_SOURCE_PROVENANCE_DISCLOSURE,
  WERNER_SOURCE_PROVENANCE_DISCLOSURE,
} from '../lib/sourceProvenanceDisclosureData';
import { SourceProvenanceDisclosure } from './SourceProvenanceDisclosure';
import { Disclosure, SectionLabel } from './TeulUI';

export const AboutPanel: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <Disclosure isDark={isDark} summary="Color sources and credits">
    <SectionLabel isDark={isDark} style={{ marginTop: 0 }}>
      Sanzo Wada · A Dictionary of Color Combinations
    </SectionLabel>
    <SourceProvenanceDisclosure isDark={isDark} provenance={WADA_SOURCE_PROVENANCE_DISCLOSURE} />
    <SectionLabel isDark={isDark}>Werner’s Nomenclature of Colours</SectionLabel>
    <SourceProvenanceDisclosure isDark={isDark} provenance={WERNER_SOURCE_PROVENANCE_DISCLOSURE} />
    <SectionLabel isDark={isDark}>Radix Colors</SectionLabel>
    Exact Radix uses published sRGB solid colors. Teul Generated builds a custom scale around your
    chosen color.
  </Disclosure>
);
