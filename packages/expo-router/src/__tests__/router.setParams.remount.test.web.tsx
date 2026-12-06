/** @jest-environment jsdom */

import { act, cleanup, screen, waitFor } from '@testing-library/react-native';
import { createElement, useState } from 'react';

import { router, useLocalSearchParams } from '../exports';
import { findFocusedRoute } from '../fork/findFocusedRoute';
import { navigationRef } from '../global-state/navigationRef';
import Stack from '../layouts/Stack';
import { renderRouter } from '../testing-library';

jest.mock('react-native', () => jest.requireActual('react-native-web'));

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

it('resets page content in the current browser entry', async () => {
  await renderRouter({
    _layout: () => <Stack screenOptions={{ headerShown: false }} />,
    index: () => createElement('Text', null, 'Home'),
    'users/[id]': function User() {
      const { id } = useLocalSearchParams();
      const [initialId] = useState(id);
      return createElement('Text', null, 'User ', id, ', initial user ', initialId);
    },
  });
  jest.useRealTimers();

  await act(() => router.push('/users/42?tab=overview'));
  expect(screen.getByText('User 42, initial user 42')).toBeVisible();
  const routeKey = findFocusedRoute(navigationRef.getRootState())?.key;
  expect(routeKey).toBeDefined();
  const entry = window.history.state;
  const historyLength = window.history.length;

  await act(() => router.setParams({ id: 7 }));

  expect(screen.getByText('User 7, initial user 7')).toBeVisible();
  expect(window.location.pathname).toBe('/users/7');
  expect(window.location.search).toBe('?tab=overview');
  expect(window.history.state).toEqual(entry);
  expect(window.history.length).toBe(historyLength);
  expect(findFocusedRoute(navigationRef.getRootState())?.key).toBe(routeKey);

  await act(() => window.history.back());
  await waitFor(() => expect(screen.getByText('Home')).toBeVisible());

  await act(() => window.history.forward());
  await waitFor(() => expect(screen.getByText('User 7, initial user 7')).toBeVisible());
  expect(window.location.pathname).toBe('/users/7');
  expect(window.location.search).toBe('?tab=overview');
  expect(findFocusedRoute(navigationRef.getRootState())?.key).toBe(routeKey);
});
