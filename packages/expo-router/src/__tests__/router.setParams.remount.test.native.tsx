import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Button, Text } from 'react-native';

import { router, useLocalSearchParams, usePathname } from '../exports';
import { findFocusedRoute } from '../fork/findFocusedRoute';
import { navigationRef } from '../global-state/navigationRef';
import Stack from '../layouts/Stack';
import { renderRouter } from '../testing-library';

afterEach(() => {
  jest.useRealTimers();
});

it('remounts the screen when its dynamic path param changes', async () => {
  await renderRouter({
    _layout: () => <Stack />,
    index: () => <Text>Home</Text>,
    'users/[id]': function User() {
      const { id } = useLocalSearchParams();
      const [draft, setDraft] = useState('Empty draft');
      return (
        <>
          <Text>User {id}</Text>
          <Text testID="draft">{draft}</Text>
          <Button
            accessibilityLabel="Write draft"
            title="Write draft"
            onPress={() => setDraft('Draft notes')}
          />
        </>
      );
    },
  });
  await act(() => router.push('/users/42'));
  await fireEvent.press(screen.getByLabelText('Write draft'));
  expect(screen.getByText('Draft notes')).toBeVisible();

  await act(() => router.setParams({ id: '7' }));
  expect(screen.getByText('User 7')).toBeVisible();
  expect(screen.getByTestId('draft')).toHaveTextContent('Empty draft');
});

it('resets the focused child after Back when a layout path parameter changes', async () => {
  await renderRouter({
    _layout: () => <Stack />,
    index: () => <Text>Home</Text>,
    '[org]/_layout': function OrganizationLayout() {
      const [draft, setDraft] = useState('Empty layout draft');
      return (
        <>
          <Text>{draft}</Text>
          <Button
            accessibilityLabel="Write layout draft"
            title="Write layout draft"
            onPress={() => setDraft('Layout draft')}
          />
          <Stack>
            <Stack.Screen name="users" dangerouslySingular={() => 'users'} />
          </Stack>
        </>
      );
    },
    '[org]/users': function Users() {
      const [draft, setDraft] = useState('Empty user draft');
      return (
        <>
          <Text>{usePathname()}</Text>
          <Text>{draft}</Text>
          <Button
            accessibilityLabel="Write user draft"
            title="Write user draft"
            onPress={() => setDraft('User draft')}
          />
        </>
      );
    },
    '[org]/projects': function Projects() {
      return <Text>{usePathname()}</Text>;
    },
    '[org]/settings': () => <Text>Settings</Text>,
  });
  await act(() => router.push('/acme/projects'));
  await act(() => router.push('/acme/users'));
  const routeKey = findFocusedRoute(navigationRef.getRootState())?.key;
  expect(routeKey).toBeDefined();
  await fireEvent.press(screen.getByLabelText('Write layout draft'));
  await fireEvent.press(screen.getByLabelText('Write user draft'));
  await act(() => router.push('/acme/settings'));

  await act(() => {
    router.back();
    router.setParams({ org: 'globex' });
  });

  expect(screen.getByText('/globex/users')).toBeVisible();
  expect(screen.getByText('Empty user draft')).toBeVisible();
  expect(screen.getByText('Layout draft')).toBeVisible();
  expect(findFocusedRoute(navigationRef.getRootState())?.key).toBe(routeKey);

  await act(() => router.back());
  expect(screen.getByText('/acme/projects')).toBeVisible();
  expect(screen.getByText('Layout draft')).toBeVisible();

  await act(() => router.back());
  expect(screen.getByText('Home')).toBeVisible();
  expect(router.canGoBack()).toBe(false);
});
