import { act, renderHook } from '@testing-library/react-native';

import { usePullToRefresh } from './usePullToRefresh';

it('[TDD-21] sair da tela no meio da busca desliga a rodinha', async () => {
  let leave: (() => void) | void = undefined;
  jest.spyOn(jest.requireMock('expo-router'), 'useFocusEffect').mockImplementation(((effect: () => (() => void) | void) => {
    leave = effect();
  }) as never);
  const load = () => new Promise(() => undefined);
  const { result } = await renderHook(() => usePullToRefresh(load));
  await act(async () => {
    result.current.onRefresh();
  });
  expect(result.current.isRefreshing).toBe(true);
  await act(async () => leave?.());
  expect(result.current.isRefreshing).toBe(false);
});
