import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { router } from '../imperative-api';
import { Stack } from '../layouts/Stack';
import Tabs from '../layouts/Tabs';
import { renderRouter } from '../testing-library';

it('keeps the tab stack anchor behind prefetched details on the first tab press', async () => {
  await renderRouter({
    _layout: () => <Stack />,
    '(tabs)/_layout': () => (
      <Tabs>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="search" options={{ tabBarAccessibilityLabel: 'Search tab button' }} />
      </Tabs>
    ),
    '(tabs)/index': () => <Text>Home tab</Text>,
    '(tabs)/search/_layout': { default: () => <Stack />, unstable_settings: { anchor: 'index' } },
    '(tabs)/search/index': () => <Text>Search index</Text>,
    '(tabs)/search/details': () => <Text>Search details</Text>,
  });

  expect(screen.queryByText('Search details', { includeHiddenElements: true })).toBeNull();

  await act(() => router.prefetch('/search/details'));

  expect(screen.getByText('Home tab')).toBeVisible();
  expect(screen.getByText('Search details', { includeHiddenElements: true })).not.toBeVisible();

  await fireEvent.press(screen.getByLabelText('Search tab button'));
  expect(screen.getByText('Search details')).toBeVisible();
  expect(screen).toHavePathname('/search/details');

  await act(() => router.back());
  expect(screen.getByText('Search index')).toBeVisible();
});

it('reuses a separately prefetched anchor under details on the first tab press', async () => {
  let draftSeed = 'Prepared search draft';
  await renderRouter({
    _layout: () => <Stack />,
    '(tabs)/_layout': () => (
      <Tabs>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="search" options={{ tabBarAccessibilityLabel: 'Search tab button' }} />
      </Tabs>
    ),
    '(tabs)/index': () => <Text>Home tab</Text>,
    '(tabs)/search/_layout': { default: () => <Stack />, unstable_settings: { anchor: 'index' } },
    '(tabs)/search/index': function SearchIndex() {
      const [draft] = useState(draftSeed);
      return <Text>{draft}</Text>;
    },
    '(tabs)/search/details': () => <Text>Search details</Text>,
  });

  await act(() => router.prefetch('/search/details'));
  await act(() => router.prefetch('/search'));
  expect(
    screen.getAllByText('Prepared search draft', { includeHiddenElements: true })
  ).toHaveLength(1);
  expect(
    screen.getByText('Prepared search draft', { includeHiddenElements: true })
  ).not.toBeVisible();

  draftSeed = 'Fresh search draft';
  await fireEvent.press(screen.getByLabelText('Search tab button'));
  expect(screen.getByText('Search details')).toBeVisible();

  await act(() => router.back());
  expect(screen.getByText('Prepared search draft')).toBeVisible();
  expect(
    screen.getAllByText('Prepared search draft', { includeHiddenElements: true })
  ).toHaveLength(1);

  await act(() => router.back());
  expect(screen.getByText('Home tab')).toBeVisible();
});
