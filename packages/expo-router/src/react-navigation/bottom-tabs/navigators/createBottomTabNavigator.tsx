'use client';
// TODO: Rename this file to `createStandardBottomTabNavigator.tsx` in a follow-up.
import { use } from 'react';
import { createStandardNavigator } from 'standard-navigation';

import { useEnqueueRoutingIntent } from '../../../global-state/routingQueueContext';
import { findStateByKey } from '../../../global-state/stateUtils';
import type { NavigatorContentProps } from '../../../standard-navigation/types';
import { useNonStackAnchorWarning } from '../../../standard-navigation/useNonStackAnchorWarning';
import { usePreloadPlaceholderRoutes } from '../../../standard-navigation/usePreloadPlaceholderRoutes';
import { useReconcileTabHistory } from '../../../standard-navigation/useReconcileTabHistory';
import { useVisibleTabsWithRedirect } from '../../../standard-navigation/useVisibleTabsWithRedirect';
import { NavigatorStateContext } from '../../core/useNavigationState';
import type { TabRouterOptions } from '../../native';
import { INSERT_PREFETCHED_TAB_ANCHOR } from '../../routers/StackRouter';
import { isActionHandled } from '../../routers/utils';
import type {
  BottomTabDescriptorMap,
  BottomTabNavigationConfig,
  BottomTabNavigationEventMap,
  BottomTabNavigationOptions,
} from '../types';
import { BottomTabView } from '../views/BottomTabView';

export interface BottomTabNavigatorCreateProps {
  isPreloaded: (key: string) => boolean;
  isRemovalPrevented: (key: string) => boolean;
  routeNames: string[];
  popNestedStackToTop: (routeKey: string) => void;
  preload: (name: string) => void;
}

export type BottomTabNavigatorContentProps = BottomTabNavigationConfig &
  BottomTabNavigatorCreateProps;

type ContentArgs = NavigatorContentProps<
  BottomTabNavigationOptions,
  BottomTabNavigationEventMap,
  // Router options are forwarded to the content too.
  BottomTabNavigationConfig & Pick<TabRouterOptions, 'backBehavior'>,
  BottomTabNavigatorCreateProps
>;

function BottomTabNavigatorContent({
  state,
  descriptors,
  actions,
  emitter,
  isPreloaded,
  isRemovalPrevented: _isRemovalPrevented,
  routeNames,
  popNestedStackToTop,
  preload,
  backBehavior,
  ...rest
}: ContentArgs) {
  useNonStackAnchorWarning(backBehavior);
  useReconcileTabHistory();
  const { visibleRoutes, focusedIndex, focusedFallbackRoute } = useVisibleTabsWithRedirect({
    routes: state.routes,
    routeNames,
    focusedRouteKey: state.routes[state.index]?.key,
    descriptors,
  });
  // TODO(@ubax): SDK-58: Try to remove the casting from here to ensure type safety
  // Integration supplies full descriptors, including preload placeholders; standard types omit route/navigation.
  const bottomTabDescriptors = descriptors as unknown as BottomTabDescriptorMap;
  const navigatorKey = use(NavigatorStateContext)?.key;
  const enqueue = useEnqueueRoutingIntent();
  const navigateToTab = (routeKey: string) => {
    const route = state.routes.find((route) => route.key === routeKey);
    if (route) {
      // The href shortcut uses a custom tab bar button that also dispatches a link action.
      if (
        !navigatorKey ||
        !isPreloaded(routeKey) ||
        bottomTabDescriptors[routeKey]?.options.tabBarButton
      ) {
        actions.navigate(route.name, route.params);
        return;
      }

      enqueue({
        type: 'COMPUTED_ACTION',
        payload: {
          originKey: navigatorKey,
          compute(root, registry) {
            const action = {
              type: 'NAVIGATE',
              target: navigatorKey,
              payload: { name: route.name, params: route.params },
            };
            const tabs = findStateByKey(root, navigatorKey);
            const current = tabs?.routes.find((candidate) => candidate.key === routeKey);
            if (!current?.isPreloaded) {
              return action;
            }
            const stack = current.state;
            if (stack?.stale !== false) {
              return action;
            }
            const childRouter = registry.get(stack.key);
            if (childRouter?.type !== 'stack' || (stack.type && stack.type !== 'stack')) {
              return action;
            }

            // Prepare the child state before NAVIGATE clears the tab's preload marker.
            const prepared = childRouter.reduce(stack, {
              type: INSERT_PREFETCHED_TAB_ANCHOR,
              target: stack.key,
            });
            if (isActionHandled(prepared)) {
              return {
                ...action,
                payload: {
                  name: current.name,
                  params: current.params,
                  state: { ...prepared.state, __internal__routerActionState: true },
                },
              };
            }
            return action;
          },
        },
      });
    } else if (__DEV__) {
      console.warn(
        `Bottom tabs could not switch to the tab "${routeKey}" because no tab with that key exists. ` +
          `'navigateToTab' takes a route key, not a route name — pass 'route.key' from the tab bar props.`
      );
    }
  };

  usePreloadPlaceholderRoutes({
    routes: visibleRoutes,
    descriptors: bottomTabDescriptors,
    preload,
    lazyByDefault: true,
  });

  if (focusedFallbackRoute) {
    return descriptors[focusedFallbackRoute.key]?.render() ?? null;
  }

  if (visibleRoutes.length === 0 || focusedIndex < 0) {
    return null;
  }

  return (
    <BottomTabView
      {...rest}
      state={{
        // Only routes are substituted; navigator metadata remains from the real state.
        ...state,
        routes: visibleRoutes,
        index: focusedIndex,
      }}
      descriptors={bottomTabDescriptors}
      emitter={emitter}
      navigateToTab={navigateToTab}
      popNestedStackToTop={popNestedStackToTop}
    />
  );
}

export const createStandardBottomTabNavigator = createStandardNavigator<
  BottomTabNavigationOptions,
  BottomTabNavigationEventMap,
  BottomTabNavigatorContentProps
>(BottomTabNavigatorContent);
