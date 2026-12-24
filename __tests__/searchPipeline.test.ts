import { Observable, Subject } from 'rxjs';
import { createSearchPipeline } from '../src/utils/searchPipeline';

describe('createSearchPipeline', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('debounces and cancels a stale in-flight search when a newer query arrives', () => {
    jest.useFakeTimers();
    const queries = new Subject<string>();
    const results: string[] = [];
    const search = jest.fn(
      (query: string) =>
        new Observable<string>((subscriber) => {
          const timer = setTimeout(
            () => {
              subscriber.next(query);
              subscriber.complete();
            },
            query === 'stale' ? 100 : 10
          );
          return () => clearTimeout(timer);
        })
    );
    const subscription = createSearchPipeline(
      queries,
      search,
      (previous, current) => previous === current,
      1
    ).subscribe((result) => results.push(result));

    queries.next('stale');
    jest.advanceTimersByTime(2);
    expect(search.mock.calls[0]?.[0]).toBe('stale');

    queries.next('fresh');
    jest.advanceTimersByTime(2);
    jest.advanceTimersByTime(20);
    jest.advanceTimersByTime(100);

    expect(results).toEqual(['fresh']);
    subscription.unsubscribe();
  });

  it('ignores duplicate consecutive search queries', () => {
    jest.useFakeTimers();
    const queries = new Subject<string>();
    const results: string[] = [];
    const subscription = createSearchPipeline(
      queries,
      (query) =>
        new Observable<string>((subscriber) => subscriber.next(query)),
      (previous, current) => previous === current,
      1
    ).subscribe((result) => results.push(result));

    queries.next('same');
    jest.advanceTimersByTime(2);
    queries.next('same');
    jest.advanceTimersByTime(2);

    expect(results).toEqual(['same']);
    subscription.unsubscribe();
  });
});
