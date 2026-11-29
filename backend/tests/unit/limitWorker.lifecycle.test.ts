import { startLimitOrderWorker, stopLimitOrderWorker } from '../../src/trading/limitWorker';

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  stopLimitOrderWorker();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('starts only one interval, stops it once, and can restart', () => {
  const setIntervalSpy = jest.spyOn(global, 'setInterval');
  const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

  startLimitOrderWorker(5000);
  startLimitOrderWorker(1000);
  expect(setIntervalSpy).toHaveBeenCalledTimes(1);

  stopLimitOrderWorker();
  stopLimitOrderWorker();
  expect(clearIntervalSpy).toHaveBeenCalledTimes(1);

  startLimitOrderWorker(2500);
  expect(setIntervalSpy).toHaveBeenCalledTimes(2);
});

it('allows stopping before the worker has started', () => {
  const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

  stopLimitOrderWorker();

  expect(clearIntervalSpy).not.toHaveBeenCalled();
});

it('uses the default polling interval when none is supplied', () => {
  const setIntervalSpy = jest.spyOn(global, 'setInterval');

  startLimitOrderWorker();

  expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 10_000);
});
