import { act, fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Button, Text } from 'react-native';

import { router, Stack, Tabs, useNavigation } from '../index';
import type { ParamListBase } from '../react-navigation/native';
import type { NativeStackNavigationProp } from '../react-navigation/native-stack';
import { renderRouter } from '../testing-library';

it('ignores setOptions from a preloaded screen until it becomes active', async () => {
  let preloadedNavigation: NativeStackNavigationProp<ParamListBase> | undefined;

  await renderRouter({
    _layout: () => (
      <Stack
        screenOptions={{
          header: ({ options }) => <Text testID="stack-title">{options.title}</Text>,
        }}>
        <Stack.Screen name="detail" options={{ title: 'Detail title' }} />
      </Stack>
    ),
    index: () => <Text>Home</Text>,
    detail: function Detail() {
      const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
      useEffect(() => {
        preloadedNavigation = navigation;
      }, [navigation]);
      return (
        <Button
          title="Rename active Detail"
          onPress={() => navigation.setOptions({ title: 'Active title' })}
        />
      );
    },
  });

  await act(() => router.prefetch('/detail'));

  expect(screen.getByText('Home')).toBeVisible();
  expect(
    screen.getByRole('button', { name: /^Rename active Detail$/i, includeHiddenElements: true })
  ).not.toBeVisible();
  expect(preloadedNavigation).toBeDefined();

  await act(() => preloadedNavigation?.setOptions({ title: 'Premature title' }));
  await act(() => router.push('/detail'));

  expect(screen.getByTestId('stack-title')).toHaveTextContent(/^Detail title$/);
  await fireEvent.press(screen.getByRole('button', { name: /^Rename active Detail$/i }));
  expect(screen.getByText('Active title')).toBeVisible();
});

it('drops options from captured stack-preload handles, including active ancestors', async () => {
  let renameFromPreload: (() => void) | undefined;

  await renderRouter(
    {
      _layout: () => (
        <Stack
          screenOptions={{
            header: ({ options }) => (
              <>
                <Text testID="shell-title">{options.title}</Text>
                <Text testID="shell-back-title">{options.headerBackTitle}</Text>
              </>
            ),
          }}>
          <Stack.Screen
            name="shell"
            options={{ title: 'Shell title', headerBackTitle: 'Shell back title' }}
          />
        </Stack>
      ),
      'shell/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      'shell/index': () => <Text>Home</Text>,
      'shell/prepared/_layout': () => (
        <Tabs
          screenOptions={{
            header: ({ options }) => <Text testID="tab-title">{options.title}</Text>,
          }}>
          <Tabs.Screen name="index" />
        </Tabs>
      ),
      'shell/prepared/index': function Prepared() {
        const navigation = useNavigation();
        const root = useNavigation('/');
        const parent = navigation.getParent()?.getParent();

        useEffect(() => {
          renameFromPreload ??= () => {
            navigation.setOptions({ title: 'Captured tab title' });
            parent?.setOptions({ headerBackTitle: 'Captured parent title' });
            root.setOptions({ title: 'Captured root title' });
          };
        }, [navigation, parent, root]);

        useEffect(() => {
          navigation.setOptions({ title: 'Live tab title' });
          parent?.setOptions({ headerBackTitle: 'Live parent title' });
        }, [navigation, parent]);

        useEffect(() => {
          root.setOptions({ title: 'Live root title' });
        }, [root]);

        return (
          <>
            <Tabs.Screen options={{ title: 'Prepared tab title' }} />
            <Text>Prepared</Text>
          </>
        );
      },
    },
    { initialUrl: '/shell' }
  );

  await act(() => router.prefetch('/shell/prepared'));

  expect(screen.getByText('Prepared', { includeHiddenElements: true })).not.toBeVisible();
  expect([
    screen.getByTestId('tab-title', { includeHiddenElements: true }).props.children,
    screen.getByTestId('shell-title').props.children,
    screen.getByTestId('shell-back-title').props.children,
  ]).toEqual(['Prepared tab title', 'Shell title', 'Shell back title']);
  expect(renameFromPreload).toBeDefined();

  await act(() => router.push('/shell/prepared'));

  expect(screen.getByTestId('tab-title')).toHaveTextContent(/^Live tab title$/);
  expect(screen.getByTestId('shell-title')).toHaveTextContent(/^Live root title$/);
  expect(screen.getByTestId('shell-back-title')).toHaveTextContent(/^Live parent title$/);

  await act(() => renameFromPreload?.());

  expect(screen.getByTestId('tab-title')).toHaveTextContent(/^Live tab title$/);
  expect(screen.getByTestId('shell-title')).toHaveTextContent(/^Live root title$/);
  expect(screen.getByTestId('shell-back-title')).toHaveTextContent(/^Live parent title$/);
});
