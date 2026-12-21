import { render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import type { GardenPlant } from '../../../../api/garden';
import { createI18n, type Locale } from '../../../../i18n';
import { PlantCard } from './PlantCard';

function basil(photoCount: number): GardenPlant {
  return {
    plantId: '11111111-1111-4111-8111-111111111111',
    name: 'Basil',
    stage: 'growing',
    city: 'Lisbon',
    countryCode: 'PT',
    photoCount,
    lastPhotoAt: photoCount > 0 ? '2026-12-19T08:00:00Z' : null,
    avatarPath: null,
    latestEventType: 'watered',
    latestEventAt: '2026-12-19T08:00:00Z',
  };
}

async function renderCard(locale: Locale, photoCount: number) {
  await render(
    <I18nextProvider i18n={createI18n(locale)}>
      <PlantCard plant={basil(photoCount)} />
    </I18nextProvider>,
  );
}

const pluralRules = Object.getOwnPropertyDescriptor(Intl, 'PluralRules')!;

describe('PlantCard', () => {
  afterEach(() => Object.defineProperty(Intl, 'PluralRules', pluralRules));

  // Intent: a bug fix; a plant with one photo read "1 photos". Other counts and Japanese stay as they were.
  it.each([
    ['en', 0, 'No photos yet'],
    ['en', 1, '1 photo'],
    ['en', 2, '2 photos'],
    ['ja', 1, '写真 1 枚'],
    ['ja', 2, '写真 2 枚'],
  ] as const)('should_count_photos_in_%s_for_%i_photos', async (locale, photoCount, text) => {
    await renderCard(locale, photoCount);

    expect(screen.getByText(text)).toBeTruthy();
  });

  // Intent: the same bug fix on a phone. Hermes in Expo Go on an Android emulator read Intl.PluralRules as
  // undefined, and i18next then uses its English rule for every language.
  it.each([
    ['en', 1, '1 photo'],
    ['en', 2, '2 photos'],
    ['ja', 1, '写真 1 枚'],
    ['ja', 2, '写真 2 枚'],
  ] as const)('should_count_photos_in_%s_for_%i_photos_without_intl_plural_rules', async (locale, photoCount, text) => {
    Reflect.deleteProperty(Intl, 'PluralRules');
    await renderCard(locale, photoCount);

    expect(screen.getByText(text)).toBeTruthy();
  });
});
