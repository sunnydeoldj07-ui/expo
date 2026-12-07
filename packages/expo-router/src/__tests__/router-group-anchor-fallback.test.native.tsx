import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useSegments } from '../hooks';
import { router } from '../imperative-api';
import { Stack } from '../layouts/Stack';
import { renderRouter } from '../testing-library';

it('uses the first group anchor when the selected group and layout omit an anchor', async () => {
  await renderRouter(
    {
      '(alpha,beta,gamma)/fruit/_layout': {
        unstable_settings: { alpha: { anchor: 'list' }, beta: { anchor: 'saved' } },
        default: () => <Stack />,
      },
      '(alpha,beta,gamma)/fruit/saved': () => <Text>Saved</Text>,
      '(alpha,beta,gamma)/fruit/list': function List() {
        const segments = useSegments();
        return <Text>{`List in ${segments.join('/')}`}</Text>;
      },
      '(alpha,beta,gamma)/fruit/item': () => <Text>Item</Text>,
    },
    { initialUrl: '/(gamma)/fruit/item' }
  );

  expect(screen.getByText('Item')).toBeVisible();
  expect(router.canGoBack()).toBe(true);

  await act(() => router.back());

  expect(screen.getByText('List in (gamma)/fruit/list')).toBeVisible();
});
